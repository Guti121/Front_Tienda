// Pago en línea (ePayco) de la propia tienda: PATCH/GET store/pagoOnline/
// (creator-only). La llave privada nunca vuelve en el GET, solo un estado
// enmascarado (`epayco_private_key_estado`).
import { api } from "./http";

export async function retrievePagoOnlineConfig() {
  const { data } = await api.get("store/pagoOnline/");
  return data;
}

export async function updatePagoOnlineConfig(fields) {
  const { data } = await api.patch("store/pagoOnline/", fields);
  return data;
}
