import { useEffect, useMemo, useState } from "react";
import { FlatList, View } from "react-native";
import { router } from "expo-router";
import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";

import { filterDistribuidores, deleteDistribuidor } from "../../../api/distribuidores";
import { ApiError } from "../../../api/http";
import { useTheme } from "../../../theme/ThemeProvider";
import {
  Button,
  Card,
  EmptyState,
  Icon,
  Loader,
  Sheet,
  Text,
  TextField,
  useToast,
} from "../../../ui";

// Listado de distribuidores (pestaña dentro de ProductsDrawer) — mismo
// patrón que typeProduct.jsx, sin el filtro de categoría (no aplica acá).
export default function DistribuidorView() {
  const { colors, spacing } = useTheme();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [toDelete, setToDelete] = useState(null);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), 400);
    return () => clearTimeout(t);
  }, [query]);

  const {
    data,
    isLoading,
    isError,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: ["distribuidores", debounced],
    queryFn: ({ pageParam }) => filterDistribuidores({ q: debounced, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (last, pages) =>
      last?.next ? pages.length + 1 : undefined,
  });

  const items = useMemo(
    () => (data?.pages ?? []).flatMap((p) => p?.results ?? []),
    [data],
  );

  const del = useMutation({
    mutationFn: (id) => deleteDistribuidor(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["distribuidores"] });
      setToDelete(null);
      toast.success("Distribuidor eliminado");
    },
    onError: (err) => {
      setToDelete(null);
      toast.error(
        err instanceof ApiError ? err.message : "No se pudo eliminar.",
      );
    },
  });

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View
        style={{
          flexDirection: "row",
          gap: spacing.sm,
          padding: spacing.lg,
          paddingBottom: spacing.sm,
        }}
      >
        <View style={{ flex: 1 }}>
          <TextField
            value={query}
            onChangeText={setQuery}
            placeholder="Buscar vendedor o empresa"
            left={<Icon name="magnify" size={20} color={colors.textMuted} />}
          />
        </View>
        <Button
          title="Nuevo"
          fullWidth={false}
          left={<Icon name="plus" size={18} color={colors.textOnBrand} />}
          onPress={() => router.push("/modals/modalAddDistribuidorDrawer")}
        />
      </View>

      {isLoading ? (
        <Loader />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={{
            paddingHorizontal: spacing.lg,
            paddingBottom: spacing.xl,
          }}
          onEndReached={() => hasNextPage && fetchNextPage()}
          onEndReachedThreshold={0.4}
          ListFooterComponent={
            isFetchingNextPage ? <Loader fill={false} /> : null
          }
          ListEmptyComponent={
            <View style={{ paddingVertical: spacing.xxl }}>
              <EmptyState
                icon={isError ? "alert-circle-outline" : "truck-outline"}
                title={isError ? "No se pudo cargar" : "Sin distribuidores"}
                message={
                  isError
                    ? "Revisa tu conexión e inténtalo de nuevo."
                    : debounced
                      ? "Prueba con otro nombre."
                      : "Crea el primero con el botón “Nuevo”."
                }
              />
            </View>
          }
          renderItem={({ item }) => (
            <Card level={0} style={{ marginBottom: spacing.sm }}>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: spacing.md,
                }}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <Text weight="medium" numberOfLines={1}>
                    {item.nombre_vendedor}
                  </Text>
                  <Text variant="caption" muted numberOfLines={1}>
                    {item.nombre_empresa}
                  </Text>
                  {item.celular || item.ciudad ? (
                    <Text variant="caption" muted numberOfLines={1}>
                      {[item.celular, item.ciudad].filter(Boolean).join(" · ")}
                    </Text>
                  ) : null}
                </View>
                <Icon
                  name="trash-can-outline"
                  size={20}
                  color={colors.danger}
                  onPress={() => setToDelete(item)}
                />
              </View>
            </Card>
          )}
        />
      )}

      <Sheet
        visible={!!toDelete}
        onClose={() => setToDelete(null)}
        title="Eliminar distribuidor"
      >
        <Text muted>
          Se eliminará “{toDelete?.nombre_vendedor}”. Los productos que ya
          tenías registrados con este distribuidor NO se borran, solo quedan
          sin distribuidor asignado.
        </Text>
        <Button
          title="Sí, eliminar"
          variant="danger"
          loading={del.isPending}
          onPress={() => del.mutate(toDelete.id)}
        />
        <Button
          title="Cancelar"
          variant="secondary"
          onPress={() => setToDelete(null)}
        />
      </Sheet>
    </View>
  );
}
