import { AlertCircle, CheckCircle2, Trash2, AlertTriangle } from 'lucide-react';

const STYLES = {
  red: { box: 'bg-red-500/10 text-red-500 border border-red-500/20', btn: 'bg-red-600 shadow-red-600/20', icon: <Trash2 size={40} /> },
  emerald: { box: 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20', btn: 'bg-emerald-600 shadow-emerald-600/20', icon: <CheckCircle2 size={40} /> },
  amber: { box: 'bg-amber-500/10 text-amber-500 border border-amber-500/20', btn: 'bg-amber-600 shadow-amber-600/20', icon: <AlertTriangle size={40} /> },
  indigo: { box: 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20', btn: 'bg-indigo-600 shadow-indigo-600/20', icon: <AlertCircle size={40} /> }
};

// Modal de confirmación/aviso con el mismo estilo del sistema (reemplaza alert() y confirm() nativos)
export default function ConfirmModal({
  isOpen, title, message, color = 'indigo', icon,
  confirmText = 'Aceptar', cancelText = 'Volver', showCancel = true,
  onConfirm, onCancel, loading = false
}) {
  if (!isOpen) return null;
  const s = STYLES[color] || STYLES.indigo;
  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-slate-950/95 backdrop-blur-xl animate-in fade-in" onClick={onCancel}></div>
      <div className="relative w-full max-w-sm bg-slate-900 rounded-[32px] border border-slate-800 p-8 shadow-3xl text-center space-y-8 animate-in zoom-in-95 duration-300 my-auto">
        <div className="flex flex-col items-center gap-8">
          <div className={`p-6 rounded-[24px] ${s.box}`}>{icon || s.icon}</div>
          <div className="space-y-3">
            <h3 className="text-2xl font-black italic tracking-tighter uppercase text-white">{title}</h3>
            <p className="text-slate-500 font-bold uppercase text-[9px] tracking-[0.2em] px-6 leading-relaxed">{message}</p>
          </div>
        </div>
        <div className="flex gap-4 pt-4">
          {showCancel && (
            <button onClick={onCancel} className="flex-1 py-4 bg-slate-800 hover:bg-slate-700 text-white font-black rounded-[24px] transition-all text-[10px] uppercase tracking-widest">{cancelText}</button>
          )}
          <button onClick={onConfirm} disabled={loading} className={`flex-1 py-4 ${s.btn} text-white font-black rounded-[24px] shadow-2xl active:scale-95 transition-all text-[10px] uppercase tracking-widest`}>{loading ? '...' : confirmText}</button>
        </div>
      </div>
    </div>
  );
}
