// Pedidos pagados en línea por clientes del catálogo (distinto de Factura,
// que es venta presencial). worker/admin/creator pueden listarlos.
import { api } from "./http";

export async function listPedidos(pageUrl = "pagos/") {
  const { data } = await api.get(pageUrl);
  return data;
}

export async function getPedido(id) {
  const { data } = await api.get(`pagos/${id}/`);
  return data;
}
