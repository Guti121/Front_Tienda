// Impresión de etiquetas de código de barras: una página por etiqueta, con el
// tamaño real del sticker (@page), barras EAN-13 en vector y N copias.
// Web: abre el diálogo de impresión del navegador. Nativo: expo-print.
import * as Print from "expo-print";

import { pesosFormat } from "../../components/icons/functionFormat";
import { isWeb } from "../../components/token/localstorage";
import { ean13ImgTag, isValidEan13, TOTAL_MODULES } from "./ean13";

// Ancho fijo: la única impresora de stickers que se usa es de 58mm. El alto
// lo elige el usuario (hay rollos de distintos altos precortados) — el resto
// de las proporciones (letra, alto de barras) escala junto con el alto.
export const LABEL_WIDTH_MM = 58;
export const DEFAULT_LABEL_HEIGHT_MM = 30;
export const MIN_LABEL_HEIGHT_MM = 15;
export const MAX_LABEL_HEIGHT_MM = 100;
export const MAX_COPIES = 200;
// Tope de etiquetas por impresión (el HTML crece ~3 KB por etiqueta).
export const MAX_TOTAL = 1000;

// Barra más angosta: hasta 0,4 mm. Recomendado >= 0,33 mm.
const MAX_MODULE_MM = 0.4;
const SIDE_PADDING_MM = 1;

// Tamaño de letra de referencia (alto 30mm) — escala junto con el alto que
// elija el usuario. El código de barras NO tiene un alto de referencia fijo:
// ocupa SIEMPRE todo el espacio vertical que sobra después del nombre/precio,
// porque el ancho con el que termina imprimiéndose (y por lo tanto el grosor
// real de cada barra) depende directo de cuánta altura le demos — reservarle
// de entrada una fracción chica es lo que lo dejaba demasiado fino para
// escanear a alturas de etiqueta chicas.
const REF_HEIGHT_MM = 30;
const REF_FONT = { name: 8, price: 9 };
const PT_TO_MM = 0.3528;
const LINE_HEIGHT = 1.1;
const NAME_MAX_LINES = 2; // coincide con -webkit-line-clamp: 2 del CSS
const LABEL_PADDING_MM = 2.4; // 1.2mm arriba + 1.2mm abajo, ver .label
const MIN_BAR_MM = 8;

const round1 = (n) => Math.round(n * 10) / 10;

export function clampLabelHeight(mm) {
  const n = Number(mm);
  if (!Number.isFinite(n)) return DEFAULT_LABEL_HEIGHT_MM;
  return Math.min(MAX_LABEL_HEIGHT_MM, Math.max(MIN_LABEL_HEIGHT_MM, n));
}

function sizeFor(heightMm, showName, showPrice) {
  const h = clampLabelHeight(heightMm);
  const scale = h / REF_HEIGHT_MM;
  const price = round1(REF_FONT.price * scale);
  const name = showName ? round1(REF_FONT.name * scale) : null;
  const priceEspacioMm = showPrice ? price * PT_TO_MM * LINE_HEIGHT : 0;
  const nameEspacioMm = name
    ? name * PT_TO_MM * LINE_HEIGHT * NAME_MAX_LINES
    : 0;
  const bar = Math.max(
    MIN_BAR_MM,
    h - LABEL_PADDING_MM - priceEspacioMm - nameEspacioMm,
  );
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
  {
    heightMm = DEFAULT_LABEL_HEIGHT_MM,
    showPrice = true,
    showName = false,
  } = {},
) {
  const c = sizeFor(heightMm, showName, showPrice);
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
.label { width: ${c.w}mm; height: ${c.h}mm; padding: 1.2mm ${SIDE_PADDING_MM}mm;
  display: flex; flex-direction: column; align-items: center; justify-content: space-between;
  overflow: hidden; page-break-after: always; break-after: page;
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
  const {
    heightMm = DEFAULT_LABEL_HEIGHT_MM,
    showName = false,
    showPrice = true,
  } = opts;
  const c = sizeFor(heightMm, showName, showPrice);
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
