import dayjs from 'dayjs';
import { findPlatform, parsePrice, comboCostDiscount } from './platformUtils';

export const parseDate = (s) => {
  if (!s) return dayjs('invalid');
  if (s?.seconds) return dayjs(s.toDate());
  return dayjs(s);
};

// El concurso termina el día fin a las 23:59:59; a las 00:00 del día siguiente se desactiva
export const endExclusive = (c) => dayjs(c.fechaFin).add(1, 'day').startOf('day');

export const hasEnded = (c, now = dayjs()) => !now.isBefore(endExclusive(c));

// Agrupa las ventas del periodo en "compras" (un combo = un solo pago al proveedor)
export function buildPurchases(sales, platforms, c) {
  let start = dayjs(c.fechaInicio).startOf('day');
  if (c.reiniciadoDesde) {
    const r = dayjs(c.reiniciadoDesde);
    if (r.isAfter(start)) start = r;
  }
  const end = endExclusive(c);
  const groups = new Map();
  sales.forEach((s) => {
    if (s.garantia) return; // reposición del proveedor: no se pagó
    const d = parseDate(s.fechaCompra || s.fechaVenta);
    if (!d.isValid() || d.isBefore(start) || !d.isBefore(end)) return;
    const key = s.comboId || s.id;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ ...s, _date: d });
  });
  const montoPorPunto = Number(c.montoPorPunto) || 1000;
  const pts = Number(c.puntosPorMonto) || 1;
  const rows = [];
  groups.forEach((items) => {
    let sum = 0;
    let missing = 0;
    items.forEach((s) => {
      const p = findPlatform(platforms, s.plataformaId);
      if (p) sum += parsePrice(p.precioCompra); else missing++;
    });
    const cost = sum - comboCostDiscount(items.length, sum);
    rows.push({
      key: items[0].comboId || items[0].id,
      fecha: items.reduce((m, s) => (s._date.isAfter(m) ? s._date : m), items[0]._date),
      cliente: items[0].cliente,
      plataformas: items.map((s) => s.plataformaNombre).join(', '),
      cost,
      missing,
      puntos: Math.floor(cost / montoPorPunto) * pts
    });
  });
  rows.sort((a, b) => b.fecha.valueOf() - a.fecha.valueOf());
  const totalCost = rows.reduce((a, r) => a + r.cost, 0);
  const calculados = c.modo === 'acumulado'
    ? Math.floor(totalCost / montoPorPunto) * pts
    : rows.reduce((a, r) => a + r.puntos, 0);
  // ajustePuntos: corrección manual para igualar el conteo real del proveedor
  const totalPuntos = calculados + (Number(c.ajustePuntos) || 0);
  return { rows, totalCost, totalPuntos };
}

// Puntos generados en un día específico (diferencia entre el acumulado al cierre del día y al cierre del día anterior)
export function pointsForDay(sales, platforms, c, day) {
  const d = dayjs(day).startOf('day');
  if (d.isBefore(dayjs(c.fechaInicio).startOf('day')) || d.isAfter(dayjs(c.fechaFin).startOf('day'))) return 0;
  c = { ...c, ajustePuntos: 0 }; // el ajuste no pertenece a ningún día
  const upTo = buildPurchases(sales, platforms, { ...c, fechaFin: d.format('YYYY-MM-DD') }).totalPuntos;
  const prevDay = d.subtract(1, 'day');
  const before = prevDay.isBefore(dayjs(c.fechaInicio).startOf('day'))
    ? 0
    : buildPurchases(sales, platforms, { ...c, fechaFin: prevDay.format('YYYY-MM-DD') }).totalPuntos;
  return upTo - before;
}
