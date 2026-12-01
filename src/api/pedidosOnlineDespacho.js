// Seguimiento de despacho para pedidos ONLINE (Mercado Pago) — a diferencia
// de contra entrega/WhatsApp, acá la factura YA existe desde que el pedido
// entra a este seguimiento (se creó en el webhook de pago) y el stock YA se
// descontó entonces — por eso no hay "marcarHablando" (no existe ese paso
// para este origen, ver PedidoOnlineEmpaquetarView en el backend).
import { api } from "./http";

export async function listPedidosOnlineDespacho(pageUrl) {
  const { data } = await api.get(pageUrl);
  return data;
}

export const urlPendientes = "pagos/online/?fase=pendientes";
export const urlDespachados = "pagos/online/?fase=despachados";

// Misma vista que contra entrega/WhatsApp por dentro — edición siempre se
// rechaza acá (el pedido ya está facturado desde "pendiente"), pero GET
// sirve igual para ver el detalle.
export async function obtenerPedidoOnlineDespacho(id) {
  const { data } = await api.get(`pagos/${id}/online/`);
  return data;
}

export async function marcarEmpaquetando(id) {
  const { data } = await api.post(`pagos/${id}/online/empaquetar/`);
  return data;
}

export async function marcarDespachado(id, transportadora, numero_guia) {
  const { data } = await api.post(`pagos/${id}/online/despachar/`, {
    transportadora,
    numero_guia,
  });
  return data;
}

export async function marcarEntregado(id) {
  const { data } = await api.post(`pagos/${id}/online/entregar/`);
  return data;
}
