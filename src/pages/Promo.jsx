import { useState, useEffect } from 'react';
import { usePageReady } from '../utils/pageReady';
import { collection, doc, getDoc, getDocs, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import DatePicker from '../components/DatePicker';
import { DEFAULT_PROMO, normalizePlatforms, promoName } from '../utils/platformUtils';

const INPUT = 'w-full bg-slate-800/50 border border-slate-700/50 rounded-2xl px-6 py-4 text-white font-black text-xs';
const LABEL = 'text-[10px] font-black uppercase text-slate-500 ml-2';

const PRECIOS = [
  ['precio2Premium', '2 premium'], ['precioPremiumBasica', '1 premium + 1 básica'],
  ['precio2Basicas', '2 básicas'], ['comboPrecio', '3 básicas']
];

export default function Promo() {
  const [form, setForm] = useState(null);
  const [names, setNames] = useState([]);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  usePageReady(!!form || !!message);

  useEffect(() => {
    (async () => {
      try {
        const [promo, plats] = await Promise.all([getDoc(doc(db, 'config', 'promo')), getDocs(collection(db, 'plataformas'))]);
        setNames([...new Set(normalizePlatforms(plats.docs.map((d) => ({ id: d.id, ...d.data() }))).map((p) => promoName(p.nombre)))]);
        setForm({ ...DEFAULT_PROMO, ...(promo.exists() ? promo.data() : {}) });
      } catch (e) { console.error(e); setMessage('No se pudo cargar la promoción: ' + e.message); }
    })();
  }, []);

  if (!form) return <p className="text-slate-500 text-xs font-bold uppercase tracking-widest">{message || 'Cargando...'}</p>;

  const set = (patch) => { setForm({ ...form, ...patch }); setMessage(''); };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.hasta < form.desde) { setMessage('La fecha fin no puede ser anterior a la de inicio.'); return; }
    setSaving(true);
    try {
      const numeros = Object.fromEntries(['descuento', ...PRECIOS.map(([key]) => key)].map((key) => [key, Number(form[key]) || 0]));
      await setDoc(doc(db, 'config', 'promo'), { ...form, ...numeros });
      setMessage('Promoción guardada.');
    } catch (err) { console.error(err); setMessage('Error al guardar: ' + err.message); }
    finally { setSaving(false); }
  };

  const checklist = (key, title) => (
    <fieldset className="space-y-3">
      <legend className={LABEL}>{title}</legend>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {names.map((n) => (
          <label key={n} className="flex items-center gap-2 bg-slate-800/50 rounded-xl px-4 py-3 text-[10px] font-black text-slate-300 cursor-pointer">
            <input type="checkbox" className="accent-amber-500" checked={form[key].includes(n)}
              onChange={(e) => set({ [key]: e.target.checked ? [...form[key], n] : form[key].filter((x) => x !== n) })} />
            {n}
          </label>
        ))}
      </div>
    </fieldset>
  );

  return (
    <form onSubmit={handleSubmit} className="space-y-8 max-w-3xl">
      <div className="space-y-1">
        <h2 className="text-5xl font-black tracking-tighter italic uppercase text-amber-400">Promoción</h2>
        <p className="text-slate-500 font-bold uppercase text-[10px] tracking-[0.2em]">Solo clientes finales, al marcar la casilla en la venta</p>
      </div>
      <label className="block space-y-2">
        <span className={LABEL}>Nombre</span>
        <input required value={form.nombre} onChange={(e) => set({ nombre: e.target.value })} className={INPUT} />
      </label>
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="space-y-2"><span className={LABEL}>Desde</span><DatePicker value={form.desde} onChange={(e) => set({ desde: e.target.value })} className={INPUT} /></div>
        <div className="space-y-2"><span className={LABEL}>Hasta</span><DatePicker value={form.hasta} onChange={(e) => set({ hasta: e.target.value })} className={INPUT} /></div>
      </div>
      <label className="block space-y-2">
        <span className={LABEL}>Descuento a una premium sola ($)</span>
        <input type="number" min="0" value={form.descuento} onChange={(e) => set({ descuento: e.target.value })} className={INPUT} />
      </label>
      {checklist('premium', 'Plataformas premium')}
      {checklist('comboPlataformas', 'Plataformas básicas')}
      <div className="grid sm:grid-cols-2 gap-4">
        {PRECIOS.map(([key, title]) => (
          <label key={key} className="block space-y-2">
            <span className={LABEL}>{title} ($)</span>
            <input required type="number" min="0" value={form[key]} onChange={(e) => set({ [key]: e.target.value })} className={INPUT} />
          </label>
        ))}
      </div>
      <p className="text-[10px] font-black uppercase text-slate-500 tracking-widest">Cada plataforma adicional se cobra a precio distribuidor</p>
      <p role="status" className="text-xs font-bold text-amber-400">{message}</p>
      <button type="submit" disabled={saving} className="px-8 py-5 bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white rounded-[30px] font-black text-xs uppercase tracking-widest">
        {saving ? 'Guardando...' : 'Guardar promoción'}
      </button>
    </form>
  );
}
