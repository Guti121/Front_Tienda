import { useState } from "react";
import { FlatList, View } from "react-native";
import { router } from "expo-router";
import { useInfiniteQuery } from "@tanstack/react-query";

import { listDistribuidores } from "../../../api/distribuidores";
import { useTheme } from "../../../theme/ThemeProvider";
import { Button, Icon, ListItem, Loader, Sheet, Text } from "../../../ui";

// Etiqueta "Vendedor · Empresa" — mismo formato que `distribuidor_nombre`
// del backend.
export const nombreDistribuidor = (d) =>
  d ? `${d.nombre_vendedor} · ${d.nombre_empresa}` : "";

// Hoja inferior con la lista paginada de distribuidores + opción "Ninguno"
// (onSelect(null)). Se usa al crear y al editar un producto.
export function DistribuidorPicker({ visible, onClose, onSelect }) {
  const { spacing } = useTheme();
  const { data, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useInfiniteQuery({
      queryKey: ["distribuidores", "picker"],
      queryFn: ({ pageParam }) => listDistribuidores(pageParam),
      initialPageParam: "distribuidores/",
      getNextPageParam: (last) => last?.next ?? undefined,
      enabled: visible,
    });

  const items = (data?.pages ?? []).flatMap((p) => p?.results ?? []);

  return (
    <Sheet visible={visible} onClose={onClose} title="Distribuidor">
      <View style={{ maxHeight: 360 }}>
        {isLoading ? (
          <Loader fill={false} />
        ) : (
          <FlatList
            data={items}
            keyExtractor={(it) => String(it.id)}
            onEndReached={() => hasNextPage && fetchNextPage()}
            onEndReachedThreshold={0.4}
            ListHeaderComponent={
              <ListItem title="Ninguno" onPress={() => onSelect(null)} />
            }
            ListFooterComponent={
              isFetchingNextPage ? <Loader fill={false} /> : null
            }
            ListEmptyComponent={
              <View
                style={{
                  alignItems: "center",
                  gap: spacing.sm,
                  padding: spacing.lg,
                }}
              >
                <Text muted>No hay distribuidores.</Text>
                <Button
                  title="Crear distribuidor"
                  variant="secondary"
                  fullWidth={false}
                  onPress={() => {
                    onClose();
                    router.push("/modals/modalAddDistribuidorDrawer");
                  }}
                />
              </View>
            }
            renderItem={({ item }) => (
              <ListItem
                title={item.nombre_vendedor}
                subtitle={item.nombre_empresa}
                onPress={() => onSelect(item)}
              />
            )}
          />
        )}
      </View>
    </Sheet>
  );
}

// Campo "Distribuidor (opcional)": botón que muestra el elegido y abre el
// selector. `value` es un objeto {id, nombre_vendedor, nombre_empresa} o
// {id, label} (al editar solo se conoce el texto ya armado) o null.
export function DistribuidorField({ value, onChange }) {
  const { colors, spacing } = useTheme();
  const [open, setOpen] = useState(false);
  const label = value ? value.label || nombreDistribuidor(value) : "";

  return (
    <View style={{ gap: spacing.xs }}>
      <Text variant="small" weight="medium" muted>
        Distribuidor (opcional)
      </Text>
      <Button
        title={label || "Sin distribuidor"}
        variant="secondary"
        right={<Icon name="chevron-down" size={18} color={colors.text} />}
        onPress={() => setOpen(true)}
      />
      <DistribuidorPicker
        visible={open}
        onClose={() => setOpen(false)}
        onSelect={(item) => {
          onChange(item);
          setOpen(false);
        }}
      />
    </View>
  );
}
