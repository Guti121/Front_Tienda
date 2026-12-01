import { useMemo, useState } from "react";
import { FlatList, Linking, Pressable, View } from "react-native";
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { ApiError } from "../../api/http";
import {
  listPedidosOnlineDespacho,
  marcarDespachado,
  marcarEmpaquetando,
  obtenerPedidoOnlineDespacho,
  urlPendientes,
} from "../../api/pedidosOnlineDespacho";
import { retrieveCompany } from "../../api/store";
import { SHIPPING_CARRIER_OPTIONS } from "../../constants/shipping";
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
  TextField,
  useToast,
} from "../../ui";
import { waLink } from "../../utils/whatsapp";
import { pesosFormat } from "../icons/functionFormat";

const ESTADO_LABEL = {
  // "pendiente" acá ya significa pagado — no hay paso de "Hablando" para
  // este origen (el pago se confirmó solo, no hay nada que coordinar).
  pendiente: "Pagado · Por empacar",
  empaquetando: "Empaquetando",
};
const ESTADO_TONE = {
  pendiente: "success",
  empaquetando: "brand",
};

const fecha = (iso) => (iso ? new Date(iso).toLocaleDateString("es-CO") : "");

// Pedidos online (Mercado Pago) que todavía no se despacharon. La factura
// ya existe desde que llegan acá (se creó al confirmarse el pago) — por
// eso no hay botón "Eliminar" ni edición de cantidades, solo seguimiento
// de logística.
export default function PedidosOnlineDespachoPendientes() {
  const { colors, spacing } = useTheme();
  const toast = useToast();
  const queryClient = useQueryClient();

  const { data: company } = useQuery({
    queryKey: ["company"],
    queryFn: retrieveCompany,
  });

  const [despachando, setDespachando] = useState(null); // item o null
  const [transportadora, setTransportadora] = useState(null);
  const [numeroGuia, setNumeroGuia] = useState("");
  const [viendo, setViendo] = useState(null); // id o null

  const invalidar = () =>
    queryClient.invalidateQueries({ queryKey: ["pedidosOnlineDespacho"] });

  const detalleQuery = useQuery({
    queryKey: ["pedidoOnlineDespacho", viendo],
    queryFn: () => obtenerPedidoOnlineDespacho(viendo),
    enabled: !!viendo,
  });

  const empaquetando = useMutation({
    mutationFn: marcarEmpaquetando,
    onSuccess: invalidar,
    onError: (err) =>
      toast.error(
        err instanceof ApiError ? err.message : "No se pudo empaquetar.",
      ),
  });

  const despachar = useMutation({
    mutationFn: ({ id, transportadora, numeroGuia }) =>
      marcarDespachado(id, transportadora, numeroGuia),
    onSuccess: () => {
      invalidar();
      setDespachando(null);
      setTransportadora(null);
      setNumeroGuia("");
      toast.success("Pedido despachado");
    },
    onError: (err) =>
      toast.error(
        err instanceof ApiError ? err.message : "No se pudo despachar.",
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
    queryKey: ["pedidosOnlineDespacho", "pendientes"],
    queryFn: ({ pageParam }) => listPedidosOnlineDespacho(pageParam),
    initialPageParam: urlPendientes,
    getNextPageParam: (last) => last?.next ?? undefined,
  });

  const items = useMemo(
    () => (data?.pages ?? []).flatMap((p) => p?.results ?? []),
    [data],
  );

  const hablarConCliente = (item) => {
    const texto =
      `¡Hola ${item.cliente_nombre}! Soy de ${company?.company ?? "la tienda"}, ` +
      `te escribo por tu pedido 🙂\n¿Todo bien con el envío?`;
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
                icon={
                  isError ? "alert-circle-outline" : "truck-delivery-outline"
                }
                title={isError ? "No se pudo cargar" : "Sin pedidos pendientes"}
                message={
                  isError
                    ? "Revisa tu conexión e inténtalo de nuevo."
                    : "Todavía no hay ningún pedido online por empacar."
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
                label={ESTADO_LABEL[item.estado_entrega] || item.estado_entrega}
                tone={ESTADO_TONE[item.estado_entrega] || "neutral"}
              />
            </View>
            <Text variant="small" muted>
              {fecha(item.creado_en)} · {item.cliente_telefono}
            </Text>
            {item.cliente_direccion || item.cliente_ciudad ? (
              <Text variant="small" muted>
                {[item.cliente_direccion, item.cliente_ciudad]
                  .filter(Boolean)
                  .join(", ")}
              </Text>
            ) : null}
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
              {item.estado_entrega === "pendiente" ? (
                <Button
                  title="Empaquetar"
                  variant="secondary"
                  size="sm"
                  fullWidth={false}
                  loading={
                    empaquetando.isPending && empaquetando.variables === item.id
                  }
                  left={
                    <Icon
                      name="package-variant-closed"
                      size={16}
                      color={colors.text}
                    />
                  }
                  onPress={() => empaquetando.mutate(item.id)}
                />
              ) : null}
              {item.estado_entrega === "empaquetando" ? (
                <Button
                  title="Despachar"
                  variant="secondary"
                  size="sm"
                  fullWidth={false}
                  left={
                    <Icon name="truck-outline" size={16} color={colors.text} />
                  }
                  onPress={() => setDespachando(item)}
                />
              ) : null}
            </View>
          </Card>
        )}
      />

      <Sheet
        visible={!!despachando}
        onClose={() => setDespachando(null)}
        title="Despachar pedido"
      >
        <Text variant="small" weight="medium" muted>
          Transportadora
        </Text>
        {SHIPPING_CARRIER_OPTIONS.map((o) => (
          <Pressable
            key={o.value}
            onPress={() => setTransportadora(o.value)}
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              paddingVertical: spacing.xs,
            }}
          >
            <Text>{o.label}</Text>
            {transportadora === o.value ? (
              <Icon name="check" size={20} color={colors.primary} />
            ) : null}
          </Pressable>
        ))}
        <TextField
          label="Número de guía"
          value={numeroGuia}
          onChangeText={setNumeroGuia}
          placeholder="Ej. 123456789"
        />
        <Button
          title="Confirmar despacho"
          disabled={!transportadora || !numeroGuia}
          loading={despachar.isPending}
          onPress={() =>
            despachar.mutate({
              id: despachando.id,
              transportadora,
              numeroGuia,
            })
          }
        />
        <Button
          title="Cancelar"
          variant="secondary"
          onPress={() => setDespachando(null)}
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
