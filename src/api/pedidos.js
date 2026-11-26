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

// Resuelve a mano un pedido con "Pagó pero ya no había stock suficiente".
// accion: "conseguida" (sí se entrega, descuenta stock real — falla si no
// alcanza) o "reembolsada" (no se entrega nada, la factura queda anulada).
export async function resolverStockPedido(id, accion) {
  const { data } = await api.post(`pagos/${id}/resolver-stock/`, { accion });
  return data;
}
