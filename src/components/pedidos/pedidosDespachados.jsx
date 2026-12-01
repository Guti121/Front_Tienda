import { useMemo, useState } from "react";
import { FlatList, Linking, View } from "react-native";
import { router } from "expo-router";
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { pedidoContraEntregaUrl } from "../../api/config";
import { ApiError } from "../../api/http";
import {
  listPedidosContraEntrega,
  marcarEntregado,
  obtenerPedidoContraEntrega,
  urlDespachados,
} from "../../api/pedidosContraEntrega";
import { retrieveCompany } from "../../api/store";
import { shippingCarrierLabel } from "../../constants/shipping";
import { useTheme } from "../../theme/ThemeProvider";
import {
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
import { waLink } from "../../utils/whatsapp";
import { pesosFormat } from "../icons/functionFormat";

const fecha = (iso) => (iso ? new Date(iso).toLocaleDateString("es-CO") : "");

// Pedidos "contra entrega" ya despachados, esperando confirmar la entrega
// (ahí se genera la factura real) — pestaña separada de los pendientes para
// no mezclar lo que ya salió de la tienda con lo que aún hay que empacar.
export default function PedidosDespachados() {
  const { colors, spacing } = useTheme();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [entregando, setEntregando] = useState(null); // item o null
  const [viendo, setViendo] = useState(null); // id o null

  const { data: company } = useQuery({
    queryKey: ["company"],
    queryFn: retrieveCompany,
  });

  const detalleQuery = useQuery({
    queryKey: ["pedidoContraEntrega", viendo],
    queryFn: () => obtenerPedidoContraEntrega(viendo),
    enabled: !!viendo,
  });

  const entregar = useMutation({
    mutationFn: marcarEntregado,
    onSuccess: (pedido) => {
      queryClient.invalidateQueries({ queryKey: ["pedidosContraEntrega"] });
      setEntregando(null);
      toast.success("Pedido entregado — factura generada");
      if (pedido?.factura) {
        router.push(
          `/billsGenerate/billsGenerateDetailDrawer?value=${pedido.factura}`,
        );
      }
    },
    onError: (err) =>
      toast.error(
        err instanceof ApiError
          ? err.message
          : "No se pudo marcar como entregado.",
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
    queryKey: ["pedidosContraEntrega", "despachados"],
    queryFn: ({ pageParam }) => listPedidosContraEntrega(pageParam),
    initialPageParam: urlDespachados,
    getNextPageParam: (last) => last?.next ?? undefined,
  });

  const items = useMemo(
    () => (data?.pages ?? []).flatMap((p) => p?.results ?? []),
    [data],
  );

  const hablarConCliente = (item) => {
    const link = pedidoContraEntregaUrl(company?.name, item.referencia_pago);
    const direccion = [item.cliente_direccion, item.cliente_ciudad]
      .filter(Boolean)
      .join(", ");
    const texto =
      `¡Hola ${item.cliente_nombre}! Soy de ${company?.company ?? "la tienda"}, ` +
      `te escribo por tu pedido 🙂\nMira el detalle acá: ${link}\n` +
      `¿Todo bien con el envío${direccion ? ` a ${direccion}` : ""}?`;
    const url = waLink(item.cliente_telefono, texto);
    if (url) Linking.openURL(url);
    else toast.error("Este pedido no tiene un teléfono válido.");
  };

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
                icon={isError ? "alert-circle-outline" : "truck-check-outline"}
                title={
                  isError ? "No se pudo cargar" : "Sin pedidos despachados"
                }
                message={
                  isError
                    ? "Revisa tu conexión e inténtalo de nuevo."
                    : "Todavía no hay ningún pedido contra entrega en camino."
                }
              />
            </View>
          )
        }
        renderItem={({ item }) => (
          <Card level={0}>
            <Text weight="medium">{item.cliente_nombre}</Text>
            <Text variant="small" muted>
              {fecha(item.creado_en)} · {item.cliente_telefono}
            </Text>
            <Text variant="small" muted>
              {shippingCarrierLabel(item.transportadora)} · Guía{" "}
              {item.numero_guia}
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
            <View
              style={{
                flexDirection: "row",
                gap: spacing.sm,
                marginTop: spacing.sm,
                flexWrap: "wrap",
              }}
            >
              <Button
                title="Ver pedido"
                variant="secondary"
                size="sm"
                fullWidth={false}
                left={
                  <Icon
                    name="format-list-bulleted"
                    size={16}
                    color={colors.text}
                  />
                }
                onPress={() => setViendo(item.id)}
              />
              <Button
                title="Hablar con cliente"
                variant="secondary"
                size="sm"
                fullWidth={false}
                left={<Icon name="whatsapp" size={16} color={colors.text} />}
                onPress={() => hablarConCliente(item)}
              />
              <Button
                title="Marcar como entregado"
                variant="secondary"
                size="sm"
                fullWidth={false}
                left={
                  <Icon
                    name="check-circle-outline"
                    size={16}
                    color={colors.text}
                  />
                }
                onPress={() => setEntregando(item)}
              />
            </View>
          </Card>
        )}
      />

      <Sheet
        visible={!!entregando}
        onClose={() => setEntregando(null)}
        title="Marcar como entregado"
      >
        <Text muted>
          Esto genera la factura real de esta venta (el cliente ya pagó en la
          puerta de su casa) y la mueve a "Ver facturas". No se puede deshacer
          desde acá.
        </Text>
        <Button
          title="Sí, ya se entregó"
          variant="danger"
          loading={entregar.isPending}
          onPress={() => entregar.mutate(entregando.id)}
        />
        <Button
          title="Cancelar"
          variant="secondary"
          onPress={() => setEntregando(null)}
        />
      </Sheet>

      <Sheet
        visible={!!viendo}
        onClose={() => setViendo(null)}
        title="Detalle del pedido"
      >
        {detalleQuery.isLoading ? (
          <Loader fill={false} />
        ) : (
          (detalleQuery.data?.detalles ?? []).map((linea) => (
            <View
              key={linea.id}
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                paddingVertical: spacing.xs,
              }}
            >
              <View style={{ flex: 1 }}>
                <Text weight="medium">
                  {linea.nombre_producto}
                  {linea.talla_nombre ? ` · Talla ${linea.talla_nombre}` : ""}
                </Text>
                {linea.numero_producto ? (
                  <Text variant="small" muted>
                    Ref. #{linea.numero_producto}
                  </Text>
                ) : null}
              </View>
              <Text weight="bold">x{linea.cantidad}</Text>
            </View>
          ))
        )}
      </Sheet>
    </Screen>
  );
}
