// Pedidos "contra entrega" — distintos de los pagados en línea (src/api/pedidos.js):
// acá el seguimiento es manual (hablando -> empaquetando -> despachado ->
// entregado) y la factura real solo se genera en el último paso.
import { api } from "./http";

export async function listPedidosContraEntrega(pageUrl) {
  const { data } = await api.get(pageUrl);
  return data;
}

export const urlPendientes = "pagos/contra-entrega/?fase=pendientes";
export const urlDespachados = "pagos/contra-entrega/?fase=despachados";

export async function obtenerPedidoContraEntrega(id) {
  const { data } = await api.get(`pagos/${id}/contra-entrega/`);
  return data;
}

// `detalles`: TODAS las líneas vigentes del pedido, con su cantidad final
// (0 quita esa línea) — nunca un diff parcial, el backend reemplaza el
// estado completo de lo que se le manda.
export async function editarDetallesPedidoContraEntrega(id, detalles) {
  const { data } = await api.patch(`pagos/${id}/contra-entrega/`, { detalles });
  return data;
}

export async function marcarHablando(id) {
  const { data } = await api.post(`pagos/${id}/contra-entrega/hablando/`);
  return data;
}

export async function marcarEmpaquetando(id) {
  const { data } = await api.post(`pagos/${id}/contra-entrega/empaquetar/`);
  return data;
}

export async function marcarDespachado(id, transportadora, numero_guia) {
  const { data } = await api.post(`pagos/${id}/contra-entrega/despachar/`, {
    transportadora,
    numero_guia,
  });
  return data;
}

export async function marcarEntregado(id) {
  const { data } = await api.post(`pagos/${id}/contra-entrega/entregar/`);
  return data;
}

export async function eliminarPedidoContraEntrega(id) {
  const { data } = await api.delete(`pagos/${id}/contra-entrega/`);
  return data;
}
