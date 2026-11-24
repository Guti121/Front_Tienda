// Impresión de etiquetas de código de barras: una página por etiqueta, con el
// tamaño real del sticker (@page), barras EAN-13 en vector y N copias.
// Web: abre el diálogo de impresión del navegador. Nativo: expo-print.
import * as Print from "expo-print";

import { pesosFormat } from "../../components/icons/functionFormat";
import { isWeb } from "../../components/token/localstorage";
import { ean13ImgTag, isValidEan13, TOTAL_MODULES } from "./ean13";

// Tamaño fijo del sticker: así viene el rollo de la impresora (58mm de
// ancho). A 30mm de alto el código de barras NO llega a usar el ancho
// completo del PNG del backend (se calculó que haría falta más de 45mm de
// alto para eso) — el grosor de barra queda sub-óptimo pero es el tamaño
// real del sticker, así que `sizeFor()` le da todo el espacio libre que
// puede (ver GAP_MM/MIN_BAR_MM más abajo, ajustados para aprovechar al
// máximo este alto chico).
export const LABEL_WIDTH_MM = 58;
export const LABEL_HEIGHT_MM = 30;
export const MAX_COPIES = 200;
// Tope de etiquetas por impresión (el HTML crece ~3 KB por etiqueta).
export const MAX_TOTAL = 1000;

// Barra más angosta: hasta 0,4 mm. Recomendado >= 0,33 mm.
const MAX_MODULE_MM = 0.4;

// ---- Márgenes y espaciado del sticker (mm) — TOCAR ACÁ para ajustar el
// layout a mano. Se usan tanto para calcular cuánto alto le queda libre al
// código de barras como en el CSS que arma el HTML a imprimir más abajo. ----
const SIDE_PADDING_MM = 1; // izquierda/derecha del sticker, cada lado
const VERTICAL_PADDING_MM = 1.2; // arriba/abajo del sticker, cada lado
const GAP_MM = 0; // separación entre nombre, precio y código
const MIN_BAR_MM = 1; // piso: nunca le damos menos caja que esto al código
// El PNG del backend mide ~44.3x23.7mm (aspecto ~1.87:1): a lo ancho
// disponible completo (56mm) ya se ve a ~30mm de alto — darle más caja que
// eso no agranda el código, solo deja un hueco vacío (la caja lo centra).
// Bajá este número si querés que el sticker impreso sea más corto (menos
// papel desperdiciado al final); subilo solo si tu código de barras
// necesitara más alto por algún motivo — no lo va a agrandar más allá de
// lo que ya permite el ancho completo del sticker.
const MAX_BAR_MM = 40;

const FONT = { name: 8, price: 9 }; // tamaño de letra, en pt
const PT_TO_MM = 0.3528;
const LINE_HEIGHT = 1.1;
const NAME_MAX_LINES = 2; // coincide con -webkit-line-clamp: 2 del CSS

const round1 = (n) => Math.round(n * 10) / 10;

function sizeFor(showName, showPrice) {
  const h = LABEL_HEIGHT_MM;
  const price = FONT.price;
  const name = showName ? FONT.name : null;
  const priceEspacioMm = showPrice ? price * PT_TO_MM * LINE_HEIGHT : 0;
  const nameEspacioMm = name
    ? name * PT_TO_MM * LINE_HEIGHT * NAME_MAX_LINES
    : 0;
  const gaps = (showName ? 1 : 0) + (showPrice ? 1 : 0); // ver GAP_MM
  const libreMm =
    h -
    VERTICAL_PADDING_MM * 2 -
    priceEspacioMm -
    nameEspacioMm -
    gaps * GAP_MM;
  const bar = Math.min(MAX_BAR_MM, Math.max(MIN_BAR_MM, libreMm));
  return {
    w: LABEL_WIDTH_MM,
    h,
    name,
    price,
    bar: round1(bar),
  };
}

const escapeHtml = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );

const clampCopies = (n) =>
  Math.min(MAX_COPIES, Math.max(1, Math.floor(Number(n)) || 1));

function labelHtml(item, c, showPrice, showName) {
  const anchoDisponibleMm = c.w - 2 * SIDE_PADDING_MM;
  let barcode;
  if (item.barcodeImageUrl) {
    // Mismo PNG que se ve en el detalle del producto (lo genera el backend
    // con python-barcode): se reusa tal cual. Va dentro de una caja de
    // tamaño fijo (ancho disponible x alto proporcional al sticker) con
    // object-fit: contain, para que ENCOJA hasta entrar sin recortarse ni
    // estirarse — redibujar las barras localmente es lo que podía
    // desalinearlas.
    barcode =
      `<div style="width:${anchoDisponibleMm}mm;height:${c.bar}mm;display:flex;align-items:center;justify-content:center;overflow:hidden">` +
      `<img src="${escapeHtml(item.barcodeImageUrl)}" alt="" ` +
      `style="max-width:100%;max-height:100%;object-fit:contain" /></div>`;
  } else {
    // Sin el PNG del backend todavía disponible (producto recién creado,
    // la tarea de Celery aún no corrió): se genera localmente como respaldo.
    const moduleMm = Math.min(MAX_MODULE_MM, anchoDisponibleMm / TOTAL_MODULES);
    barcode = ean13ImgTag(item.code, { moduleMm, barHeightMm: c.bar });
  }
  const name = showName
    ? `<div class="name">${escapeHtml(item.nombre)}</div>`
    : "";
  const price =
    showPrice && item.valor != null
      ? `<div class="price">${escapeHtml(pesosFormat(item.valor))}</div>`
      : "";
  return `<div class="label">${name}${price}${barcode}</div>`;
}

/**
 * HTML imprimible. `items`: [{ nombre, valor, code, copies }] — `nombre` solo
 * se imprime en la etiqueta si `showName` está activo (por defecto no, para
 * dejarle todo el espacio al código de barras); siempre se usa en los
 * mensajes de error. Devuelve { html, count } o lanza si algún código no es
 * un EAN-13 válido.
 */
export function buildLabelsHtml(
  items,
  { showPrice = true, showName = false } = {},
) {
  const c = sizeFor(showName, showPrice);
  let body = "";
  let count = 0;
  for (const item of items) {
    if (!isValidEan13(item.code)) {
      throw new Error(
        `“${item.nombre}” no tiene un código de barras válido todavía.`,
      );
    }
    const one = labelHtml(item, c, showPrice, showName);
    const copies = clampCopies(item.copies);
    body += one.repeat(copies);
    count += copies;
  }
  if (count > MAX_TOTAL) {
    throw new Error(
      `Son ${count} etiquetas; el máximo por impresión es ${MAX_TOTAL}.`,
    );
  }
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Etiquetas</title>
<style>
@page { size: ${c.w}mm ${c.h}mm; margin: 0; }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; background: #fff; }
.label { width: ${c.w}mm; height: ${c.h}mm; padding: ${VERTICAL_PADDING_MM}mm ${SIDE_PADDING_MM}mm;
  display: flex; flex-direction: column; align-items: center; justify-content: flex-start;
  gap: ${GAP_MM}mm; overflow: hidden; page-break-after: always; break-after: page;
  font-family: Arial, Helvetica, sans-serif; color: #000; text-align: center; }
.label:last-child { page-break-after: auto; break-after: auto; }
${
  c.name
    ? `.name { font-size: ${c.name}pt; font-weight: 700; line-height: 1.1; max-width: 100%;
  overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical;
  overflow-wrap: anywhere; }`
    : ""
}
.price { font-size: ${c.price}pt; font-weight: 700; line-height: 1.1; }
img { display: block; flex: none; }
</style></head><body>${body}</body></html>`;
  return { html, count };
}

export async function printLabels(items, opts = {}) {
  const { showName = false, showPrice = true } = opts;
  const c = sizeFor(showName, showPrice);
  const { html, count } = buildLabelsHtml(items, opts);

  if (isWeb) {
    const w = window.open("", "_blank");
    if (!w) throw new Error("No se pudo abrir la ventana de impresión.");
    w.document.write(html);
    w.document.close();
    w.focus();
    // Espera un tick a que el navegador maquete el SVG antes de imprimir.
    setTimeout(() => w.print(), 250);
  } else {
    const pt = 72 / 25.4; // mm -> puntos (iOS usa width/height en pt)
    // Portrait siempre: la impresora de rollo continuo de 58mm espera que el
    // ancho declarado sea el eje fijo del rollo, sin importar si el alto es
    // mayor o menor — igual que el ticket de factura (58mm), que nunca pide
    // landscape. Pedir landscape acá hacía que imprimiera a lo largo del
    // rollo en vez de a lo ancho.
    await Print.printAsync({
      html,
      width: c.w * pt,
      height: c.h * pt,
      orientation: Print.Orientation.portrait,
    });
  }
  return count;
}
