// API de facturación sobre el cliente único (src/api/http.js). Sin `token` por
// parámetro (lo pone el interceptor).
import { api, postForm } from "./http";

// POST /facturas/create/  → { mensaje, factura_id, Factura }
// `detalles`: [{ producto: <id>, cantidad: <n>, descuento_porcentaje?: <n> }]
// `descuentoPorcentaje`: % general opcional sobre el total de la venta.
// `metodoPago`: clave cerrada (ver src/constants/payments.js); si se omite,
// el backend usa "efectivo" por defecto.
export async function createInvoice(detalles, descuentoPorcentaje, metodoPago) {
  const body = { detalles };
  if (descuentoPorcentaje) body.descuento_porcentaje = descuentoPorcentaje;
  if (metodoPago) body.metodo_pago = metodoPago;
  const { data } = await api.post("facturas/create/", body);
  return data;
}

// POST /facturas/codigo_de_barras_text/  (código ya decodificado: escáner nativo
// de expo-camera o @zxing/browser en web)
export async function lookupBarcodeText(codigoBarras) {
  const { data } = await api.post("facturas/codigo_de_barras_text/", {
    codigoBarras,
  });
  return data;
}

// POST /facturas/codigo_de_barras/  (fallback web: foto del producto, multipart;
// decodifica el backend con pyzbar)
export async function lookupBarcodeImage(formData) {
  const { data } = await postForm("facturas/codigo_de_barras/", formData);
  return data;
}

const qs = (obj) => {
  const p = new URLSearchParams();
  Object.entries(obj).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") p.append(k, v);
  });
  const s = p.toString();
  return s ? `?${s}` : "";
};

// GET /facturas/?date=YYYY-MM-DD  (o ?month=&year=; sin filtro = mes actual)
// `metodoPago`: clave cerrada opcional (ver src/constants/payments.js) para
// filtrar por tipo de venta.
// → { numero_de_facturas, total_cantidad_de_procuctos, total_facturas, facturas }
export async function listInvoices({ date, month, year, metodoPago } = {}) {
  const { data } = await api.get(
    `facturas/${qs({ date, month, year, metodo_pago: metodoPago })}`,
  );
  return data;
}

// GET /facturas/<id>/  → una factura con sus detalles
export async function retrieveInvoice(id) {
  const { data } = await api.get(`facturas/${id}/`);
  return data;
}

// DELETE /facturas/destroy/<id>/  (repone stock en el backend, atómico)
export async function deleteInvoice(id) {
  await api.delete(`facturas/destroy/${id}/`);
}

// POST /facturas/devolucion/create/  → devuelve una o más líneas de una
// factura (sin borrarla) y repone el stock de esa línea puntual.
// `detalles`: [{ factura_detalle: <id>, cantidad: <n> }]
export async function crearDevolucion(
  facturaId,
  detalles,
  { motivo, reembolsarEfectivo } = {},
) {
  const body = { factura: facturaId, detalles };
  if (motivo) body.motivo = motivo;
  if (reembolsarEfectivo) body.reembolsar_efectivo = true;
  const { data } = await api.post("facturas/devolucion/create/", body);
  return data;
}
