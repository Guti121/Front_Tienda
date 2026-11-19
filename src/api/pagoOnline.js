// Pago en línea (Mercado Pago) de la propia tienda: PATCH/GET
// store/pagoOnline/ (creator-only). El access token nunca vuelve en el GET,
// solo un estado (`mercadopago_access_token_estado`).
import { api } from "./http";

export async function retrievePagoOnlineConfig() {
  const { data } = await api.get("store/pagoOnline/");
  return data;
}

export async function updatePagoOnlineConfig(fields) {
  const { data } = await api.patch("store/pagoOnline/", fields);
  return data;
}
