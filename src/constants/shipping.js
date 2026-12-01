// Debe coincidir exactamente con PedidoModel.TRANSPORTADORA_CHOICES en el
// backend (apps/pagos/models.py).
export const SHIPPING_CARRIER_OPTIONS = [
  { value: "interrapidisimo", label: "Interrápidísimo" },
  { value: "servientrega", label: "Servientrega" },
  { value: "envia", label: "Envía" },
  { value: "domicilio", label: "Domicilio" },
  { value: "intermunicipal", label: "Intermunicipal" },
];

export const shippingCarrierLabel = (value) =>
  SHIPPING_CARRIER_OPTIONS.find((o) => o.value === value)?.label ?? value ?? "";
