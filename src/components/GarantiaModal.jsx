import { useState } from 'react';
import { doc, collection, addDoc, updateDoc, arrayUnion } from 'firebase/firestore';
import { X, ChevronDown, Calendar, ShieldCheck } from 'lucide-react';
import dayjs from 'dayjs';
import { db } from '../firebase';
import DatePicker from './DatePicker';
import { findPlatform, isAvailableForSegment } from '../utils/platformUtils';

// Mismos estilos que el formulario de Registrar Venta
const INPUT = 'w-full bg-slate-800/50 border border-slate-700/50 rounded-xl px-4 py-3 text-white font-black text-xs outline-none focus:ring-2 focus:ring-indigo-500/20';
const CARD_INPUT = 'w-full bg-slate-900 border border-slate-700/50 rounded-2xl px-5 py-4 text-white font-black text-[11px] outline-none focus:ring-1 focus:ring-indigo-500/30 uppercase';
const LABEL = 'text-[10px] font-black uppercase text-slate-500 ml-2 tracking-widest leading-none';
const MENU = 'absolute z-[500] left-0 right-0 top-[100%] mt-2 max-h-56 overflow-y-auto bg-slate-950 border border-slate-800 rounded-2xl shadow-3xl ring-1 ring-white/5';
const OPTION = 'w-full text-left px-5 py-3 hover:bg-slate-800 text-slate-300 hover:text-white font-bold text-[10px] transition-colors border-b border-slate-800 last:border-0 uppercase';
const fecha = (v) => (v ? dayjs(v).format('DD/MM/YYYY') : '—');
const norm = (v) => (v || '').trim().toLowerCase();

// Garantía sobre una cuenta registrada (la actualiza) o sobre una que no lo está (la crea sin ganancia, puntos ni deuda)
export default function GarantiaModal({ sales, platforms, distributors, clients, onClose, onSaved }) {
  const [cliente, setCliente] = useState('');
  const [tipo, setTipo] = useState('Distribuidor');
  const [selected, setSelected] = useState(null); // { sale } o { platform }
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [perfil, setPerfil] = useState('');
  const [vence, setVence] = useState('');
  const [nota, setNota] = useState('');
  const [contacto, setContacto] = useState('');
  const [showNames, setShowNames] = useState(false);
  const [noRegistrada, setNoRegistrada] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const esFinal = tipo === 'Final';
  const suggestions = (esFinal ? clients : distributors).filter((c) => cliente.trim() && norm(c.nombre).includes(norm(cliente)));
  const imageOf = (choice) => (choice?.platform || findPlatform(platforms, choice?.sale?.plataformaId))?.imagenUrl || choice?.sale?.plataformaImagenUrl;
  const sale = selected?.sale;
  const label = (s) => `${s.plataformaNombre} · Perfil ${s.perfil || 'S/N'} · vence ${fecha(s.fechaVencimiento)}`;
  const selectedLabel = sale ? label(sale) : selected?.platform.nombre || '';
  const accounts = sales
    .filter((s) => s.estado !== 'Renovado' && cliente.trim() && norm(s.cliente) === norm(cliente) && norm(label(s)).includes(norm(query)))
    .sort((a, b) => dayjs(b.fechaVencimiento).valueOf() - dayjs(a.fechaVencimiento).valueOf());
  const others = platforms.filter((p) => isAvailableForSegment(p, tipo) && norm(p.nombre).includes(norm(query)));

  const changeClient = (value, contact = '') => {
    setCliente(value); setContacto(contact);
    setSelected(null); setPerfil(''); setVence(''); setQuery(''); setError('');
  };

  const pick = (choice) => {
    setSelected(choice);
    setPerfil(choice.sale?.perfil || '');
    setVence(choice.sale ? dayjs(choice.sale.fechaVencimiento).format('YYYY-MM-DD') : '');
    setQuery(''); setOpen(false); setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!cliente.trim() || !selected || !vence) { setError('Completa cliente, plataforma y fecha de vencimiento.'); return; }
    setSaving(true);
    try {
      const now = new Date().toISOString();
      const old = dayjs(sale?.fechaVencimiento);
      const next = dayjs(vence).hour(old.hour()).minute(old.minute());
      const cambio = { perfil, fechaVencimiento: next.toISOString(), mesRegistro: next.format('MMMM YYYY') };
      const registro = { fecha: now, perfilAnterior: sale?.perfil || '', vencimientoAnterior: sale?.fechaVencimiento || next.toISOString(), nota };
      if (sale) {
        await updateDoc(doc(db, 'ventas', sale.id), { ...cambio, garantias: arrayUnion(registro) });
      } else {
        const p = selected.platform;
        await addDoc(collection(db, 'ventas'), {
          ...cambio, garantias: [registro], garantia: true, ganancia: 0, estado: 'Activo', comboId: null, fechaCompra: now,
          cliente: cliente.trim(), tipoCliente: tipo, contacto: contacto || sales.find((s) => norm(s.cliente) === norm(cliente) && s.contacto)?.contacto || '',
          plataformaId: p.id, plataformaNombre: p.nombre, plataformaImagenUrl: p.imagenUrl || ''
        });
      }
      onSaved();
    } catch (err) { console.error(err); setError('No se pudo guardar: ' + err.message); setSaving(false); }
  };

  const option = (key, text, image, choice) => (
    <button type="button" key={key} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(choice)} className={OPTION}>
      <span className="flex items-center gap-3"><img src={image} alt="" className="w-5 h-5 object-contain" /><span>{text}</span></span>
    </button>
  );

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-6" role="dialog" aria-modal="true" aria-label="Garantía">
      <div className="fixed inset-0 bg-black/60 backdrop-blur-md"></div>
      <div className="relative w-full max-w-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950/20 rounded-[32px] border border-slate-800 shadow-2xl animate-in fade-in slide-in-from-bottom-4 duration-300 h-[85vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-7 py-5 border-b border-slate-800 shrink-0">
          <h3 className="text-xl font-black italic tracking-tighter uppercase text-white">Garantía</h3>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="p-3 hover:bg-slate-800 rounded-2xl transition-all"><X size={24} /></button>
        </div>

        <form onSubmit={handleSubmit} className="px-7 py-5 space-y-6 overflow-y-auto scrollbar-hide flex-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 relative z-[50]">
            <label className="block space-y-3">
              <span className={LABEL}>Segmento</span>
              <span className="relative block">
                <select value={tipo} onChange={(e) => { setTipo(e.target.value); changeClient(''); }} className="w-full bg-slate-900 border border-slate-700/50 rounded-xl px-4 py-3 text-white font-black text-xs appearance-none cursor-pointer">
                  <option value="Final">CLIENTE FINAL</option>
                  <option value="Distribuidor">DISTRIBUIDOR</option>
                </select>
                <ChevronDown size={20} className="absolute right-6 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              </span>
            </label>
            <div className="space-y-3 relative" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setShowNames(false); }}>
              <label className="block space-y-3">
                <span className={LABEL}>{esFinal ? 'Cliente' : 'Socio / Grupo'}</span>
                <input autoFocus required value={cliente} placeholder={esFinal ? 'Ej: Juan Pérez' : 'Buscar socio...'} onChange={(e) => { changeClient(e.target.value.toUpperCase()); setShowNames(true); }} className={INPUT} />
              </label>
              {showNames && suggestions.length > 0 && (
                <div className={MENU}>
                  {suggestions.map((c) => (
                    <button type="button" key={c.id} onMouseDown={(e) => e.preventDefault()} onClick={() => { changeClient(c.nombre, (esFinal ? c.contacto : c.whatsappLink) || ''); setShowNames(false); }} className={OPTION}>
                      <span className="flex justify-between gap-3"><span>{c.nombre}</span>{esFinal && <span className="text-[9px] text-slate-500">{c.contacto}</span>}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-4 sm:gap-8 items-start relative z-[40]">
            {esFinal && (
              <label className="block w-full sm:w-1/2 space-y-3">
                <span className={LABEL}>WhatsApp / Apodo</span>
                <input value={contacto} onChange={(e) => setContacto(e.target.value)} placeholder="+57 300 000 0000 o @usuario" className={INPUT} />
              </label>
            )}
            <div className="w-full sm:w-1/2 space-y-3">
              <span className={LABEL}>Fecha de Vencimiento</span>
              <div className="relative group cursor-pointer">
                <div className="absolute inset-0 bg-indigo-500/5 group-hover:bg-indigo-500/10 rounded-2xl transition-all border border-slate-700/50 group-hover:border-indigo-500/50"></div>
                <div className="relative flex items-center px-6 py-4 gap-6">
                  <div className="flex flex-col items-center">
                    <span className="text-2xl font-black text-indigo-400 leading-none">{vence ? dayjs(vence).format('DD') : '--'}</span>
                    <span className="text-[8px] font-black text-slate-500 uppercase tracking-tighter">{vence ? dayjs(vence).format('MMM') : 'mes'}</span>
                  </div>
                  <div className="w-[1px] h-8 bg-slate-800"></div>
                  <div className="flex-1">
                    <h4 className="text-[10px] font-black text-white uppercase tracking-widest">{vence ? dayjs(vence).format('dddd') : 'Elegir fecha'}</h4>
                    <p className="text-[9px] font-bold text-slate-500 uppercase">{vence && dayjs(vence).format('MMMM [del] YYYY')}</p>
                  </div>
                  <Calendar size={20} className="text-slate-600 group-hover:text-indigo-400 transition-colors" />
                </div>
                <DatePicker value={vence} onChange={(e) => setVence(e.target.value)} className="absolute inset-0 opacity-0 cursor-pointer" />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 pt-4 border-t border-slate-800">
            <div className="w-8 h-8 bg-indigo-500/10 rounded-xl flex items-center justify-center text-indigo-400"><ShieldCheck size={16} /></div>
            <h4 className="text-xs font-black text-white uppercase italic tracking-tighter">Cuenta en Garantía</h4>
          </div>

          <div className="bg-slate-950/40 p-6 rounded-3xl border border-slate-800/50 grid grid-cols-1 sm:grid-cols-2 gap-6 relative z-[30]">
            <label className="sm:col-span-2 flex items-center gap-3 cursor-pointer text-[10px] font-black uppercase text-slate-400 tracking-widest">
              <input type="checkbox" role="switch" checked={noRegistrada} onChange={(e) => { setNoRegistrada(e.target.checked); setSelected(null); setPerfil(''); setVence(''); setError(''); }} className="peer sr-only" />
              <span aria-hidden="true" className="relative w-11 h-6 rounded-full bg-slate-700 transition-colors peer-checked:bg-indigo-600 peer-focus-visible:ring-2 peer-focus-visible:ring-indigo-400 after:content-[''] after:absolute after:top-1 after:left-1 after:w-4 after:h-4 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-5"></span>
              Cuenta no registrada
            </label>
            <div className="space-y-3 relative" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) { setOpen(false); setQuery(''); } }}>
              <label className="block space-y-3">
                <span className="text-[9px] font-black uppercase text-slate-600 ml-1">Plataforma</span>
                <span className="relative block">
                  {selected && !open && <img src={imageOf(selected)} alt="" className="absolute left-4 top-1/2 -translate-y-1/2 w-6 h-6 object-contain pointer-events-none" />}
                  <input required value={open ? query : selectedLabel} onFocus={() => setOpen(true)} onChange={(e) => { setQuery(e.target.value); setOpen(true); }} placeholder="Buscar plataforma..." className={`${CARD_INPUT} ${selected && !open ? 'pl-12' : ''}`} />
                </span>
              </label>
              {open && (
                <div className={MENU}>
                  {noRegistrada
                    ? others.map((p) => option(p.id, p.nombre, p.imagenUrl, { platform: p }))
                    : accounts.map((s) => option(s.id, label(s), imageOf({ sale: s }), { sale: s }))}
                  {(noRegistrada ? others : accounts).length === 0 && (
                    <p className="px-5 py-3 text-[10px] text-slate-500">{noRegistrada || query ? 'Sin resultados.' : cliente ? 'No tiene cuentas. Enciende "Cuenta no registrada".' : 'Primero elige el cliente.'}</p>
                  )}
                </div>
              )}
            </div>
            <label className="block space-y-3">
              <span className="text-[9px] font-black uppercase text-slate-600 ml-1">Perfil/Acceso</span>
              <input required value={perfil} onChange={(e) => setPerfil(e.target.value.toUpperCase())} placeholder="Ej: Perfil 1 / Pin 1234" className={CARD_INPUT} />
            </label>
          </div>

          <label className="block space-y-3">
            <span className={LABEL}>Nota (opcional)</span>
            <input value={nota} onChange={(e) => setNota(e.target.value)} className={INPUT} />
          </label>

          <div className="bg-indigo-600/5 border border-indigo-500/20 p-6 rounded-[32px] text-[10px] font-black uppercase text-slate-400 tracking-widest space-y-2">
            {sale && <p>Antes: perfil {sale.perfil || 'S/N'}, vence {fecha(sale.fechaVencimiento)}</p>}
            <p className="text-emerald-500">No suma puntos, saldo a deber ni ganancia</p>
          </div>

          <p role="alert" className="text-xs font-bold text-red-400">{error}</p>
          <button type="submit" disabled={saving} className="w-full py-5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-black rounded-[30px] uppercase text-[11px] tracking-widest shadow-2xl shadow-indigo-500/20">{saving ? 'Guardando...' : 'Confirmar garantía'}</button>
        </form>
      </div>
    </div>
  );
}
