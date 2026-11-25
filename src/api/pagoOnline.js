// Pago en línea (Mercado Pago) de la propia tienda: PATCH/GET
// store/pagoOnline/ (creator-only). El access token nunca vuelve en el GET,
// solo un estado (`mercadopago_access_token_estado`) y, si está conectada
// por OAuth, los campos de estado de la conexión.
import { api } from "./http";

export async function retrievePagoOnlineConfig() {
  const { data } = await api.get("store/pagoOnline/");
  return data;
}

export async function updatePagoOnlineConfig(fields) {
  const { data } = await api.patch("store/pagoOnline/", fields);
  return data;
}

// GET /pagos/mercadopago/oauth/iniciar/ → { url } para abrir con
// expo-web-browser. El callback del backend vuelve a la app por deep link
// (mystockapp://pago-online?conectado=1|0), no por un body de API.
export async function iniciarConexionMercadoPago() {
  const { data } = await api.get("pagos/mercadopago/oauth/iniciar/");
  return data;
}

export async function desconectarMercadoPago() {
  const { data } = await api.post("pagos/mercadopago/desconectar/");
  return data;
}
