import { useMemo } from "react";
import { FlatList, View } from "react-native";
import { useInfiniteQuery } from "@tanstack/react-query";

import { listCajaHistorial } from "../../api/caja";
import { useTheme } from "../../theme/ThemeProvider";
import { Card, Divider, EmptyState, Loader, Screen, Text } from "../../ui";
import { pesosFormat } from "../icons/functionFormat";

const fecha = (iso) => (iso ? new Date(iso).toLocaleDateString("es-CO") : "");
const hora = (iso) =>
  iso
    ? new Date(iso).toLocaleTimeString("es-CO", {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";

// Historial de cajas cerradas (solo admin/creator, igual que el backend).
export default function CajaHistorial() {
  const { spacing } = useTheme();

  const {
    data,
    isLoading,
    isError,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: ["caja", "historial"],
    queryFn: ({ pageParam }) => listCajaHistorial(pageParam),
    initialPageParam: "facturas/caja/historial/",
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
                icon={isError ? "alert-circle-outline" : "archive-outline"}
                title={isError ? "No se pudo cargar" : "Sin historial"}
                message={
                  isError
                    ? "Revisa tu conexión e inténtalo de nuevo."
                    : "Todavía no cerraste ninguna caja."
                }
              />
            </View>
          )
        }
        renderItem={({ item }) => {
          const dif = Number(item.diferencia || 0);
          return (
            <Card level={0}>
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <Text weight="medium">{fecha(item.abierta_en)}</Text>
                <Text
                  weight="bold"
                  color={dif === 0 ? "success" : dif > 0 ? "primary" : "danger"}
                >
                  {dif > 0 ? "+" : ""}
                  {pesosFormat(dif)}
                </Text>
              </View>
              <Text variant="small" muted>
                {hora(item.abierta_en)} – {hora(item.cerrada_en)} ·{" "}
                {item.abierta_por}
                {item.cerrada_por_nombre &&
                item.cerrada_por_nombre !== item.abierta_por
                  ? ` (cerró ${item.cerrada_por_nombre})`
                  : ""}
              </Text>
              <Divider spacing={spacing.xs} />
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                }}
              >
                <Text variant="small" muted>
                  Esperado
                </Text>
                <Text variant="small">
                  {pesosFormat(item.monto_cierre_esperado)}
                </Text>
              </View>
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                }}
              >
                <Text variant="small" muted>
                  Contado
                </Text>
                <Text variant="small">
                  {pesosFormat(item.monto_cierre_declarado)}
                </Text>
              </View>
              {item.nota_cierre ? (
                <Text
                  variant="caption"
                  muted
                  style={{ marginTop: spacing.xxs }}
                >
                  "{item.nota_cierre}"
                </Text>
              ) : null}
            </Card>
          );
        }}
      />
    </Screen>
  );
}
