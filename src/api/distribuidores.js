// Distribuidores: tabla simple de proveedores (vendedor, empresa, celular,
// dirección, ciudad) — solo respaldo propio, sin relación con facturación.
// Mismo patrón que src/api/products.js para "Tipo de producto".
import { api } from "./http";

const qs = (obj) => {
  const p = new URLSearchParams();
  Object.entries(obj).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") p.append(k, v);
  });
  const s = p.toString();
  return s ? `?${s}` : "";
};

// GET /distribuidores/  (paginado). `pageUrl` es el `next` absoluto o
// "distribuidores/".
export async function listDistribuidores(pageUrl = "distribuidores/") {
  const { data } = await api.get(pageUrl);
  return data;
}

// GET /distribuidores/?q=&page=  (paginado, con búsqueda).
export async function filterDistribuidores({ q = "", page = 1 } = {}) {
  const { data } = await api.get(`distribuidores/${qs({ q, page })}`);
  return data;
}

// POST /distribuidores/create/
export async function createDistribuidor(payload) {
  const { data } = await api.post("distribuidores/create/", payload);
  return data;
}

// DELETE /distribuidores/<id>/
export async function deleteDistribuidor(id) {
  await api.delete(`distribuidores/${id}/`);
}
