// Pedidos "por WhatsApp" — mismo seguimiento de 5 pasos que
// pedidosContraEntrega.js (hablando -> empaquetando -> despachado ->
// entregado), pero la factura real se genera en "Empaquetando", no en
// "Entregado": acá el pago ya se coordinó por chat antes de armar el
// paquete (ver PedidoWhatsappEmpaquetarView en el backend).
import { api } from "./http";

export async function listPedidosWhatsapp(pageUrl) {
  const { data } = await api.get(pageUrl);
  return data;
}

export const urlPendientes = "pagos/whatsapp/?fase=pendientes";
export const urlDespachados = "pagos/whatsapp/?fase=despachados";

// Detalle/edición/eliminación usan la MISMA vista que contra entrega por
// dentro (no depende del origen) — solo la URL cambia para que quede clara
// desde qué pantalla se llama.
export async function obtenerPedidoWhatsapp(id) {
  const { data } = await api.get(`pagos/${id}/whatsapp/`);
  return data;
}

// `detalles`: TODAS las líneas vigentes del pedido, con su cantidad final
// (0 quita esa línea) — nunca un diff parcial.
export async function editarDetallesPedidoWhatsapp(id, detalles) {
  const { data } = await api.patch(`pagos/${id}/whatsapp/`, { detalles });
  return data;
}

export async function marcarHablando(id) {
  const { data } = await api.post(`pagos/${id}/whatsapp/hablando/`);
  return data;
}

export async function marcarEmpaquetando(id) {
  const { data } = await api.post(`pagos/${id}/whatsapp/empaquetar/`);
  return data;
}

export async function marcarDespachado(id, transportadora, numero_guia) {
  const { data } = await api.post(`pagos/${id}/whatsapp/despachar/`, {
    transportadora,
    numero_guia,
  });
  return data;
}

export async function marcarEntregado(id) {
  const { data } = await api.post(`pagos/${id}/whatsapp/entregar/`);
  return data;
}

export async function eliminarPedidoWhatsapp(id) {
  const { data } = await api.delete(`pagos/${id}/whatsapp/`);
  return data;
}
