// Utilidades compartidas para plataformas (formato unificado + compatibilidad con el formato anterior)

export const parsePrice = (v) => {
  if (typeof v === 'number') return v;
  if (!v) return 0;
  return Number(String(v).replace(/[^-\d]/g, '')) || 0;
};

const isUnifiedDoc = (d) => d.precioVentaFinal !== undefined || d.precioVentaDistribuidor !== undefined;

const buildUnified = (d) => ({
  id: d.id,
  nombre: d.nombre || '',
  vigenciaDias: Number(d.vigenciaDias) || 0,
  precioCompra: parsePrice(d.precioCompra),
  precioVentaFinal: parsePrice(d.precioVentaFinal),
  precioVentaDistribuidor: parsePrice(d.precioVentaDistribuidor),
  imagenUrl: d.imagenUrl || '',
  activa: d.activa !== false,
  legacyIds: [...new Set([d.id, ...(d.legacyIds || [])])],
  docIds: [d.id],
  legacy: false,
  compraConflict: null
});

const buildFromLegacy = (fin, dist) => {
  const primary = fin || dist;
  const finActive = fin ? fin.activa !== false : false;
  const distActive = dist ? dist.activa !== false : false;
  const anyActive = finActive || distActive;
  const finPrice = fin ? parsePrice(fin.precioVenta) : 0;
  const distPrice = dist ? parsePrice(dist.precioVenta) : 0;
  const compraFin = fin ? parsePrice(fin.precioCompra) : 0;
  const compraDist = dist ? parsePrice(dist.precioCompra) : 0;
  return {
    id: primary.id,
    nombre: primary.nombre || '',
    vigenciaDias: Number(primary.vigenciaDias) || 0,
    precioCompra: parsePrice(primary.precioCompra),
    // Si una de las dos estaba desactivada mientras la otra seguía activa, ese segmento queda sin precio (oculto)
    precioVentaFinal: anyActive && !finActive ? 0 : finPrice,
    precioVentaDistribuidor: anyActive && !distActive ? 0 : distPrice,
    imagenUrl: primary.imagenUrl || (dist && dist.imagenUrl) || (fin && fin.imagenUrl) || '',
    activa: anyActive || (!fin || !dist ? primary.activa !== false : false),
    legacyIds: [fin?.id, dist?.id].filter(Boolean),
    docIds: [fin?.id, dist?.id].filter(Boolean),
    legacy: true,
    compraConflict: fin && dist && compraFin !== compraDist ? { final: compraFin, distribuidor: compraDist } : null
  };
};

// Convierte los documentos crudos de Firestore al formato unificado (une en memoria los que tengan el mismo nombre)
export function normalizePlatforms(raw) {
  const sorted = [...raw].sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));
  const result = [];
  const groups = new Map();
  sorted.forEach((d) => {
    if (isUnifiedDoc(d)) { result.push(buildUnified(d)); return; }
    const key = (d.nombre || '').trim().toUpperCase();
    let g = groups.get(key);
    if (!g) { g = { final: null, dist: null }; groups.set(key, g); }
    const slot = d.tipo === 'Distribuidor' ? 'dist' : 'final';
    if (!g[slot]) g[slot] = d;
    else result.push(buildFromLegacy(slot === 'final' ? d : null, slot === 'dist' ? d : null));
  });
  groups.forEach((g) => result.push(buildFromLegacy(g.final, g.dist)));
  return result.sort((a, b) => a.nombre.localeCompare(b.nombre));
}

// Busca la plataforma de una venta aunque la venta tenga un ID anterior a la unificación
export function findPlatform(platforms, id) {
  if (!id) return undefined;
  return platforms.find((p) => p.id === id) || platforms.find((p) => p.legacyIds?.includes(id));
}

// Visible en listas de venta solo si está activa y tiene precio para ese segmento
export function isAvailableForSegment(p, segment) {
  if (!p || p.activa === false) return false;
  if (segment === 'Final') return p.precioVentaFinal > 0;
  if (segment === 'Distribuidor') return p.precioVentaDistribuidor > 0;
  return false;
}

// Promo de Navidad 2026: solo clientes finales y solo si se marca en la venta
const PROMO = { desde: '2026-12-24', hasta: '2026-12-31', descuento: 2000,
  plataformas: ['NETFLIX TV', 'DISNEY PREMIUM', 'SPOTIFY PREMIUM', 'YOUTUBE PREMIUM'] };

export const isPromoDate = (fecha) => fecha >= PROMO.desde && fecha <= PROMO.hasta;

const promoDiscount = (p) =>
  PROMO.plataformas.includes((p.nombre || '').trim().toUpperCase()) ? PROMO.descuento : 0;

export function getSalePrice(p, segment, useDistributorPrice = false, promo = false) {
  if (!p) return 0;
  if (segment === 'Distribuidor') return p.precioVentaDistribuidor || 0;
  if (segment === 'Final') {
    if (useDistributorPrice && p.precioVentaDistribuidor > 0) return p.precioVentaDistribuidor;
    return Math.max((p.precioVentaFinal || 0) - (promo ? promoDiscount(p) : 0), 0);
  }
  return p.precioVentaFinal || p.precioVentaDistribuidor || 0;
}

export const comboCostDiscount = (count, sumCompra) => {
  if (count >= 2 && sumCompra >= 10000) {
    if (count === 2) return 500;
    if (count === 3) return 1000;
    return 1500;
  }
  return 0;
};

export const formatMoney = (n) => String(Math.round(n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
