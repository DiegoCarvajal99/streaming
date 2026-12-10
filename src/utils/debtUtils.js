import dayjs from 'dayjs';
import { findPlatform, parsePrice, comboCostDiscount } from './platformUtils';
import { parseDate } from './contestUtils';

// La semana va del sábado 00:00 al viernes 23:59:59
export function weekRange(now = dayjs()) {
  const daysSinceSaturday = (now.day() - 6 + 7) % 7;
  const start = now.startOf('day').subtract(daysSinceSaturday, 'day');
  const end = start.add(7, 'day'); // exclusivo: sábado siguiente 00:00
  return { start, end };
}

// Deuda = costo de compra de las ventas de la semana que aún no están cubiertas por un pago confirmado
export function computeWeeklyDebt(sales, platforms, payments, now = dayjs()) {
  const { start, end } = weekRange(now);
  const paidIds = new Set();
  payments.forEach((p) => (p.ventaIds || []).forEach((id) => paidIds.add(id)));

  const groups = new Map();
  sales.forEach((s) => {
    const d = parseDate(s.fechaCompra || s.fechaVenta);
    if (!d.isValid() || d.isBefore(start) || !d.isBefore(end)) return;
    if (paidIds.has(s.id)) return;
    const key = s.comboId || s.id;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(s);
  });

  let debt = 0;
  const saleIds = [];
  groups.forEach((items) => {
    let sum = 0;
    items.forEach((s) => {
      saleIds.push(s.id);
      const p = findPlatform(platforms, s.plataformaId);
      if (p) sum += parsePrice(p.precioCompra);
    });
    debt += sum - comboCostDiscount(items.length, sum);
  });

  const weekKey = start.format('YYYY-MM-DD');
  const paidThisWeek = payments
    .filter((p) => p.semanaInicio === weekKey)
    .reduce((a, p) => a + (Number(p.monto) || 0), 0);

  const friday = now.day() === 5;
  const deadline = end.subtract(1, 'day').hour(21).minute(0).second(0); // viernes 9 pm
  return { start, end, weekKey, debt, saleIds, paidThisWeek, isFriday: friday, deadline, overdue: friday && now.isAfter(deadline) };
}
