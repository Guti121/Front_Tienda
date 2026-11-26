import { useCallback } from "react";
import { View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import { getStockTotals } from "../../api/inventory";
import { useTheme } from "../../theme/ThemeProvider";
import { Button, Card, Divider, Icon, Loader, Screen, Text } from "../../ui";
import { pesosFormat } from "../icons/functionFormat";

function Row({ label, value }) {
  return (
    <View
      style={{
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        paddingVertical: 6,
      }}
    >
      <Text muted>{label}</Text>
      <Text weight="bold">{value}</Text>
    </View>
  );
}

export default function StocktakingPage() {
  const { colors, spacing } = useTheme();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["inventory", "stockTotals"],
    queryFn: getStockTotals,
  });

  // El tab queda montado al navegar a otra pantalla (no se desmonta), así que
  // React Query no vuelve a pedir los datos solo por volver a este tab. Se
  // fuerza el refetch al enfocar, igual que hace useCart con el carrito.
  useFocusEffect(
    useCallback(() => {
      refetch();
    }, [refetch]),
  );

  return (
    <Screen scroll>
      <View style={{ gap: spacing.lg }}>
        <Card level={1}>
          <Text variant="title" weight="bold">
            Inventario
          </Text>
          <Text muted style={{ marginTop: spacing.xs }}>
            Revisa el valor del stock activo y el inventario de facturación
            diaria o mensual.
          </Text>
        </Card>

        <Card level={1}>
          <Text weight="bold" style={{ marginBottom: spacing.sm }}>
            Stock activo
          </Text>
          {isLoading ? (
            <Loader fill={false} />
          ) : isError ? (
            <Text color="danger" variant="small">
              No se pudo cargar el valor del stock.
            </Text>
          ) : (
            <>
              <Row
                label="Total unidades"
                value={String(data?.total_unidades_disponibles ?? 0)}
              />
              <Divider />
              <Row
                label="Valor Coste"
                value={pesosFormat(data?.total_precio_mayor)}
              />
              <Row
                label="Valor de venta"
                value={pesosFormat(data?.total_precio_venta)}
              />
              <Row
                label="Costos fijos"
                value={pesosFormat(data?.total_costos_fijos)}
              />
            </>
          )}
        </Card>

        {!isLoading && !isError && data?.consignacion?.total_productos > 0 ? (
          <Card level={0}>
            <Text weight="bold" style={{ marginBottom: spacing.sm }}>
              Consignación
            </Text>
            <Text variant="small" muted style={{ marginBottom: spacing.sm }}>
              Mercancía de terceros: no cuenta en tu stock ni en el valor de
              arriba. No maneja cantidad fija, así que no hay "valor de lo que
              hay" — lo de abajo es cuánto costaría tener al menos 1 unidad de
              cada producto.
            </Text>
            <Row
              label="Productos en consignación"
              value={String(data.consignacion.total_productos)}
            />
            <Row
              label="Costo para surtir 1 de cada uno"
              value={pesosFormat(data.consignacion.costo_surtido)}
            />
          </Card>
        ) : null}

        <Button
          title="Ver inventario de facturación"
          left={
            <Icon
              name="file-chart-outline"
              size={18}
              color={colors.textOnBrand}
            />
          }
          onPress={() => router.push("/stockTaking/dailyStockTakingDrawer")}
        />
      </View>
    </Screen>
  );
}
