// Tablero unificado: los 3 orígenes (contra entrega, WhatsApp, online)
// juntos en una sola lista — solo lectura, el detalle/acciones de cada
// fila se resuelven con la API del origen que corresponda (ver
// src/components/pedidos/pedidosTablero.jsx).
import { api } from "./http";

export async function listPedidosTablero(pageUrl) {
  const { data } = await api.get(pageUrl);
  return data;
}

export const urlPendientes = "pagos/tablero/?fase=pendientes";
export const urlDespachados = "pagos/tablero/?fase=despachados";
