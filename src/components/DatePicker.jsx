import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import dayjs from 'dayjs';
import 'dayjs/locale/es';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

dayjs.locale('es');

const WEEKDAYS = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sa', 'Do'];

// Calendario con el estilo del sistema (reemplaza el selector nativo del navegador).
// Mantiene la misma interfaz que <input type="date">: value "YYYY-MM-DD" y onChange(e) con e.target.value.
// Si recibe className con "absolute" funciona como capa invisible sobre un campo ya diseñado.
export default function DatePicker({ value, onChange, className = '', disabled = false }) {
  const [open, setOpen] = useState(false);
  const [visible, setVisible] = useState(false);
  const [viewMonth, setViewMonth] = useState(dayjs(value || undefined).startOf('month'));

  const selected = value && dayjs(value).isValid() ? dayjs(value) : null;
  const today = dayjs();

  const openPicker = (e) => {
    e?.stopPropagation?.();
    if (disabled) return;
    setViewMonth((selected || today).startOf('month'));
    setOpen(true);
    // dos frames para que la transición de entrada sea suave
    requestAnimationFrame(() => requestAnimationFrame(() => setVisible(true)));
  };

  const closePicker = () => {
    setVisible(false);
    setTimeout(() => setOpen(false), 250);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === 'Escape') closePicker(); };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prevOverflow; };
  }, [open]);

  const pick = (d) => {
    onChange?.({ target: { value: d.format('YYYY-MM-DD') } });
    closePicker();
  };

  const offset = (viewMonth.day() + 6) % 7; // semana inicia en lunes
  const daysInMonth = viewMonth.daysInMonth();
  const cells = [];
  for (let i = 0; i < offset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(viewMonth.date(d));

  return (
    <>
      <button type="button" onClick={openPicker} disabled={disabled} className={`${className} text-left`}>
        {selected ? selected.format('DD/MM/YYYY') : 'Seleccionar fecha'}
      </button>

      {open && createPortal(
        <div
          className="fixed inset-0 z-[300] flex items-end sm:items-center justify-center p-0 sm:p-6"
          onClick={(e) => e.stopPropagation()}
        >
          <div
            className={`fixed inset-0 bg-slate-950/90 backdrop-blur-md transition-opacity duration-300 ease-out ${visible ? 'opacity-100' : 'opacity-0'}`}
            onClick={closePicker}
          ></div>
          <div
            className={`relative w-full sm:max-w-sm bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950/30 border border-slate-800 shadow-2xl rounded-t-[32px] sm:rounded-[32px] p-6 sm:p-8 space-y-6 transition-all duration-300 ease-out transform ${visible ? 'opacity-100 translate-y-0 sm:scale-100' : 'opacity-0 translate-y-8 sm:translate-y-2 sm:scale-95'}`}
          >
            <div className="flex items-center justify-between">
              <button type="button" onClick={() => setViewMonth((m) => m.subtract(1, 'month'))} className="p-3 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-2xl transition-all active:scale-95"><ChevronLeft size={18} /></button>
              <div className="text-center">
                <p className="text-lg font-black text-white uppercase italic tracking-tighter leading-none">{viewMonth.format('MMMM')}</p>
                <p className="text-[10px] font-black text-indigo-400 uppercase tracking-[0.3em] mt-1">{viewMonth.format('YYYY')}</p>
              </div>
              <button type="button" onClick={() => setViewMonth((m) => m.add(1, 'month'))} className="p-3 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-2xl transition-all active:scale-95"><ChevronRight size={18} /></button>
            </div>

            <div className="grid grid-cols-7 gap-1">
              {WEEKDAYS.map((w) => (
                <div key={w} className="text-center text-[9px] font-black uppercase text-slate-500 tracking-widest py-2">{w}</div>
              ))}
              {cells.map((d, i) => {
                if (!d) return <div key={`e${i}`} />;
                const isSel = selected && d.isSame(selected, 'day');
                const isToday = d.isSame(today, 'day');
                return (
                  <button
                    type="button"
                    key={d.format('YYYY-MM-DD')}
                    onClick={() => pick(d)}
                    className={`aspect-square rounded-2xl text-xs font-black transition-all active:scale-90 ${
                      isSel
                        ? 'bg-indigo-600 text-white shadow-[0_0_20px_rgba(79,70,229,0.5)]'
                        : isToday
                          ? 'bg-indigo-500/10 text-indigo-300 border border-indigo-500/30 hover:bg-indigo-500/20'
                          : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {d.date()}
                  </button>
                );
              })}
            </div>

            <div className="flex gap-3 pt-2">
              <button type="button" onClick={() => pick(today)} className="flex-1 py-4 bg-indigo-600/10 hover:bg-indigo-600 text-indigo-300 hover:text-white font-black rounded-2xl text-[10px] uppercase tracking-widest border border-indigo-500/20 transition-all">Hoy</button>
              <button type="button" onClick={closePicker} className="flex-1 py-4 bg-slate-800 hover:bg-slate-700 text-slate-400 font-black rounded-2xl text-[10px] uppercase tracking-widest transition-all flex items-center justify-center gap-2"><X size={14} /> Cerrar</button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
