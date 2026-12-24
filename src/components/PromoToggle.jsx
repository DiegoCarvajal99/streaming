import dayjs from 'dayjs';
import { isPromoDate } from '../utils/platformUtils';

// Casilla opcional: se ofrece durante la promo (por hoy o por la fecha de la venta)
export default function PromoToggle({ form, setForm }) {
  const visible = form.tipoCliente === 'Final' && !form.hacerDescuento &&
    (form.promo || isPromoDate(dayjs().format('YYYY-MM-DD')) || isPromoDate(form.fechaVenta));
  if (!visible) return null;
  return (
    <label className="flex items-center gap-3 cursor-pointer text-[10px] font-black uppercase text-amber-400 tracking-widest">
      <input type="checkbox" className="w-5 h-5 accent-amber-500" checked={!!form.promo} onChange={(e) => setForm({ ...form, promo: e.target.checked })} />
      Aplicar promo Navidad (-$2.000 en Netflix TV, Disney Premium, Spotify y YouTube)
    </label>
  );
}
