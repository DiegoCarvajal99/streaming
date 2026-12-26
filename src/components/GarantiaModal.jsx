import { useState } from 'react';
import { doc, updateDoc, arrayUnion } from 'firebase/firestore';
import { X } from 'lucide-react';
import dayjs from 'dayjs';
import { db } from '../firebase';
import DatePicker from './DatePicker';

const INPUT = 'w-full bg-slate-800/50 border border-slate-700/50 rounded-2xl px-5 py-4 text-white font-black text-xs';
const LABEL = 'text-[10px] font-black uppercase text-slate-500 ml-2';
const fecha = (v) => dayjs(v).format('DD/MM/YYYY');

// Repone una cuenta dañada sobre la misma venta: no toca fecha de compra ni ganancia, así que no suma puntos ni deuda
export default function GarantiaModal({ sales, onClose, onSaved }) {
  const [search, setSearch] = useState('');
  const [client, setClient] = useState('');
  const [sale, setSale] = useState(null);
  const [perfil, setPerfil] = useState('');
  const [vence, setVence] = useState('');
  const [nota, setNota] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const active = sales.filter((s) => s.estado !== 'Renovado' && s.cliente);
  const clients = [...new Set(active.map((s) => s.cliente.trim()))]
    .filter((c) => c.toLowerCase().includes(search.toLowerCase())).sort().slice(0, 8);
  const accounts = active.filter((s) => s.cliente.trim() === client)
    .sort((a, b) => dayjs(b.fechaVencimiento).valueOf() - dayjs(a.fechaVencimiento).valueOf());

  const pick = (s) => { setSale(s); setPerfil(s.perfil || ''); setVence(dayjs(s.fechaVencimiento).format('YYYY-MM-DD')); setError(''); };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const old = dayjs(sale.fechaVencimiento);
      const next = dayjs(vence).hour(old.hour()).minute(old.minute());
      await updateDoc(doc(db, 'ventas', sale.id), {
        perfil,
        fechaVencimiento: next.toISOString(),
        mesRegistro: next.format('MMMM YYYY'),
        garantias: arrayUnion({ fecha: new Date().toISOString(), perfilAnterior: sale.perfil || '', vencimientoAnterior: sale.fechaVencimiento, nota })
      });
      onSaved();
    } catch (err) { console.error(err); setError('No se pudo guardar: ' + err.message); setSaving(false); }
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/70 backdrop-blur-md" role="dialog" aria-modal="true" aria-label="Garantía">
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-slate-900 border border-slate-800 rounded-[32px] p-8 space-y-5">
        <div className="flex items-center justify-between">
          <h3 className="text-2xl font-black italic uppercase text-sky-400">Garantía</h3>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="p-2 text-slate-400 hover:text-white"><X size={20} /></button>
        </div>

        <label className="block space-y-2">
          <span className={LABEL}>Cliente o distribuidor</span>
          <input autoFocus value={client || search} onChange={(e) => { setSearch(e.target.value); setClient(''); setSale(null); }} placeholder="Escribe el nombre" className={INPUT} />
        </label>
        {!client && search && (
          <div className="space-y-1">
            {clients.map((c) => <button type="button" key={c} onClick={() => setClient(c)} className="block w-full text-left px-5 py-3 rounded-xl bg-slate-800/50 hover:bg-slate-800 text-xs font-black text-white">{c}</button>)}
            {clients.length === 0 && <p className="text-xs text-slate-500">Sin cuentas para ese nombre.</p>}
          </div>
        )}

        {client && (
          <div className="space-y-1">
            <p className={LABEL}>Cuenta dañada</p>
            {accounts.map((s) => (
              <button type="button" key={s.id} onClick={() => pick(s)} aria-pressed={sale?.id === s.id} className={`block w-full text-left px-5 py-3 rounded-xl border text-xs font-black text-white ${sale?.id === s.id ? 'border-sky-500 bg-sky-500/10' : 'border-transparent bg-slate-800/50 hover:bg-slate-800'}`}>
                {s.plataformaNombre} · Perfil {s.perfil || 'S/N'} · vence {fecha(s.fechaVencimiento)}
              </button>
            ))}
          </div>
        )}

        {sale && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <label className="block space-y-2"><span className={LABEL}>Perfil nuevo</span><input value={perfil} onChange={(e) => setPerfil(e.target.value)} className={INPUT} /></label>
            <div className="space-y-2"><span className={LABEL}>Nueva fecha de vencimiento</span><DatePicker value={vence} onChange={(e) => setVence(e.target.value)} className={INPUT} /></div>
            <label className="block space-y-2"><span className={LABEL}>Nota (opcional)</span><input value={nota} onChange={(e) => setNota(e.target.value)} className={INPUT} /></label>
            <p className="text-xs font-bold text-slate-400">
              Antes: perfil {sale.perfil || 'S/N'}, vence {fecha(sale.fechaVencimiento)}<br />
              Después: perfil {perfil || 'S/N'}, vence {fecha(vence)}
            </p>
            <button type="submit" disabled={saving} className="w-full py-4 bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white font-black rounded-2xl uppercase text-[10px] tracking-widest">{saving ? 'Guardando...' : 'Confirmar garantía'}</button>
          </form>
        )}
        <p role="alert" className="text-xs font-bold text-red-400">{error}</p>
      </div>
    </div>
  );
}
