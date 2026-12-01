import { useState } from "react";
import { FlatList, Pressable, View } from "react-native";
import { Link, router } from "expo-router";
import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";

import { createProduct, listTypeProducts } from "../../api/products";
import { DistribuidorField } from "./distribuidor/distribuidorPicker";
import { suggestRetailPrice } from "../../api/pricing";
import { ApiError } from "../../api/http";
import { cleanNumber, formatToCOP, pesosFormat } from "../icons/functionFormat";
import ImagePickerWeb from "./componentWebimage";
import { useTheme } from "../../theme/ThemeProvider";
import {
  Button,
  Card,
  Icon,
  ListItem,
  Loader,
  Screen,
  Sheet,
  Text,
  TextField,
  Toggle,
  useToast,
} from "../../ui";

const round2 = (n) => Math.round(n * 100) / 100;

// --- Selector de tipo de producto (hoja inferior + lista paginada) ----------
function TypeProductPicker({ visible, onClose, onSelect }) {
  const { spacing } = useTheme();
  const { data, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useInfiniteQuery({
      queryKey: ["typeProducts"],
      queryFn: ({ pageParam }) => listTypeProducts(pageParam),
      initialPageParam: "listType/",
      getNextPageParam: (last) => last?.next ?? undefined,
      enabled: visible,
    });

  const items = (data?.pages ?? []).flatMap((p) => p?.results ?? []);

  return (
    <Sheet visible={visible} onClose={onClose} title="Tipo de producto">
      <View style={{ maxHeight: 360 }}>
        {isLoading ? (
          <Loader fill={false} />
        ) : (
          <FlatList
            data={items}
            keyExtractor={(it) => String(it.id)}
            onEndReached={() => hasNextPage && fetchNextPage()}
            onEndReachedThreshold={0.4}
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
                <Text muted>No hay tipos de producto.</Text>
                <Button
                  title="Crear tipo de producto"
                  variant="secondary"
                  fullWidth={false}
                  onPress={() => {
                    onClose();
                    router.push("/products/addTypeProductDrawer");
                  }}
                />
              </View>
            }
            renderItem={({ item }) => (
              <ListItem
                title={item.tipo_producto}
                subtitle={item.categoria_nombre}
                onPress={() => onSelect(item)}
              />
            )}
          />
        )}
      </View>
    </Sheet>
  );
}

// --- Formulario de alta de producto ---------------------------------------
export function AddProductsColletion() {
  const { colors, spacing } = useTheme();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [nombre, setNombre] = useState("");
  const [detalles, setDetalles] = useState("");
  const [valorMayorTxt, setValorMayorTxt] = useState("");
  const [valorTxt, setValorTxt] = useState("");
  const [unidadesTxt, setUnidadesTxt] = useState("");
  // Tallas: opcional. Si está activo, el stock sale de la suma de las
  // tallas en vez del campo "Unidades" suelto.
  const [manejaTallas, setManejaTallas] = useState(false);
  const [tallas, setTallas] = useState([{ talla: "", stock: "" }]);
  // Mercancía de un tercero que solo se exhibe/vende acá: no se controla su
  // stock (se vende siempre), y no cuenta en "mi" inventario. No puede
  // combinarse con tallas.
  const [esConsignacion, setEsConsignacion] = useState(false);
  const [tipo, setTipo] = useState(null);
  // Opcional: quién trajo el producto (aplica a normal y consignación).
  const [distribuidor, setDistribuidor] = useState(null);
  const [publicar, setPublicar] = useState(false);
  const [percent, setPercent] = useState("");
  const [addCF, setAddCF] = useState(false);
  const [images, setImages] = useState([]);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [formError, setFormError] = useState(null);

  const valorMayor = cleanNumber(valorMayorTxt);
  const valor = cleanNumber(valorTxt);
  const unidades = parseInt(unidadesTxt, 10) || 0;

  const tallasValidas = tallas
    .map((t) => ({
      talla: t.talla.trim(),
      unidades_disponibles: parseInt(t.stock, 10) || 0,
    }))
    .filter((t) => t.talla);
  const stockTotalTallas = tallasValidas.reduce(
    (s, t) => s + t.unidades_disponibles,
    0,
  );

  const addTallaRow = () =>
    setTallas((prev) => [...prev, { talla: "", stock: "" }]);
  const removeTallaRow = (i) =>
    setTallas((prev) => prev.filter((_, idx) => idx !== i));
  const updateTallaRow = (i, patch) =>
    setTallas((prev) =>
      prev.map((t, idx) => (idx === i ? { ...t, ...patch } : t)),
    );

  const calc = useMutation({
    mutationFn: () => suggestRetailPrice({ valorMayor, margen: percent }),
    onSuccess: () => setAddCF(false),
    // El error se muestra en la tarjeta y en el modal (no hace falta toast, que
    // además molestaría al dispararse solo al confirmar).
  });
  const suggested = calc.data;
  // Costo fijo por unidad = (valor_mayor + costo_fijo_u) - valor_mayor.
  const cfUnidad = suggested
    ? Math.max(0, round2(suggested.ValorXmayor_CF - valorMayor))
    : 0;
  const valorCostosFijos = addCF ? cfUnidad : 0;
  const costeConCF = valorMayor + valorCostosFijos;

  const create = useMutation({
    mutationFn: (formData) => createProduct(formData),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["products"] });
      toast.success("Producto creado");
      setConfirmOpen(false);
      reset();
      if (data?.id) {
        router.replace({
          pathname: "/products/detailProduct",
          params: { id: data.id },
        });
      }
    },
    onError: (err) => {
      setConfirmOpen(false);
      const fields = err instanceof ApiError ? err.fields : null;
      const first = fields
        ? Object.values(fields).flat().filter(Boolean)[0]
        : null;
      setFormError(
        first ||
          (err instanceof ApiError
            ? err.message
            : "No se pudo crear el producto."),
      );
    },
  });

  function reset() {
    setNombre("");
    setDetalles("");
    setValorMayorTxt("");
    setValorTxt("");
    setUnidadesTxt("");
    setManejaTallas(false);
    setTallas([{ talla: "", stock: "" }]);
    setEsConsignacion(false);
    setTipo(null);
    setDistribuidor(null);
    setPublicar(false);
    setPercent("");
    setAddCF(false);
    setImages([]);
    setFormError(null);
    calc.reset();
  }

  function validate() {
    if (!nombre.trim()) return "El nombre es obligatorio.";
    if (!detalles.trim()) return "Los detalles son obligatorios.";
    if (valorMayor <= 0) return "El Valor Coste debe ser mayor que 0.";
    if (valor <= 0) return "El valor de venta debe ser mayor que 0.";
    if (valor < valorMayor)
      return "El valor de venta no puede ser menor al Valor Coste.";
    if (manejaTallas && esConsignacion) {
      return "Un producto de consignación no puede manejar tallas.";
    }
    if (manejaTallas) {
      if (tallasValidas.length === 0) return "Agrega al menos una talla.";
      const nombres = new Set();
      for (const t of tallasValidas) {
        const key = t.talla.toLowerCase();
        if (nombres.has(key)) return `La talla '${t.talla}' está repetida.`;
        nombres.add(key);
      }
    } else if (!esConsignacion && unidades <= 0) {
      return "Las unidades deben ser mayores que 0.";
    }
    if (!tipo) return "Selecciona un tipo de producto.";
    return null;
  }

  function buildFormData() {
    const fd = new FormData();
    fd.append("nombre", nombre.trim());
    fd.append("tipo_producto", String(tipo.id));
    fd.append("detalles", detalles.trim());
    fd.append("valor", String(valor));
    fd.append("valor_mayor", String(valorMayor));
    fd.append("valor_costos_fijos", String(valorCostosFijos));
    if (manejaTallas) {
      fd.append("tallas", JSON.stringify(tallasValidas));
    } else if (!esConsignacion) {
      fd.append("unidades_disponibles", String(unidades));
    }
    fd.append("es_consignacion", String(esConsignacion));
    if (distribuidor) fd.append("distribuidor", String(distribuidor.id));
    fd.append("publicar", String(publicar));
    images.forEach((img, i) => {
      if (img?.file) {
        fd.append("imagenes", img.file);
      } else if (img?.uri) {
        const ext = img.uri.split(".").pop() || "jpg";
        fd.append("imagenes", {
          uri: img.uri,
          name: `image_${i}.${ext}`,
          type: `image/${ext}`,
        });
      }
    });
    return fd;
  }

  function onSubmit() {
    const err = validate();
    if (err) {
      setFormError(err);
      return;
    }
    setFormError(null);
    // Para poder preguntar por los costos fijos en el modal, aseguramos tener
    // el dato (costo fijo por unidad) antes de abrirlo.
    if (!suggested && !calc.isPending && valorMayor > 0) calc.mutate();
    setConfirmOpen(true);
  }

  return (
    <Screen scroll>
      <View style={{ gap: spacing.lg }}>
        <Text variant="caption" muted>
          Todos los campos son obligatorios.
        </Text>

        <TextField
          label="Nombre del producto"
          value={nombre}
          onChangeText={setNombre}
        />
        <TextField
          label="Detalles"
          value={detalles}
          onChangeText={setDetalles}
          multiline
          numberOfLines={4}
          inputStyle={{ minHeight: 90, textAlignVertical: "top" }}
        />
        <TextField
          label="Valor Coste"
          value={valorMayorTxt}
          onChangeText={(t) => {
            setValorMayorTxt(formatToCOP(t));
            calc.reset();
            setAddCF(false);
          }}
          keyboardType="numeric"
          placeholder="$"
        />

        {/* Precio sugerido */}
        <Card level={0} style={{ gap: spacing.sm }}>
          <Text weight="bold">Precio sugerido de venta</Text>
          <Text variant="caption" muted>
            Suma tus costos fijos y el % de ganancia. Sin %, se usa el
            configurado en la tienda.
          </Text>
          <View
            style={{
              flexDirection: "row",
              gap: spacing.sm,
              alignItems: "flex-end",
            }}
          >
            <View style={{ flex: 1 }}>
              <TextField
                label="% ganancia"
                value={percent}
                onChangeText={setPercent}
                keyboardType="numeric"
                placeholder="opcional"
              />
            </View>
            <Button
              title="Calcular"
              fullWidth={false}
              loading={calc.isPending}
              disabled={valorMayor <= 0}
              onPress={() => calc.mutate()}
            />
          </View>

          {calc.isError ? (
            <View style={{ gap: spacing.xs }}>
              <Text variant="small" color="danger">
                {calc.error instanceof ApiError
                  ? calc.error.message
                  : "No se pudo calcular."}
              </Text>
              <Link
                href="/myStoreSettings/costsMyStoreDrawer"
                style={{ color: colors.primary }}
              >
                Configurar costos fijos…
              </Link>
            </View>
          ) : null}

          {suggested ? (
            <View style={{ gap: spacing.xs }}>
              <Text variant="small">
                Precio sugerido:{" "}
                <Text variant="small" weight="bold" color="primary">
                  {pesosFormat(suggested.Precio_sugerido_Unidad)}
                </Text>
              </Text>
              <Text variant="small" muted>
                Valor con CF: {pesosFormat(suggested.ValorXmayor_CF)} ·
                Ganancia: {Math.round(suggested.Margen * 100)}%
              </Text>
              <Text variant="caption" muted>
                Antes de crear el producto se te preguntará si quieres sumar los
                costos fijos ({pesosFormat(cfUnidad)}/u.) al Valor Coste.
              </Text>
            </View>
          ) : null}
        </Card>

        <TextField
          label="Valor de venta"
          value={valorTxt}
          onChangeText={(t) => setValorTxt(formatToCOP(t))}
          keyboardType="numeric"
          placeholder="$"
        />
        <Card level={0} style={{ gap: spacing.sm }}>
          <Toggle
            label="Es mercancía de un tercero (consignación)"
            value={esConsignacion}
            onValueChange={(v) => {
              setEsConsignacion(v);
              if (v) setManejaTallas(false);
            }}
          />
          <Text variant="caption" muted>
            No se controla su stock (se vende siempre) ni cuenta en tu
            inventario.
          </Text>
        </Card>

        {!esConsignacion ? (
          <Card level={0}>
            <Toggle
              label="Este producto tiene tallas"
              value={manejaTallas}
              onValueChange={setManejaTallas}
            />
          </Card>
        ) : null}

        {esConsignacion ? null : manejaTallas ? (
          <View style={{ gap: spacing.sm }}>
            <Text variant="small" weight="medium" muted>
              Tallas y stock
            </Text>
            {tallas.map((t, i) => (
              <View
                key={i}
                style={{
                  flexDirection: "row",
                  gap: spacing.sm,
                  alignItems: "center",
                }}
              >
                <View style={{ flex: 1 }}>
                  <TextField
                    value={t.talla}
                    onChangeText={(v) => updateTallaRow(i, { talla: v })}
                    placeholder="Talla (ej. M)"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <TextField
                    value={t.stock}
                    onChangeText={(v) =>
                      updateTallaRow(i, { stock: v.replace(/[^0-9]/g, "") })
                    }
                    keyboardType="numeric"
                    placeholder="Stock"
                  />
                </View>
                {tallas.length > 1 ? (
                  <Pressable
                    onPress={() => removeTallaRow(i)}
                    style={{ padding: spacing.xs }}
                  >
                    <Icon name="close" size={20} color={colors.danger} />
                  </Pressable>
                ) : null}
              </View>
            ))}
            <Button
              title="Agregar talla"
              variant="secondary"
              fullWidth={false}
              left={<Icon name="plus" size={18} color={colors.text} />}
              onPress={addTallaRow}
            />
            <Text variant="caption" muted>
              Stock total: {stockTotalTallas} u.
            </Text>
          </View>
        ) : (
          <TextField
            label="Unidades"
            value={unidadesTxt}
            onChangeText={setUnidadesTxt}
            keyboardType="numeric"
          />
        )}

        {/* Tipo de producto */}
        <View style={{ gap: spacing.xs }}>
          <Text variant="small" weight="medium" muted>
            Tipo de producto
          </Text>
          <Button
            title={tipo ? tipo.tipo_producto : "Seleccionar tipo"}
            variant="secondary"
            right={<Icon name="chevron-down" size={18} color={colors.text} />}
            onPress={() => setPickerOpen(true)}
          />
        </View>

        <DistribuidorField value={distribuidor} onChange={setDistribuidor} />

        <Card level={0}>
          <Toggle
            label="Publicar en el catálogo"
            value={publicar}
            onValueChange={setPublicar}
          />
        </Card>

        <ImagePickerWeb images={images} setImages={setImages} />

        {formError ? (
          <Text color="danger" variant="small">
            {formError}
          </Text>
        ) : null}

        <View style={{ flexDirection: "row", gap: spacing.md }}>
          <Button
            title="Limpiar"
            variant="ghost"
            style={{ flex: 1 }}
            onPress={reset}
          />
          <Button
            title="Crear producto"
            style={{ flex: 2 }}
            onPress={onSubmit}
          />
        </View>
      </View>

      <TypeProductPicker
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={(item) => {
          setTipo(item);
          setPickerOpen(false);
        }}
      />

      <Sheet
        visible={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Confirmar creación"
      >
        <Text muted>{nombre}</Text>
        <Text variant="small" muted>
          {tipo?.tipo_producto} ·{" "}
          {manejaTallas
            ? `${stockTotalTallas} u. (${tallasValidas.length} tallas)`
            : `${unidades} u.`}
        </Text>

        {/* Costos fijos */}
        {calc.isPending ? (
          <Text variant="small" muted>
            Calculando costos fijos…
          </Text>
        ) : calc.isError ? (
          <Text variant="small" muted>
            No se pudieron obtener tus costos fijos; se creará sin sumarlos.{" "}
            <Link
              href="/myStoreSettings/costsMyStoreDrawer"
              style={{ color: colors.primary }}
            >
              Configurar
            </Link>
          </Text>
        ) : suggested ? (
          <View style={{ gap: spacing.xs }}>
            <Toggle
              label="Sumar los costos fijos al Valor Coste"
              value={addCF}
              onValueChange={setAddCF}
            />
            <Text variant="caption" muted>
              Costo fijo por unidad: {pesosFormat(cfUnidad)}
            </Text>
          </View>
        ) : null}

        {/* Importes finales */}
        <View style={{ gap: 2 }}>
          <Text variant="small">
            Valor Coste:{" "}
            <Text variant="small" weight="bold">
              {pesosFormat(costeConCF)}
            </Text>
            {addCF ? (
              <Text variant="small" muted>
                {"  "}({pesosFormat(valorMayor)} +{" "}
                {pesosFormat(valorCostosFijos)} CF)
              </Text>
            ) : null}
          </Text>
          <Text variant="small">
            Valor de venta:{" "}
            <Text variant="small" weight="bold">
              {pesosFormat(valor)}
            </Text>
          </Text>
        </View>

        <Button
          title="Crear producto"
          loading={create.isPending}
          disabled={calc.isPending}
          onPress={() => create.mutate(buildFormData())}
        />
        <Button
          title="Cancelar"
          variant="secondary"
          onPress={() => setConfirmOpen(false)}
        />
      </Sheet>
    </Screen>
  );
}

export default AddProductsColletion;
