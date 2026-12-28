import { useState, useEffect, useMemo } from 'react';
import { usePageReady } from '../utils/pageReady';
import { collection, addDoc, getDocs, getDoc, setDoc, updateDoc, deleteDoc, deleteField, doc } from 'firebase/firestore';
import { db } from '../firebase';
import dayjs from 'dayjs';
import DatePicker from '../components/DatePicker';
import 'dayjs/locale/es';
import { Trophy, Plus, X, Edit3, Trash2, Power, ChevronDown, ChevronUp, Copy, CheckCircle2, Calendar } from 'lucide-react';
import { normalizePlatforms, formatMoney } from '../utils/platformUtils';
import { endExclusive, hasEnded, buildPurchases } from '../utils/contestUtils';
import ConfirmModal from '../components/ConfirmModal';

dayjs.locale('es');

const SEED_FLAG = 'concursoDic2026Seeded';
const EMPTY_FORM = {
  nombre: '', fechaInicio: dayjs().format('YYYY-MM-DD'), fechaFin: dayjs().endOf('month').format('YYYY-MM-DD'),
  montoPorPunto: 1000, puntosPorMonto: 1, modo: 'compra', activo: true
};

export default function Contests() {
  const [contests, setContests] = useState([]);
  const [sales, setSales] = useState([]);
  const [platforms, setPlatforms] = useState([]);
  const [loading, setLoading] = useState(true);
  usePageReady(!loading);
  const [now, setNow] = useState(dayjs());
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [expandedId, setExpandedId] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  const [reactivateTarget, setReactivateTarget] = useState(null);
  const [dialog, setDialog] = useState({ isOpen: false });
  const closeDialog = () => setDialog({ isOpen: false });
  const showAlert = (message, title = 'Aviso') => setDialog({ isOpen: true, title, message, color: 'amber', showCancel: false, confirmText: 'Entendido', onConfirm: closeDialog });
  const askConfirm = (title, message, onConfirm) => setDialog({ isOpen: true, title, message, color: 'red', showCancel: true, confirmText: 'Eliminar', onConfirm: async () => { closeDialog(); await onConfirm(); } });

  const loadContests = async () => {
    // Concurso de diciembre preconfigurado (una sola vez)
    try {
      if (!localStorage.getItem(SEED_FLAG)) {
        const ref = doc(db, 'concursos', 'diciembre-2026');
        const snap = await getDoc(ref);
        if (!snap.exists()) {
          await setDoc(ref, {
            nombre: 'Concurso Diciembre 2026', fechaInicio: '2026-12-02', fechaFin: '2026-12-31',
            montoPorPunto: 1000, puntosPorMonto: 1, modo: 'compra', activo: true
          });
        }
        localStorage.setItem(SEED_FLAG, '1');
      }
    } catch (e) { console.error('Error creando concurso inicial:', e); }
    const snap = await getDocs(collection(db, 'concursos'));
    setContests(snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.fechaInicio || '').localeCompare(a.fechaInicio || '')));
  };

  useEffect(() => {
    (async () => {
      try {
        await loadContests();
        const [sSnap, pSnap] = await Promise.all([getDocs(collection(db, 'ventas')), getDocs(collection(db, 'plataformas'))]);
        setSales(sSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setPlatforms(normalizePlatforms(pSnap.docs.map((d) => ({ id: d.id, ...d.data() }))));
      } catch (e) { console.error(e); } finally { setLoading(false); }
    })();
    const t = setInterval(() => setNow(dayjs()), 30000);
    return () => clearInterval(t);
  }, []);

  // Al llegar el día siguiente a la fecha fin a las 00:00: se desactiva y se congelan los puntos finales
  useEffect(() => {
    if (loading) return;
    contests.forEach(async (c) => {
      if (hasEnded(c, now) && (c.activo || !c.finalizado)) {
        const r = buildPurchases(sales, platforms, c);
        const patch = { activo: false, finalizado: true, puntosFinales: r.totalPuntos, costoFinal: r.totalCost };
        try {
          await updateDoc(doc(db, 'concursos', c.id), patch);
          setContests((prev) => prev.map((x) => (x.id === c.id ? { ...x, ...patch } : x)));
        } catch (e) { console.error(e); }
      }
    });
  }, [now, contests, loading, sales, platforms]);

  // Fija en 447 los puntos actuales de diciembre (una sola vez); las compras nuevas siguen sumando
  useEffect(() => {
    const c = contests.find((x) => x.id === 'diciembre-2026');
    if (!c || c.finalizado || c.ajustePuntos !== undefined || platforms.length === 0) return;
    const patch = { ajustePuntos: 447 - buildPurchases(sales, platforms, c).totalPuntos };
    updateDoc(doc(db, 'concursos', c.id), patch)
      .then(() => setContests((prev) => prev.map((x) => (x.id === c.id ? { ...x, ...patch } : x))))
      .catch((e) => console.error(e));
  }, [contests, sales, platforms]);

  const computed = useMemo(() => {
    const map = {};
    contests.forEach((c) => {
      const r = buildPurchases(sales, platforms, c);
      // Si el concurso finalizó, se muestran los puntos congelados
      if (c.finalizado && c.puntosFinales !== undefined) {
        map[c.id] = { ...r, totalPuntos: c.puntosFinales, totalCost: c.costoFinal ?? r.totalCost };
      } else map[c.id] = r;
    });
    return map;
  }, [contests, sales, platforms]);

  const openModal = (c = null) => {
    if (c) {
      setEditingId(c.id);
      setFormData({
        nombre: c.nombre, fechaInicio: c.fechaInicio, fechaFin: c.fechaFin,
        montoPorPunto: c.montoPorPunto, puntosPorMonto: c.puntosPorMonto, modo: c.modo || 'compra', activo: !!c.activo
      });
    } else {
      setEditingId(null);
      setFormData(EMPTY_FORM);
    }
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (formData.fechaFin < formData.fechaInicio) { showAlert('La fecha fin no puede ser anterior a la de inicio.', 'Fechas inválidas'); return; }
    const payload = {
      nombre: formData.nombre, fechaInicio: formData.fechaInicio, fechaFin: formData.fechaFin,
      montoPorPunto: Number(formData.montoPorPunto) || 1000, puntosPorMonto: Number(formData.puntosPorMonto) || 1,
      modo: formData.modo, activo: formData.activo
    };
    // Si se edita la fecha fin hacia el futuro, el concurso deja de estar finalizado
    if (!hasEnded({ fechaFin: formData.fechaFin })) { payload.finalizado = false; payload.puntosFinales = deleteField(); payload.costoFinal = deleteField(); }
    try {
      if (editingId) await updateDoc(doc(db, 'concursos', editingId), payload);
      else await addDoc(collection(db, 'concursos'), payload);
      setIsModalOpen(false);
      await loadContests();
    } catch (err) { console.error(err); showAlert('Error al guardar: ' + err.message, 'Error'); }
  };

  const toggleActive = async (c) => {
    if (hasEnded(c, now)) {
      showAlert('Este concurso ya terminó (fecha fin superada). Edita la fecha fin si quieres reactivarlo.', 'Concurso finalizado');
      return;
    }
    if (c.activo) {
      // Pausar: conserva fechas y puntos
      await updateDoc(doc(db, 'concursos', c.id), { activo: false });
      setContests((prev) => prev.map((x) => (x.id === c.id ? { ...x, activo: false } : x)));
    } else {
      setReactivateTarget(c);
    }
  };

  const confirmReactivate = async (restart) => {
    const c = reactivateTarget;
    const patch = restart ? { activo: true, reiniciadoDesde: dayjs().toISOString(), ajustePuntos: 0 } : { activo: true };
    await updateDoc(doc(db, 'concursos', c.id), patch);
    setContests((prev) => prev.map((x) => (x.id === c.id ? { ...x, ...patch } : x)));
    setReactivateTarget(null);
  };

  const handleDelete = (c) => {
    askConfirm('¿Eliminar concurso?', `Esta acción es permanente. Vas a eliminar "${c.nombre}".`, async () => {
      await deleteDoc(doc(db, 'concursos', c.id));
      await loadContests();
    });
  };

  const copySummary = async (c) => {
    const r = computed[c.id];
    const lines = [
      `${c.nombre} (${dayjs(c.fechaInicio).format('DD/MM/YYYY')} - ${dayjs(c.fechaFin).format('DD/MM/YYYY')})`,
      `Regla: ${c.puntosPorMonto} punto(s) por cada $${formatMoney(c.montoPorPunto)} (${c.modo === 'acumulado' ? 'sobre el total acumulado' : 'por cada compra'}, sin redondear hacia arriba)`,
      `Total pagado: $${formatMoney(r.totalCost)} | Puntos: ${r.totalPuntos}`,
      '',
      ...r.rows.slice().reverse().map((x) => `${x.fecha.format('DD/MM/YYYY HH:mm')} | ${x.plataformas} | $${formatMoney(x.cost)} | ${c.modo === 'acumulado' ? '-' : x.puntos + ' pts'}`)
    ];
    await navigator.clipboard.writeText(lines.join('\n'));
    setCopiedId(c.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const statusOf = (c) => {
    if (!now.isBefore(endExclusive(c))) return { label: 'Finalizado', cls: 'bg-slate-800 text-slate-500 border-slate-700' };
    if (!c.activo) return { label: 'Inactivo', cls: 'bg-slate-800 text-slate-500 border-slate-700' };
    if (now.isBefore(dayjs(c.fechaInicio).startOf('day'))) return { label: 'Programado', cls: 'bg-amber-500/10 text-amber-400 border-amber-500/20' };
    return { label: 'Activo', cls: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' };
  };

  return (
    <div className="space-y-10 animate-in fade-in slide-in-from-bottom-6 duration-1000">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6">
        <div className="space-y-1">
          <h2 className="text-5xl font-black tracking-tighter italic uppercase bg-gradient-to-r from-amber-400 to-orange-500 bg-clip-text text-transparent">Concursos</h2>
          <p className="text-slate-500 font-bold uppercase text-[10px] tracking-[0.2em]">Puntos por compras a proveedores</p>
        </div>
        <button onClick={() => openModal()} className="px-8 py-5 bg-amber-600 hover:bg-amber-500 text-white rounded-[30px] font-black text-xs uppercase tracking-widest transition-all shadow-2xl flex items-center gap-3 active:scale-95">
          <Plus size={20} strokeWidth={3} /> Nuevo Concurso
        </button>
      </div>

      {loading && <p className="text-slate-500 text-xs font-bold uppercase tracking-widest">Cargando...</p>}

      <div className="space-y-6">
        {contests.map((c) => {
          const r = computed[c.id] || { rows: [], totalCost: 0, totalPuntos: 0 };
          const st = statusOf(c);
          const open = expandedId === c.id;
          const isOn = c.activo && now.isBefore(endExclusive(c));
          return (
            <div key={c.id} className="bg-slate-900/60 border border-slate-800 rounded-[40px] p-8 space-y-6 shadow-2xl">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                <div className="flex items-center gap-5">
                  <div className="w-14 h-14 rounded-2xl bg-amber-500/10 flex items-center justify-center text-amber-400"><Trophy size={28} /></div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-3 flex-wrap">
                      <h3 className="text-xl font-black text-white italic uppercase tracking-tighter">{c.nombre}</h3>
                      <span className={`text-[9px] font-black uppercase px-3 py-1 rounded-full border ${st.cls}`}>{st.label}</span>
                    </div>
                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2">
                      <Calendar size={12} /> {dayjs(c.fechaInicio).format('DD MMM YYYY')} → {dayjs(c.fechaFin).format('DD MMM YYYY')} · {c.puntosPorMonto} pto por cada ${formatMoney(c.montoPorPunto)} · {c.modo === 'acumulado' ? 'sobre total' : 'por compra'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-8">
                  <div className="text-right">
                    <p className="text-[9px] font-black uppercase text-slate-500 tracking-widest">Puntos ganados</p>
                    <p className="text-5xl font-black text-amber-400 tracking-tighter leading-none">{r.totalPuntos}</p>
                    <p className="text-[9px] font-bold text-slate-600 uppercase mt-1">Pagado ${formatMoney(r.totalCost)}</p>
                    {c.reiniciadoDesde && <p className="text-[8px] font-bold text-amber-500/70 uppercase mt-1">Reiniciado el {dayjs(c.reiniciadoDesde).format('DD MMM HH:mm')}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    <button onClick={() => toggleActive(c)} title={isOn ? 'Desactivar' : 'Activar'} className={`p-3 rounded-xl border transition-all ${isOn ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' : 'bg-slate-800 border-slate-700 text-slate-500'}`}><Power size={18} /></button>
                    <button onClick={() => openModal(c)} className="p-3 bg-slate-800 text-slate-400 hover:text-white rounded-xl transition-all"><Edit3 size={18} /></button>
                    <button onClick={() => handleDelete(c)} className="p-3 bg-red-500/10 text-red-500/60 hover:bg-red-600 hover:text-white rounded-xl transition-all"><Trash2 size={18} /></button>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 border-t border-slate-800 pt-4">
                <button onClick={() => setExpandedId(open ? null : c.id)} className="flex items-center gap-2 text-indigo-400 hover:text-white text-[10px] font-black uppercase tracking-widest transition-colors">
                  {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />} Ver desglose ({r.rows.length} compras)
                </button>
                <button onClick={() => copySummary(c)} className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all">
                  {copiedId === c.id ? <><CheckCircle2 size={14} className="text-emerald-400" /> Copiado</> : <><Copy size={14} /> Copiar resumen</>}
                </button>
              </div>

              {open && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="border-b border-slate-800">
                        <th className="py-3 pr-4 text-[9px] font-black uppercase text-slate-500 tracking-widest">Fecha</th>
                        <th className="py-3 pr-4 text-[9px] font-black uppercase text-slate-500 tracking-widest">Plataformas</th>
                        <th className="py-3 pr-4 text-[9px] font-black uppercase text-slate-500 tracking-widest text-right">Pagado</th>
                        <th className="py-3 text-[9px] font-black uppercase text-slate-500 tracking-widest text-right">Puntos</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/50">
                      {r.rows.map((x) => (
                        <tr key={x.key}>
                          <td className="py-3 pr-4 text-[11px] font-bold text-slate-300 whitespace-nowrap">{x.fecha.format('DD MMM YYYY HH:mm')}</td>
                          <td className="py-3 pr-4 text-[11px] font-black text-white uppercase">{x.plataformas}{x.missing > 0 && <span className="text-amber-400"> (⚠ plataforma sin costo)</span>}</td>
                          <td className="py-3 pr-4 text-[11px] font-bold text-rose-400 text-right">${formatMoney(x.cost)}</td>
                          <td className="py-3 text-[11px] font-black text-amber-400 text-right">{c.modo === 'acumulado' ? '—' : x.puntos}</td>
                        </tr>
                      ))}
                      {r.rows.length === 0 && (
                        <tr><td colSpan={4} className="py-6 text-center text-[10px] font-bold text-slate-600 uppercase tracking-widest">Sin compras en el periodo</td></tr>
                      )}
                    </tbody>
                  </table>
                  <p className="text-[9px] font-bold text-slate-600 uppercase tracking-widest mt-4">El costo se calcula con el precio de compra de cada plataforma (con descuento de combo, igual que el Dashboard).</p>
                </div>
              )}
            </div>
          );
        })}
        {!loading && contests.length === 0 && (
          <div className="p-20 text-center space-y-4">
            <div className="inline-block p-6 bg-slate-800 rounded-full text-slate-600"><Trophy size={40} /></div>
            <p className="text-slate-500 font-bold uppercase text-xs tracking-widest">No hay concursos registrados.</p>
          </div>
        )}
      </div>

      <ConfirmModal
        isOpen={dialog.isOpen}
        title={dialog.title}
        message={dialog.message}
        color={dialog.color}
        showCancel={dialog.showCancel}
        confirmText={dialog.confirmText}
        onConfirm={dialog.onConfirm}
        onCancel={closeDialog}
      />

      {reactivateTarget && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-6">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-md" onClick={() => setReactivateTarget(null)}></div>
          <div className="relative w-full max-w-md bg-slate-900 rounded-[40px] border border-slate-800 shadow-2xl p-10 space-y-6 text-center animate-in zoom-in-95 duration-300">
            <div className="mx-auto w-16 h-16 rounded-2xl bg-amber-500/10 flex items-center justify-center text-amber-400"><Trophy size={30} /></div>
            <div className="space-y-2">
              <h3 className="text-2xl font-black italic uppercase text-white tracking-tighter">Reactivar concurso</h3>
              <p className="text-slate-500 font-bold text-[11px] uppercase tracking-widest leading-relaxed">
                {reactivateTarget.nombre} mantiene sus fechas ({dayjs(reactivateTarget.fechaInicio).format('DD MMM')} → {dayjs(reactivateTarget.fechaFin).format('DD MMM YYYY')}). ¿Qué deseas hacer con los puntos?
              </p>
            </div>
            <div className="space-y-3">
              <button onClick={() => confirmReactivate(false)} className="w-full py-4 bg-emerald-600 hover:bg-emerald-500 text-white font-black rounded-2xl uppercase text-[10px] tracking-widest shadow-xl">Seguir acumulando puntos</button>
              <button onClick={() => confirmReactivate(true)} className="w-full py-4 bg-amber-600 hover:bg-amber-500 text-white font-black rounded-2xl uppercase text-[10px] tracking-widest shadow-xl">Reiniciar desde 0</button>
              <button onClick={() => setReactivateTarget(null)} className="w-full py-3 bg-slate-800 text-slate-400 font-black rounded-2xl uppercase text-[10px] tracking-widest">Cancelar</button>
            </div>
          </div>
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
          <div className="fixed inset-0 bg-black/60 backdrop-blur-md"></div>
          <div className="relative w-full max-w-lg bg-slate-900 rounded-[50px] border border-slate-800 shadow-2xl animate-in zoom-in-95 duration-300 p-10 space-y-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-3xl font-black italic uppercase text-white tracking-tighter">{editingId ? 'Editar Concurso' : 'Nuevo Concurso'}</h3>
              <button onClick={() => setIsModalOpen(false)} className="p-3 hover:bg-slate-800 rounded-2xl transition-all text-slate-400 hover:text-white"><X size={24} /></button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase text-slate-500 ml-2">Nombre</label>
                <input required value={formData.nombre} onChange={(e) => setFormData({ ...formData, nombre: e.target.value })} placeholder="Concurso Diciembre" className="w-full bg-slate-800/50 border border-slate-700/50 rounded-2xl px-6 py-4 text-white font-black text-xs" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase text-slate-500 ml-2">Inicio</label>
                  <DatePicker required type="date" value={formData.fechaInicio} onChange={(e) => setFormData({ ...formData, fechaInicio: e.target.value })} className="w-full bg-slate-800/50 border border-slate-700/50 rounded-2xl px-6 py-4 text-white font-black text-xs" />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase text-slate-500 ml-2">Fin (se apaga 00:00 del día siguiente)</label>
                  <DatePicker required type="date" value={formData.fechaFin} onChange={(e) => setFormData({ ...formData, fechaFin: e.target.value })} className="w-full bg-slate-800/50 border border-slate-700/50 rounded-2xl px-6 py-4 text-white font-black text-xs" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase text-slate-500 ml-2">Por cada $ (monto)</label>
                  <input required type="number" min="1" value={formData.montoPorPunto} onChange={(e) => setFormData({ ...formData, montoPorPunto: e.target.value })} className="w-full bg-slate-800/50 border border-slate-700/50 rounded-2xl px-6 py-4 text-white font-black text-xs" />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase text-slate-500 ml-2">Puntos que da</label>
                  <input required type="number" min="1" value={formData.puntosPorMonto} onChange={(e) => setFormData({ ...formData, puntosPorMonto: e.target.value })} className="w-full bg-slate-800/50 border border-slate-700/50 rounded-2xl px-6 py-4 text-white font-black text-xs" />
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase text-slate-500 ml-2">Cómo se calculan los puntos</label>
                <select value={formData.modo} onChange={(e) => setFormData({ ...formData, modo: e.target.value })} className="w-full bg-slate-900 border border-slate-700/50 rounded-2xl px-6 py-4 text-white font-black text-xs">
                  <option value="compra">Por cada compra (9.500 = 9 pts, cada pago aparte)</option>
                  <option value="acumulado">Sobre el total acumulado del concurso</option>
                </select>
              </div>
              <div className="flex items-center justify-between p-5 bg-slate-800/30 rounded-3xl border border-slate-800/50">
                <span className={`text-[10px] font-black uppercase ${formData.activo ? 'text-emerald-400' : 'text-slate-500'}`}>{formData.activo ? 'Activo' : 'Inactivo'}</span>
                <button type="button" onClick={() => setFormData({ ...formData, activo: !formData.activo })} className={`w-14 h-8 rounded-full relative transition-colors ${formData.activo ? 'bg-indigo-600' : 'bg-slate-700'}`}>
                  <div className={`absolute top-1 w-6 h-6 bg-white rounded-full transition-all ${formData.activo ? 'left-7' : 'left-1'}`}></div>
                </button>
              </div>
              <div className="flex gap-4 pt-2">
                <button type="button" onClick={() => setIsModalOpen(false)} className="flex-1 py-5 bg-slate-800 text-slate-400 font-black rounded-3xl uppercase text-[10px] tracking-widest">Cancelar</button>
                <button type="submit" className="flex-1 py-5 bg-amber-600 hover:bg-amber-500 text-white font-black rounded-3xl uppercase text-[10px] tracking-widest shadow-xl">Guardar</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
