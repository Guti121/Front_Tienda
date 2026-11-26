// Métodos de pago al facturar. Las claves ("value") deben coincidir
// exactamente con Factura.METODO_PAGO_CHOICES en el backend
// (apps/shoppingcart/models.py).
export const PAYMENT_METHOD_OPTIONS = [
  { value: "efectivo", label: "Efectivo" },
  { value: "datafono", label: "Datáfono" },
  { value: "transferencia", label: "Transferencia" },
  { value: "sistecredito", label: "Sistecredito" },
  { value: "adi", label: "Adi" },
];

export const DEFAULT_PAYMENT_METHOD = "efectivo";

// Lo genera el sistema al confirmarse un pago en línea (pedido vía Mercado
// Pago) — nunca se elige a mano al facturar presencial, por eso no está en
// PAYMENT_METHOD_OPTIONS (el picker de "Facturar" usa esa lista tal cual).
export const ONLINE_PAYMENT_METHOD = {
  value: "mercadopago",
  label: "Pago en línea",
};

export const ALL_PAYMENT_METHODS = [
  ...PAYMENT_METHOD_OPTIONS,
  ONLINE_PAYMENT_METHOD,
];

export const paymentMethodLabel = (value) =>
  ALL_PAYMENT_METHODS.find((o) => o.value === value)?.label ?? value ?? "";
