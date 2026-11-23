import { useState } from "react";
import { Pressable, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";

import { updateStock, updateTallaStock } from "../../src/api/products";
import { useTheme } from "../../src/theme/ThemeProvider";
import {
  Badge,
  Button,
  Card,
  Divider,
  Icon,
  Screen,
  Sheet,
  Stepper,
  Text,
  useToast,
} from "../../src/ui";

// Ajuste de stock desde el detalle del producto. `event` = "agg" | "decreased".
// Si el producto maneja tallas, primero hay que elegir cuál se ajusta — el
// stock del producto es un agregado derivado, no se edita directo.
export default function ModalUpdateProductDrawer() {
  const { product, event } = useLocalSearchParams();
  const parsed = JSON.parse(product || "{}");
  const isAdd = event === "agg";
  const tallas = parsed.tallas ?? [];
  const tieneTallas = tallas.length > 0;

  const { colors, spacing } = useTheme();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [tallaId, setTallaId] = useState(tieneTallas ? null : undefined);
  const tallaElegida = tallas.find((t) => t.id === tallaId) ?? null;

  const actuales = tieneTallas
    ? (tallaElegida?.unidades_disponibles ?? 0)
    : parseInt(parsed.unidades_disponibles, 10) || 0;
  const [cantidad, setCantidad] = useState(1);
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);

  const max = isAdd ? undefined : actuales;
  const nuevoTotal = isAdd ? actuales + cantidad : actuales - cantidad;
  const puedeAjustar = !tieneTallas || tallaId != null;

  const guardar = async () => {
    setSaving(true);
    try {
      if (tieneTallas) {
        await updateTallaStock(tallaId, nuevoTotal);
      } else {
        await updateStock(parsed.id, nuevoTotal);
      }
      await queryClient.invalidateQueries({ queryKey: ["product"] });
      await queryClient.invalidateQueries({ queryKey: ["products"] });
      toast.success(
        isAdd
          ? `+${cantidad} unidad(es). Stock: ${nuevoTotal}`
          : `-${cantidad} unidad(es). Stock: ${nuevoTotal}`,
      );
      setConfirming(false);
      router.back();
    } catch (err) {
      setConfirming(false);
      toast.error(err?.message || "No se pudo actualizar el stock.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen>
      <View style={{ gap: spacing.lg }}>
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <Text
            variant="title"
            weight="bold"
            style={{ flex: 1 }}
            numberOfLines={2}
          >
            {parsed.nombre}
          </Text>
          <Badge
            label={isAdd ? "Ingreso" : "Retiro"}
            tone={isAdd ? "success" : "danger"}
          />
        </View>

        {tieneTallas ? (
          <Card level={0} style={{ gap: spacing.xs }}>
            <Text variant="small" weight="medium" muted>
              Elegí la talla a ajustar
            </Text>
            {tallas.map((t, i) => (
              <View key={t.id}>
                {i > 0 ? <Divider spacing={spacing.xs} /> : null}
                <Pressable
                  onPress={() => setTallaId(t.id)}
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "center",
                    paddingVertical: spacing.sm,
                  }}
                >
                  <Text
                    weight={tallaId === t.id ? "bold" : "regular"}
                    color={tallaId === t.id ? "primary" : "text"}
                  >
                    {t.talla}
                  </Text>
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: spacing.sm,
                    }}
                  >
                    <Text variant="small" muted>
                      {t.unidades_disponibles} u.
                    </Text>
                    {tallaId === t.id ? (
                      <Icon name="check" size={18} color={colors.primary} />
                    ) : null}
                  </View>
                </Pressable>
              </View>
            ))}
          </Card>
        ) : null}

        {puedeAjustar ? (
          <>
            <Card level={1}>
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                }}
              >
                <Text muted>Stock actual</Text>
                <Text weight="bold">{actuales}</Text>
              </View>
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginTop: spacing.md,
                }}
              >
                <Text muted>
                  {isAdd ? "Unidades a ingresar" : "Unidades a retirar"}
                </Text>
                <Stepper value={cantidad} onChange={setCantidad} max={max} />
              </View>
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  marginTop: spacing.md,
                }}
              >
                <Text weight="bold">Nuevo stock</Text>
                <Text
                  variant="title"
                  weight="bold"
                  color={isAdd ? "success" : "danger"}
                >
                  {nuevoTotal}
                </Text>
              </View>
            </Card>

            <Button
              title={isAdd ? "Ingresar unidades" : "Retirar unidades"}
              variant={isAdd ? "primary" : "danger"}
              onPress={() => setConfirming(true)}
            />
          </>
        ) : (
          <Text muted>Elegí una talla arriba para ajustar su stock.</Text>
        )}
      </View>

      <Sheet
        visible={confirming}
        onClose={() => setConfirming(false)}
        title="Confirmar ajuste"
      >
        <Text muted>
          {isAdd ? "Ingresar" : "Retirar"} {cantidad} unidad(es)
          {tallaElegida ? ` de la talla ${tallaElegida.talla}` : ""}. El stock
          pasará de {actuales} a {nuevoTotal}.
        </Text>
        <Button title="Confirmar" onPress={guardar} loading={saving} />
        <Button
          title="Cancelar"
          variant="secondary"
          onPress={() => setConfirming(false)}
        />
      </Sheet>
    </Screen>
  );
}
