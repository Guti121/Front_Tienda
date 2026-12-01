import { useCallback, useState } from "react";
import { Pressable, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import {
  listPedidosTablero,
  urlDespachados,
  urlPendientes,
} from "../../api/pedidosTablero";
import { useTheme } from "../../theme/ThemeProvider";
import { Badge, Card, Divider, Icon, Loader, Text } from "../../ui";
import { pesosFormat } from "../icons/functionFormat";

const ORIGEN_LABEL = {
  contra_entrega: "Contra entrega",
  whatsapp: "WhatsApp",
  online: "Online",
};
const ORIGEN_ICON = {
  contra_entrega: "truck-fast-outline",
  whatsapp: "whatsapp",
  online: "credit-card-outline",
};
// Tono propio por origen, distinto del de "estado" — para que las dos
// filas de badges (origen + estado) se puedan distinguir de un vistazo
// sin tener que leer el texto.
const ORIGEN_TONE = {
  contra_entrega: "neutral",
  whatsapp: "success",
  online: "brand",
};
const ESTADO_LABEL = {
  pendiente: "Pendiente",
  hablando: "Hablando",
  empaquetando: "Empaquetando",
  despachado: "Despachado",
};
const ESTADO_TONE = {
  pendiente: "warning",
  hablando: "warning",
  empaquetando: "info",
  despachado: "success",
};

// A qué pantalla ya existente navegar según el origen y si ya se
// despachó — el tablero es solo lectura, las acciones viven en las
// pantallas de cada origen.
function rutaDelItem(item) {
  const despachado = item.estado_entrega === "despachado";
  if (item.origen === "contra_entrega")
    return despachado ? "despachadosDrawer" : "pedidosContraEntregaDrawer";
  if (item.origen === "whatsapp")
    return despachado ? "despachadosWhatsappDrawer" : "pedidosWhatsappDrawer";
  return despachado ? "despachadosOnlineDrawer" : "pedidosOnlineDespachoDrawer";
}

const fecha = (iso) => (iso ? new Date(iso).toLocaleDateString("es-CO") : "");

const TABS = [
  { key: "pendientes", label: "Pendientes", url: urlPendientes },
  { key: "despachados", label: "Despachados", url: urlDespachados },
];

// Tabla principal del dashboard de pedidos: junta los 3 orígenes en una
// sola vista. "En tiempo real" = polling cada 10s (apagado si la pantalla
// no está enfocada) — sin WebSockets ni infraestructura nueva, mismo
// patrón de React Query que ya usa el resto de la app.
export default function PedidosTableroResumen() {
  const { colors, spacing, radii } = useTheme();
  const [tab, setTab] = useState("pendientes");
  const [enfocada, setEnfocada] = useState(true);

  useFocusEffect(
    useCallback(() => {
      setEnfocada(true);
      return () => setEnfocada(false);
    }, []),
  );

  const activa = TABS.find((t) => t.key === tab);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["pedidosTablero", tab],
    queryFn: () => listPedidosTablero(activa.url),
    refetchInterval: enfocada ? 10000 : false,
  });

  const items = data?.results ?? [];

  return (
    <View style={{ gap: spacing.xs }}>
      <Text variant="subtitle" weight="bold">
        Todos los pedidos
      </Text>
      <Text variant="small" muted>
        Contra entrega, WhatsApp y online juntos — se actualiza solo.
      </Text>

      <View style={{ flexDirection: "row", gap: spacing.sm }}>
        {TABS.map((t) => (
          <Pressable key={t.key} onPress={() => setTab(t.key)}>
            <Badge label={t.label} tone={t.key === tab ? "brand" : "neutral"} />
          </Pressable>
        ))}
      </View>

      <Card level={0} padded={false}>
        {isLoading ? (
          <Loader fill={false} />
        ) : isError ? (
          <Text muted center style={{ padding: spacing.lg }}>
            No se pudo cargar el tablero.
          </Text>
        ) : items.length === 0 ? (
          <Text muted center style={{ padding: spacing.lg }}>
            Sin pedidos {activa.label.toLowerCase()} por ahora.
          </Text>
        ) : (
          items.map((item, i) => (
            <View key={`${item.origen}-${item.id}`}>
              {i > 0 ? <Divider /> : null}
              <Pressable
                onPress={() => router.push(`/pedidos/${rutaDelItem(item)}`)}
                style={({ pressed }) => ({
                  flexDirection: "row",
                  alignItems: "center",
                  gap: spacing.md,
                  paddingVertical: spacing.md,
                  paddingHorizontal: spacing.md,
                  borderRadius: radii.md,
                  backgroundColor: pressed ? colors.surfaceAlt : "transparent",
                })}
              >
                <Icon
                  name={ORIGEN_ICON[item.origen]}
                  size={22}
                  color={colors.textMuted}
                />
                <View style={{ flex: 1, gap: spacing.xxs }}>
                  <Text weight="medium">{item.cliente_nombre}</Text>
                  <View
                    style={{
                      flexDirection: "row",
                      gap: spacing.xs,
                      flexWrap: "wrap",
                    }}
                  >
                    <Badge
                      label={ORIGEN_LABEL[item.origen]}
                      tone={ORIGEN_TONE[item.origen] || "neutral"}
                    />
                    <Badge
                      label={
                        ESTADO_LABEL[item.estado_entrega] || item.estado_entrega
                      }
                      tone={ESTADO_TONE[item.estado_entrega] || "neutral"}
                    />
                  </View>
                  <Text variant="caption" muted>
                    {fecha(item.creado_en)} · {pesosFormat(item.total)}
                  </Text>
                </View>
                <Icon name="chevron-right" size={20} color={colors.textFaint} />
              </Pressable>
            </View>
          ))
        )}
      </Card>
    </View>
  );
}
