// Mismo criterio que lib/whatsapp.ts de catalog-web (repo separado, misma
// lógica duplicada a mano: no hay paquete compartido entre los dos repos).
const DEFAULT_COUNTRY = "57";

// Solo dígitos, listos para wa.me. "" si el teléfono no sirve. Un número de
// 10 dígitos o menos se toma como local y recibe el indicativo; uno más
// largo ya lo trae (57..., 0057... o +57...) y se deja tal cual.
export function waDigits(phone) {
  const digits = (phone || "").replace(/\D/g, "").replace(/^0+/, "");
  if (!digits) return "";
  return digits.length <= 10 ? DEFAULT_COUNTRY + digits : digits;
}

export function waLink(phone, text) {
  const digits = waDigits(phone);
  if (!digits) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
