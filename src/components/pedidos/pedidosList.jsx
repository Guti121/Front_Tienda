import { useMemo } from "react";
import { FlatList, View } from "react-native";
import { useInfiniteQuery } from "@tanstack/react-query";

import { listPedidos } from "../../api/pedidos";
import { useTheme } from "../../theme/ThemeProvider";
import { Badge, Card, EmptyState, Loader, Screen, Text } from "../../ui";
import { pesosFormat } from "../icons/functionFormat";

const ESTADO_TONE = {
  pendiente: "warning",
  pagado: "success",
  fallido: "danger",
  cancelado: "neutral",
};
const ESTADO_LABEL = {
  pendiente: "Pendiente",
  pagado: "Pagado",
  fallido: "Fallido",
  cancelado: "Cancelado",
};

const fecha = (iso) => (iso ? new Date(iso).toLocaleDateString("es-CO") : "");
const hora = (iso) =>
  iso
    ? new Date(iso).toLocaleTimeString("es-CO", {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";

// Pedidos pagados en línea por clientes del catálogo (distinto de Facturar,
// que es venta presencial).
export default function PedidosList() {
  const { spacing } = useTheme();

  const {
    data,
    isLoading,
    isError,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: ["pedidos"],
    queryFn: ({ pageParam }) => listPedidos(pageParam),
    initialPageParam: "pagos/",
    getNextPageParam: (last) => last?.next ?? undefined,
  });

  const items = useMemo(
    () => (data?.pages ?? []).flatMap((p) => p?.results ?? []),
    [data],
  );

  return (
    <Screen padded={false}>
      <FlatList
        data={items}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.sm }}
        onEndReached={() => hasNextPage && fetchNextPage()}
        onEndReachedThreshold={0.4}
        ListFooterComponent={
          isFetchingNextPage ? <Loader fill={false} /> : null
        }
        ListEmptyComponent={
          isLoading ? (
            <Loader />
          ) : (
            <View style={{ paddingVertical: spacing.xxl }}>
              <EmptyState
                icon={
                  isError ? "alert-circle-outline" : "truck-delivery-outline"
                }
                title={isError ? "No se pudo cargar" : "Sin pedidos"}
                message={
                  isError
                    ? "Revisa tu conexión e inténtalo de nuevo."
                    : "Todavía no llegó ningún pedido pagado en línea."
                }
              />
            </View>
          )
        }
        renderItem={({ item }) => (
          <Card level={0}>
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <Text weight="medium">{item.cliente_nombre}</Text>
              <Badge
                label={ESTADO_LABEL[item.estado] || item.estado}
                tone={ESTADO_TONE[item.estado] || "neutral"}
              />
            </View>
            <Text variant="small" muted>
              {fecha(item.creado_en)} {hora(item.creado_en)} ·{" "}
              {item.cliente_telefono}
            </Text>
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                marginTop: spacing.xs,
              }}
            >
              <Text variant="small" muted>
                Total
              </Text>
              <Text weight="bold">{pesosFormat(item.total)}</Text>
            </View>
            {item.requiere_revision_stock ? (
              <Text
                variant="caption"
                color="danger"
                style={{ marginTop: spacing.xxs }}
              >
                Pagó pero ya no había stock suficiente — revisar a mano.
              </Text>
            ) : null}
          </Card>
        )}
      />
    </Screen>
  );
}
