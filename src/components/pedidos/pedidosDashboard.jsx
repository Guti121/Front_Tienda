import { View } from "react-native";
import { router } from "expo-router";

import { useTheme } from "../../theme/ThemeProvider";
import { Card, Divider, ListItem, Screen, Text } from "../../ui";
import PedidosTableroResumen from "./pedidosTableroResumen";

// Un solo punto de entrada ("Pedidos" en el menú) para los tres orígenes,
// cada uno con su propia lógica de pago/seguimiento — antes vivían como 5
// entradas sueltas en "Más", ahora agrupadas acá por claridad.
const SECCIONES = [
  {
    titulo: "Pedidos online",
    subtitulo: "Pagados por pasarela (Mercado Pago)",
    items: [
      {
        route: "pedidosOnlineDrawer",
        icon: "credit-card-outline",
        title: "Pedidos",
        subtitle: "Pendientes, con problema de stock, etc.",
      },
      {
        route: "pedidosOnlineDespachoDrawer",
        icon: "package-variant-closed",
        title: "Despacho pendiente",
        subtitle: "Ya pagados, por empacar/despachar",
      },
      {
        route: "despachadosOnlineDrawer",
        icon: "truck-check-outline",
        title: "Despachados",
        subtitle: "Esperando confirmar la entrega",
      },
    ],
  },
  {
    titulo: "Contra entrega",
    subtitulo: "El cliente paga al recibir el pedido",
    items: [
      {
        route: "pedidosContraEntregaDrawer",
        icon: "truck-fast-outline",
        title: "Pendientes",
        subtitle: "Hablando, empaquetando",
      },
      {
        route: "despachadosDrawer",
        icon: "truck-check-outline",
        title: "Despachados",
        subtitle: "Esperando confirmar la entrega",
      },
    ],
  },
  {
    titulo: "Pedidos por WhatsApp",
    subtitulo: "Pago coordinado por chat antes de empacar",
    items: [
      {
        route: "pedidosWhatsappDrawer",
        icon: "whatsapp",
        title: "Pendientes",
        subtitle: "Hablando, empaquetando (ya pagado)",
      },
      {
        route: "despachadosWhatsappDrawer",
        icon: "truck-check-outline",
        title: "Despachados",
        subtitle: "Esperando confirmar la entrega",
      },
    ],
  },
];

export default function PedidosDashboard() {
  const { spacing } = useTheme();

  return (
    <Screen scroll contentStyle={{ gap: spacing.lg }}>
      <PedidosTableroResumen />
      {SECCIONES.map((seccion) => (
        <View key={seccion.titulo} style={{ gap: spacing.xs }}>
          <Text variant="subtitle" weight="bold">
            {seccion.titulo}
          </Text>
          <Text variant="small" muted>
            {seccion.subtitulo}
          </Text>
          <Card level={0} padded={false}>
            {seccion.items.map((it, i) => (
              <View key={it.route}>
                {i > 0 ? <Divider /> : null}
                <ListItem
                  icon={it.icon}
                  title={it.title}
                  subtitle={it.subtitle}
                  onPress={() => router.push(`/pedidos/${it.route}`)}
                />
              </View>
            ))}
          </Card>
        </View>
      ))}
    </Screen>
  );
}
