import { useMemo, useState } from "react";
import { FlatList, View } from "react-native";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";

import { getDailyReport, getMonthlySummary } from "../../api/inventory";
import { useTheme } from "../../theme/ThemeProvider";
import { Button, Card, Divider, Icon, Loader, Screen, Text } from "../../ui";
import { pesosFormat } from "../icons/functionFormat";
import { MonthPickerModal } from "../themeStyles/modalsCalendar";

const now = new Date();

function SummaryRow({ label, value, tone }) {
  return (
    <View
      style={{
        flexDirection: "row",
        justifyContent: "space-between",
        paddingVertical: 4,
      }}
    >
      <Text muted variant="small">
        {label}
      </Text>
      <Text
        weight="medium"
        variant="small"
        color={tone === "success" || tone === "danger" ? tone : "text"}
      >
        {value}
      </Text>
    </View>
  );
}

export default function DailyStockTaking() {
  const { colors, spacing } = useTheme();
  const [period, setPeriod] = useState({
    month: now.getMonth() + 1,
    year: now.getFullYear(),
  });
  const [pickerVisible, setPickerVisible] = useState(false);

  const { month, year } = period;

  const daily = useInfiniteQuery({
    queryKey: ["inventory", "daily", month, year],
    queryFn: ({ pageParam }) =>
      getDailyReport({ month, year, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (last, pages) =>
      last?.next ? pages.length + 1 : undefined,
  });

  const summaryQ = useQuery({
    queryKey: ["inventory", "summary", month, year],
    queryFn: () => getMonthlySummary({ month, year }),
  });
  const resumen = summaryQ.data?.resumen;

  const rows = useMemo(
    () => (daily.data?.pages ?? []).flatMap((p) => p?.results ?? []),
    [daily.data],
  );

  // Calculado en el backend (ya descuenta el costo de lo devuelto, no solo
  // la plata de la devolución) — ver ResumenVentasMensualView.
  const netas = resumen && Number(resumen.ganancia_neta || 0);

  const desglose = summaryQ.data?.ganancia_por_consignacion;
  const hayConsignacion =
    Number(desglose?.consignacion?.productos_vendidos || 0) > 0;
  const hayDevoluciones = Number(resumen?.total_devoluciones || 0) > 0;
  const hayCostoRecuperado = Number(resumen?.costo_devuelto || 0) > 0;
  const hayPerdidaCaja = Number(resumen?.perdidas_caja || 0) > 0;
  const haySobranteCaja = Number(resumen?.sobrantes_caja || 0) > 0;
  const hayDiferenciasCaja = hayPerdidaCaja || haySobranteCaja;

  const header = (
    <View style={{ gap: spacing.md, marginBottom: spacing.md }}>
      <Card level={1}>
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <View>
            <Text weight="bold">Inventario de facturación</Text>
            <Text muted variant="small">
              {String(month).padStart(2, "0")}/{year}
            </Text>
          </View>
          <Button
            title="Periodo"
            variant="secondary"
            fullWidth={false}
            left={
              <Icon
                name="calendar-month-outline"
                size={18}
                color={colors.text}
              />
            }
            onPress={() => setPickerVisible(true)}
          />
        </View>
      </Card>

      {summaryQ.isLoading ? (
        <Card level={0}>
          <Loader fill={false} />
        </Card>
      ) : summaryQ.isError ? (
        <Card level={0}>
          <Text color="danger" variant="small">
            No se pudo cargar el resumen.
          </Text>
        </Card>
      ) : (
        <>
          <Card level={0}>
            <Text weight="bold" style={{ marginBottom: spacing.xs }}>
              Ventas del mes
            </Text>
            <SummaryRow
              label="Productos vendidos"
              value={String(resumen?.productos_vendidos ?? 0)}
            />
            <SummaryRow
              label="Total ventas"
              value={pesosFormat(resumen?.total_ventas)}
            />
            {hayDevoluciones ? (
              <SummaryRow
                label="Devoluciones"
                value={`− ${pesosFormat(resumen?.total_devoluciones)}`}
              />
            ) : null}
            <Divider />
            <SummaryRow
              label="Ventas netas"
              value={pesosFormat(resumen?.total_ventas_netas)}
            />
          </Card>

          <Card level={0}>
            <Text weight="bold" style={{ marginBottom: spacing.xs }}>
              Ganancia neta
            </Text>
            <SummaryRow
              label="Ventas netas"
              value={pesosFormat(resumen?.total_ventas_netas)}
            />
            <SummaryRow
              label="Costo de lo vendido"
              value={`− ${pesosFormat(resumen?.valor_al_por_mayor)}`}
            />
            {hayCostoRecuperado ? (
              <SummaryRow
                label="Costo recuperado por devoluciones"
                value={`+ ${pesosFormat(resumen?.costo_devuelto)}`}
              />
            ) : null}
            <SummaryRow
              label="Costos fijos cubiertos"
              value={`− ${pesosFormat(resumen?.costos_fijos_cubiertos)}`}
            />
            <Divider />
            <SummaryRow
              label="Ganancia neta"
              value={pesosFormat(netas || 0)}
              tone={netas >= 0 ? "success" : "danger"}
            />
          </Card>

          {hayDiferenciasCaja ? (
            <Card level={0}>
              <Text weight="bold" style={{ marginBottom: spacing.xs }}>
                Diferencias de caja
              </Text>
              <Text variant="small" muted style={{ marginBottom: spacing.sm }}>
                No afecta tu ganancia: es efectivo físico que faltó o sobró al
                cerrar caja, no mercancía.
              </Text>
              {hayPerdidaCaja ? (
                <SummaryRow
                  label="Faltantes de caja"
                  value={`− ${pesosFormat(resumen?.perdidas_caja)}`}
                  tone="danger"
                />
              ) : null}
              {haySobranteCaja ? (
                <SummaryRow
                  label="Sobrantes de caja"
                  value={`+ ${pesosFormat(resumen?.sobrantes_caja)}`}
                  tone="success"
                />
              ) : null}
            </Card>
          ) : null}
        </>
      )}

      {hayConsignacion ? (
        <Card level={0}>
          <Text weight="bold" style={{ marginBottom: spacing.xs }}>
            Ganancia por consignación
          </Text>
          <Text variant="small" muted style={{ marginBottom: spacing.sm }}>
            Mercancía de terceros, aparte de lo tuyo. Aproximado: no reparte el
            % de descuento general entre líneas.
          </Text>
          <SummaryRow
            label="Ganancia de tus productos"
            value={pesosFormat(desglose.propio.ganancia)}
            tone={desglose.propio.ganancia < 0 ? "danger" : undefined}
          />
          <SummaryRow
            label="Ganancia de terceros"
            value={pesosFormat(desglose.consignacion.ganancia)}
            tone={desglose.consignacion.ganancia < 0 ? "danger" : undefined}
          />
          <Divider />
          <SummaryRow
            label="Unidades vendidas en consignación"
            value={String(desglose.consignacion.productos_vendidos)}
          />
        </Card>
      ) : null}
    </View>
  );

  return (
    <Screen padded={false}>
      {daily.isLoading ? (
        <Loader />
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(item) => String(item.fecha)}
          contentContainerStyle={{ padding: spacing.lg }}
          ListHeaderComponent={header}
          onEndReached={() => daily.hasNextPage && daily.fetchNextPage()}
          onEndReachedThreshold={0.4}
          ListFooterComponent={
            daily.isFetchingNextPage ? <Loader fill={false} /> : null
          }
          ListEmptyComponent={
            <Text muted center style={{ paddingVertical: spacing.xl }}>
              No hay datos para este periodo.
            </Text>
          }
          renderItem={({ item }) => (
            <Card level={0} style={{ marginBottom: spacing.sm }}>
              <Text
                weight="bold"
                color="primary"
                style={{ marginBottom: spacing.xs }}
              >
                {item.fecha}
              </Text>
              <SummaryRow
                label="Facturas"
                value={String(item.facturas_total)}
              />
              <SummaryRow
                label="Productos vendidos"
                value={String(item.productos_vendidos)}
              />
              <SummaryRow
                label="Subtotal del día"
                value={pesosFormat(item.total_subtotal)}
              />
              {Number(item.total_devoluciones || 0) > 0 ? (
                <SummaryRow
                  label="Devoluciones"
                  value={`− ${pesosFormat(item.total_devoluciones)}`}
                />
              ) : null}
              {Number(item.perdidas_caja || 0) > 0 ||
              Number(item.sobrantes_caja || 0) > 0 ? (
                <>
                  <Divider />
                  <Text muted variant="small" style={{ marginBottom: 2 }}>
                    Caja
                  </Text>
                  {Number(item.perdidas_caja || 0) > 0 ? (
                    <SummaryRow
                      label="Faltantes de caja"
                      value={`− ${pesosFormat(item.perdidas_caja)}`}
                      tone="danger"
                    />
                  ) : null}
                  {Number(item.sobrantes_caja || 0) > 0 ? (
                    <SummaryRow
                      label="Sobrantes de caja"
                      value={`+ ${pesosFormat(item.sobrantes_caja)}`}
                      tone="success"
                    />
                  ) : null}
                </>
              ) : null}
            </Card>
          )}
        />
      )}

      <MonthPickerModal
        visible={pickerVisible}
        onClose={(sel) => {
          setPickerVisible(false);
          if (sel) setPeriod({ month: sel.month, year: sel.year });
        }}
      />
    </Screen>
  );
}
