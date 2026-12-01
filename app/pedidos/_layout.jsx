import { Stack } from "expo-router";

// Pila propia para "Pedidos" (antes vivían como pestañas sueltas dentro de
// app/drawer/_layout.jsx — con eso, el botón atrás no volvía al dashboard
// sino al home, porque las tabs no arman un historial real entre sí). Con
// un Stack dedicado, atrás desde cualquier sección vuelve al dashboard, y
// atrás desde el dashboard vuelve a donde lo hayan abierto (home o "Más").
export default function PedidosLayout() {
  return (
    <Stack screenOptions={{ headerShown: true }}>
      <Stack.Screen name="index" options={{ title: "Pedidos" }} />
      <Stack.Screen
        name="pedidosOnlineDrawer"
        options={{ title: "Pedidos online" }}
      />
      <Stack.Screen
        name="pedidosOnlineDespachoDrawer"
        options={{ title: "Despacho pedidos online" }}
      />
      <Stack.Screen
        name="despachadosOnlineDrawer"
        options={{ title: "Despachados online" }}
      />
      <Stack.Screen
        name="pedidosContraEntregaDrawer"
        options={{ title: "Contra entrega" }}
      />
      <Stack.Screen
        name="despachadosDrawer"
        options={{ title: "Despachados" }}
      />
      <Stack.Screen
        name="pedidosWhatsappDrawer"
        options={{ title: "Pedidos WhatsApp" }}
      />
      <Stack.Screen
        name="despachadosWhatsappDrawer"
        options={{ title: "Despachados WhatsApp" }}
      />
    </Stack>
  );
}
