import { useMemo, useState } from "react";
import { FlatList, View } from "react-native";
import { router } from "expo-router";
import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";

import { listPedidos, resolverStockPedido } from "../../api/pedidos";
import { ApiError } from "../../api/http";
import { useTheme } from "../../theme/ThemeProvider";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Icon,
  Loader,
  Screen,
  Sheet,
  Text,
  useToast,
} from "../../ui";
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
  const { colors, spacing } = useTheme();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [confirmarReembolso, setConfirmarReembolso] = useState(null); // id del pedido, o null

  const resolver = useMutation({
    mutationFn: ({ id, accion }) => resolverStockPedido(id, accion),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pedidos"] });
      setConfirmarReembolso(null);
      toast.success("Marcado como resuelto");
    },
    onError: (err) =>
      toast.error(
        err instanceof ApiError
          ? err.message
          : "No se pudo marcar como resuelto.",
      ),
  });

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
              <View style={{ flexDirection: "row", gap: 6 }}>
                {item.factura_anulada ? (
                  <Badge label="Anulada" tone="danger" />
                ) : null}
                <Badge
                  label={ESTADO_LABEL[item.estado] || item.estado}
                  tone={ESTADO_TONE[item.estado] || "neutral"}
                />
              </View>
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
            {item.factura_anulada ? (
              <Text
                variant="caption"
                color="danger"
                style={{ marginTop: spacing.xxs }}
              >
                Se reembolsó sin entregar el producto — no cuenta en Inventario.
              </Text>
            ) : null}
            <View
              style={{
                flexDirection: "row",
                gap: spacing.sm,
                marginTop: spacing.sm,
              }}
            >
              {item.factura ? (
                <Button
                  title="Ver factura"
                  variant="secondary"
                  size="sm"
                  fullWidth={false}
                  left={
                    <Icon
                      name="file-document-outline"
                      size={16}
                      color={colors.text}
                    />
                  }
                  onPress={() =>
                    router.push(
                      `/billsGenerate/billsGenerateDetailDrawer?value=${item.factura}`,
                    )
                  }
                />
              ) : null}
              {item.requiere_revision_stock ? (
                <Button
                  title="Ya conseguí la prenda"
                  variant="secondary"
                  size="sm"
                  fullWidth={false}
                  loading={
                    resolver.isPending &&
                    resolver.variables?.id === item.id &&
                    resolver.variables?.accion === "conseguida"
                  }
                  left={
                    <Icon
                      name="check-circle-outline"
                      size={16}
                      color={colors.text}
                    />
                  }
                  onPress={() =>
                    resolver.mutate({ id: item.id, accion: "conseguida" })
                  }
                />
              ) : null}
              {item.requiere_revision_stock ? (
                <Button
                  title="Reembolsé el dinero"
                  variant="secondary"
                  size="sm"
                  fullWidth={false}
                  left={
                    <Icon name="cash-refund" size={16} color={colors.text} />
                  }
                  onPress={() => setConfirmarReembolso(item.id)}
                />
              ) : null}
            </View>
          </Card>
        )}
      />

      <Sheet
        visible={confirmarReembolso != null}
        onClose={() => setConfirmarReembolso(null)}
        title="Reembolsar sin entregar el producto"
      >
        <Text muted>
          Esto anula la factura: deja de contar en Inventario y Ganancia neta, y
          ya no se va a poder devolver (no hay nada físico que devolver).
          Primero reembolsa el pago desde el panel de Mercado Pago — esto solo
          actualiza tus registros.
        </Text>
        <Button
          title="Sí, ya reembolsé"
          variant="danger"
          loading={
            resolver.isPending &&
            resolver.variables?.id === confirmarReembolso &&
            resolver.variables?.accion === "reembolsada"
          }
          onPress={() =>
            resolver.mutate({ id: confirmarReembolso, accion: "reembolsada" })
          }
        />
        <Button
          title="Cancelar"
          variant="secondary"
          onPress={() => setConfirmarReembolso(null)}
        />
      </Sheet>
    </Screen>
  );
}
