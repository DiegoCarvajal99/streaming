# Grupoxua: guía de estilo y funciones

React + Vite + Tailwind 4 + Firestore. Se despliega en Vercel al hacer push a `main`. Textos en español.
**Antes de añadir una pantalla o formulario, copiar el patrón equivalente de `src/pages/Sales.jsx`.**

## Colores
| Uso | Clases |
|---|---|
| Fondo app / modal | `bg-slate-900`, `bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950/20` |
| Bordes | `border-slate-800`, `border-slate-700/50` |
| Acción principal | `bg-indigo-600 hover:bg-indigo-500` |
| Dinero / activo / ganancia | `text-emerald-400`, `bg-emerald-500/10` |
| Error / eliminar | `text-red-500`, `bg-red-500/10` |
| Vence hoy / aviso | `text-orange-400`, `text-amber-400` (concursos, promo) |
| Marca de garantía | `text-sky-400`, `bg-sky-500/10` |
| Texto secundario | `text-slate-500` |

## Tipografía y formas
- Títulos de página: `text-5xl font-black tracking-tight uppercase italic`.
- Etiquetas: `text-[10px] font-black uppercase text-slate-500 ml-2 tracking-widest`.
- Todo en `font-black`/`font-bold`; botones en `uppercase tracking-widest`.
- Redondeo: campos `rounded-xl`/`rounded-2xl`, tarjetas `rounded-3xl`, modales `rounded-[32px]`, botones grandes `rounded-[30px]`.

## Formularios en modal
- Contenedor `fixed inset-0 z-[100]`, fondo `bg-black/60 backdrop-blur-md`, caja `max-w-2xl h-[85vh] flex flex-col`.
- Cabecera con título `text-xl font-black italic uppercase` y botón `X`; cuerpo con scroll (`scrollbar-hide`).
- Buscadores (cliente, socio, plataforma): lista flotante propia con imagen de la plataforma; no usar `<datalist>`.
- Segmento `Final`: pide cliente y WhatsApp/apodo. `Distribuidor`: busca en `distribuidores` (contacto = `whatsappLink`).
- Texto de cliente y perfil en mayúsculas.
- Fechas: `components/DatePicker` (capa invisible sobre la tarjeta día/mes); no usar `<input type="date">`.
- Confirmaciones y avisos: `components/ConfirmModal`.
- Referencia: modal "Nueva Venta" en `Sales.jsx` y `components/GarantiaModal.jsx`.

## Funciones compartidas (reutilizar, no duplicar)
- `utils/platformUtils.js`: `normalizePlatforms`, `findPlatform`, `isAvailableForSegment`, `getSalePrice`, `parsePrice`, `formatMoney`, `finalComboDiscount`, promo (`DEFAULT_PROMO`, `isPromoDate`, `restorePromo`).
- `utils/contestUtils.js`: puntos (`buildPurchases`, `pointsForDay`). `utils/debtUtils.js`: saldo semanal.
- `utils/usePromo.js`: configuración de la promo (`config/promo`).

## Reglas del negocio
- Las ventas viven en `ventas`; `estado` es `Activo` o `Renovado`; un combo comparte `comboId`.
- `garantia: true` (cuenta repuesta no registrada): ganancia 0, sin puntos ni deuda.
- Garantía de una cuenta registrada: se actualiza la misma venta y se guarda en `garantias[]`.
- Descuento combo cliente final: $1.000 por plataforma, con la promo marcada, desde la 3ra plataforma se cobra precio distribuidor, o el precio especial de 3 si conviene más.
- La promo es opcional (casilla) y se edita en la sección Promoción.
- Hay dos formularios de venta/renovación: `Sales.jsx` y `Dashboard.jsx`. Un cambio de precios va en ambos.

## Antes de subir
`npm run build`. Commit y push solo cuando se pida.
