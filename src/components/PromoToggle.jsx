import dayjs from 'dayjs';
import usePromo from '../utils/usePromo';
import { isPromoDate, formatMoney } from '../utils/platformUtils';

// Casilla opcional: se ofrece durante la promo (por hoy o por la fecha de la venta)
export default function PromoToggle({ form, setForm }) {
  const actual = usePromo();
  const promo = form.promo || actual;
  const visible = form.tipoCliente === 'Final' && !form.hacerDescuento &&
    (form.promo || isPromoDate(actual, dayjs().format('YYYY-MM-DD')) || isPromoDate(actual, form.fechaVenta));
  if (!visible) return null;
  return (
    <label className="flex items-center gap-3 cursor-pointer text-[10px] font-black uppercase text-amber-400 tracking-widest">
      <input type="checkbox" className="w-5 h-5 accent-amber-500" checked={!!form.promo} onChange={(e) => setForm({ ...form, promo: e.target.checked ? actual : null })} />
      <span>
        Aplicar {promo.nombre}
        {promo.descuento > 0 && ` · -$${formatMoney(promo.descuento)} en ${promo.plataformas.join(', ')}`}
        {promo.adicionalDistribuidor && ' · 3ra en adelante a precio distribuidor'}
        {promo.comboPrecio > 0 && ` · 3 por $${formatMoney(promo.comboPrecio)} (${promo.comboPlataformas.join(', ')})`}
      </span>
    </label>
  );
}
