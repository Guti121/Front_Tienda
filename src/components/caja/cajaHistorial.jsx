import { useMemo, useState } from "react";
import { FlatList, View } from "react-native";
import { useInfiniteQuery } from "@tanstack/react-query";

import { listCajaHistorial } from "../../api/caja";
import { useTheme } from "../../theme/ThemeProvider";
import {
  Button,
  Card,
  Divider,
  EmptyState,
  Icon,
  Loader,
  Screen,
  Text,
} from "../../ui";
import { pesosFormat } from "../icons/functionFormat";
import { MonthPickerModal } from "../themeStyles/modalsCalendar";

const fecha = (iso) => (iso ? new Date(iso).toLocaleDateString("es-CO") : "");
const hora = (iso) =>
  iso
    ? new Date(iso).toLocaleTimeString("es-CO", {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";

const now = new Date();

// Historial de cajas cerradas (solo admin/creator, igual que el backend).
// Se filtra por el MES en que se CERRÓ cada caja, no el de apertura — un
// turno puede abrirse un día y cerrarse al siguiente. Siempre arranca en el
// mes actual.
export default function CajaHistorial() {
  const { colors, spacing } = useTheme();
  const [period, setPeriod] = useState({
    month: now.getMonth() + 1,
    year: now.getFullYear(),
  });
  const [pickerVisible, setPickerVisible] = useState(false);
  const { month, year } = period;

  const urlInicial = `facturas/caja/historial/?month=${month}&year=${year}`;

  const {
    data,
    isLoading,
    isError,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: ["caja", "historial", month, year],
    queryFn: ({ pageParam }) => listCajaHistorial(pageParam),
    initialPageParam: urlInicial,
    getNextPageParam: (last) => last?.next ?? undefined,
  });

  const items = useMemo(
    () => (data?.pages ?? []).flatMap((p) => p?.results ?? []),
    [data],
  );

  const filtroHeader = (
    <Card level={1} style={{ marginBottom: spacing.sm }}>
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <Text weight="bold">
          {String(month).padStart(2, "0")}/{year}
        </Text>
        <Button
          title="Periodo"
          variant="secondary"
          fullWidth={false}
          left={
            <Icon name="calendar-month-outline" size={18} color={colors.text} />
          }
          onPress={() => setPickerVisible(true)}
        />
      </View>
      <Text variant="small" muted style={{ marginTop: spacing.xxs }}>
        Se filtra por el mes en que se cerró cada caja.
      </Text>
    </Card>
  );

  return (
    <Screen padded={false}>
      <FlatList
        data={items}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.sm }}
        onEndReached={() => hasNextPage && fetchNextPage()}
        onEndReachedThreshold={0.4}
        ListHeaderComponent={filtroHeader}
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
                    : "No cerraste ninguna caja en este mes."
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
                <Text weight="medium">Cerrada {fecha(item.cerrada_en)}</Text>
                <Text
                  weight="bold"
                  color={dif === 0 ? "success" : dif > 0 ? "primary" : "danger"}
                >
                  {dif > 0 ? "+" : ""}
                  {pesosFormat(dif)}
                </Text>
              </View>
              <Text variant="small" muted>
                Abierta {fecha(item.abierta_en)} {hora(item.abierta_en)} ·
                Cerrada {fecha(item.cerrada_en)} {hora(item.cerrada_en)}
              </Text>
              <Text variant="small" muted>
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
