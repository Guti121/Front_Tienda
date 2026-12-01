import { useEffect, useMemo, useState } from "react";
import { FlatList, Linking, Pressable, View } from "react-native";
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { pedidoContraEntregaUrl } from "../../api/config";
import { ApiError } from "../../api/http";
import {
  editarDetallesPedidoWhatsapp,
  eliminarPedidoWhatsapp,
  listPedidosWhatsapp,
  marcarDespachado,
  marcarEmpaquetando,
  marcarHablando,
  obtenerPedidoWhatsapp,
  urlPendientes,
} from "../../api/pedidosWhatsapp";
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
  Stepper,
  Text,
  TextField,
  useToast,
} from "../../ui";
import { waLink } from "../../utils/whatsapp";
import { pesosFormat } from "../icons/functionFormat";

const ESTADO_LABEL = {
  pendiente: "Pendiente de contactar",
  hablando: "Hablando con cliente",
  // A diferencia de contra entrega, acá "Empaquetando" ya significa que se
  // facturó y se cobró (ver PedidoWhatsappEmpaquetarView) — se lo dice así
  // al staff para que no piense que todavía falta cobrar.
  empaquetando: "Pagado · Empaquetando",
};
const ESTADO_TONE = {
  pendiente: "warning",
  hablando: "brand",
  empaquetando: "success",
};

const fecha = (iso) => (iso ? new Date(iso).toLocaleDateString("es-CO") : "");

// Pedidos "por WhatsApp" que todavía no se despacharon (pendiente/hablando/
// empaquetando) — una vez despachados viven en su propia pestaña (ver
// pedidosWhatsappDespachados.jsx), mismo criterio que contra entrega.
export default function PedidosWhatsappPendientes() {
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
  const [eliminando, setEliminando] = useState(null); // id o null
  const [viendo, setViendo] = useState(null); // item (resumen) o null
  const [lineasEditadas, setLineasEditadas] = useState(null); // copia local editable, o null mientras carga

  const invalidar = () =>
    queryClient.invalidateQueries({ queryKey: ["pedidosWhatsapp"] });

  const detalleQuery = useQuery({
    queryKey: ["pedidoWhatsapp", viendo?.id],
    queryFn: () => obtenerPedidoWhatsapp(viendo.id),
    enabled: !!viendo,
  });

  useEffect(() => {
    if (detalleQuery.data) {
      setLineasEditadas(detalleQuery.data.detalles.map((d) => ({ ...d })));
    }
  }, [detalleQuery.data]);

  const cerrarVer = () => {
    setViendo(null);
    setLineasEditadas(null);
  };

  const editableAhora =
    viendo?.estado_entrega === "pendiente" ||
    viendo?.estado_entrega === "hablando";
  const lineasVisibles = (lineasEditadas ?? []).filter((l) => l.cantidad > 0);

  const guardarDetalles = useMutation({
    mutationFn: ({ id, detalles }) =>
      editarDetallesPedidoWhatsapp(id, detalles),
    onSuccess: () => {
      invalidar();
      toast.success("Pedido actualizado");
      cerrarVer();
    },
    onError: (err) =>
      toast.error(
        err instanceof ApiError
          ? err.message
          : "No se pudo actualizar el pedido.",
      ),
  });

  const hablando = useMutation({
    mutationFn: marcarHablando,
    onSuccess: invalidar,
    onError: (err) =>
      toast.error(
        err instanceof ApiError ? err.message : "No se pudo actualizar.",
      ),
  });

  const empaquetando = useMutation({
    mutationFn: marcarEmpaquetando,
    onSuccess: () => {
      invalidar();
      toast.success("Pedido marcado como pagado");
    },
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

  const eliminar = useMutation({
    mutationFn: eliminarPedidoWhatsapp,
    onSuccess: () => {
      invalidar();
      setEliminando(null);
      toast.success("Pedido eliminado");
    },
    onError: (err) =>
      toast.error(
        err instanceof ApiError ? err.message : "No se pudo eliminar.",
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
    queryKey: ["pedidosWhatsapp", "pendientes"],
    queryFn: ({ pageParam }) => listPedidosWhatsapp(pageParam),
    initialPageParam: urlPendientes,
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
      `¿Confirmamos el envío${direccion ? ` a ${direccion}` : ""}?`;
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
                icon={isError ? "alert-circle-outline" : "whatsapp"}
                title={isError ? "No se pudo cargar" : "Sin pedidos pendientes"}
                message={
                  isError
                    ? "Revisa tu conexión e inténtalo de nuevo."
                    : "Todavía no hay ningún pedido por WhatsApp por atender."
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
                onPress={() => setViendo(item)}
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
                  title="Marcar: hablando"
                  variant="secondary"
                  size="sm"
                  fullWidth={false}
                  loading={hablando.isPending && hablando.variables === item.id}
                  onPress={() => hablando.mutate(item.id)}
                />
              ) : null}
              {item.estado_entrega === "hablando" ? (
                <Button
                  title="Ya pagó, empaquetar"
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
              <Button
                title="Eliminar"
                variant="ghost"
                size="sm"
                fullWidth={false}
                left={
                  <Icon
                    name="trash-can-outline"
                    size={16}
                    color={colors.danger}
                  />
                }
                onPress={() => setEliminando(item.id)}
              />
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
        visible={eliminando != null}
        onClose={() => setEliminando(null)}
        title="Eliminar pedido"
      >
        <Text muted>
          Si el pedido ya está pagado (empaquetando en adelante), no se puede
          eliminar — esa factura ya existe en el sistema. Solo se puede eliminar
          mientras todavía está "Pendiente" o "Hablando".
        </Text>
        <Button
          title="Sí, eliminar"
          variant="danger"
          loading={eliminar.isPending}
          onPress={() => eliminar.mutate(eliminando)}
        />
        <Button
          title="Cancelar"
          variant="secondary"
          onPress={() => setEliminando(null)}
        />
      </Sheet>

      <Sheet visible={!!viendo} onClose={cerrarVer} title="Detalle del pedido">
        {detalleQuery.isLoading || !lineasEditadas ? (
          <Loader fill={false} />
        ) : (
          <>
            {lineasVisibles.length === 0 ? (
              <Text muted>Sin productos.</Text>
            ) : (
              lineasVisibles.map((linea) => (
                <View
                  key={linea.id}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: spacing.sm,
                    paddingVertical: spacing.xs,
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text weight="medium">
                      {linea.nombre_producto}
                      {linea.talla_nombre
                        ? ` · Talla ${linea.talla_nombre}`
                        : ""}
                    </Text>
                    {linea.numero_producto ? (
                      <Text variant="small" muted>
                        Ref. #{linea.numero_producto}
                      </Text>
                    ) : null}
                    <Text variant="small" muted>
                      {pesosFormat(linea.valor_und)} c/u
                    </Text>
                  </View>
                  {editableAhora ? (
                    <>
                      <Stepper
                        size="sm"
                        value={linea.cantidad}
                        onChange={(q) =>
                          setLineasEditadas((prev) =>
                            prev.map((l) =>
                              l.id === linea.id ? { ...l, cantidad: q } : l,
                            ),
                          )
                        }
                      />
                      <Icon
                        name="trash-can-outline"
                        size={18}
                        color={colors.danger}
                        onPress={() =>
                          setLineasEditadas((prev) =>
                            prev.map((l) =>
                              l.id === linea.id ? { ...l, cantidad: 0 } : l,
                            ),
                          )
                        }
                      />
                    </>
                  ) : (
                    <Text weight="bold">x{linea.cantidad}</Text>
                  )}
                </View>
              ))
            )}
            {!editableAhora ? (
              <Text variant="small" muted style={{ marginTop: spacing.xs }}>
                Ya está pagado — no se puede modificar.
              </Text>
            ) : (
              <Button
                title="Guardar cambios"
                loading={guardarDetalles.isPending}
                onPress={() =>
                  guardarDetalles.mutate({
                    id: viendo.id,
                    detalles: lineasEditadas.map((l) => ({
                      id: l.id,
                      cantidad: l.cantidad,
                    })),
                  })
                }
              />
            )}
          </>
        )}
      </Sheet>
    </Screen>
  );
}
