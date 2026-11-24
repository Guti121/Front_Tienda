import { useEffect, useMemo, useState } from "react";
import { View } from "react-native";

import {
  printLabels,
  LABEL_HEIGHT_MM,
  LABEL_WIDTH_MM,
  MAX_COPIES,
  MAX_TOTAL,
} from "../../../features/products/barcodeLabels";
import { Button, Sheet, Stepper, Text, Toggle, useToast } from "../../../ui";

const clamp = (n) => Math.min(MAX_COPIES, Math.max(1, Math.floor(n) || 1));

/**
 * Hoja para imprimir etiquetas de uno o varios productos.
 * `items`: [{ id, nombre, valor, code, stock }]. Los que no tienen `code` se
 * omiten (avisando cuántos).
 */
export default function LabelPrintSheet({ visible, onClose, items = [] }) {
  const toast = useToast();

  const [showPrice, setShowPrice] = useState(true);
  const [showName, setShowName] = useState(false);
  const [perStock, setPerStock] = useState(true); // una etiqueta por unidad
  const [fixedCopies, setFixedCopies] = useState(1);
  const [printing, setPrinting] = useState(false);

  const multiple = items.length > 1;
  const printable = useMemo(() => items.filter((i) => i.code), [items]);
  const skipped = items.length - printable.length;

  // Con un solo producto: un stepper de copias que siempre arranca en 1
  // (antes arrancaba en el stock disponible, que no es lo que se quiere
  // imprimir normalmente).
  const single = items.length === 1 ? items[0] : null;
  const singleId = single?.id;
  useEffect(() => {
    if (visible && singleId != null) {
      setFixedCopies(1);
    }
  }, [visible, singleId]);

  const copiesFor = (item) =>
    multiple && perStock ? clamp(Number(item.stock) || 1) : fixedCopies;

  const total = printable.reduce((n, i) => n + copiesFor(i), 0);

  const onPrint = async () => {
    setPrinting(true);
    try {
      await printLabels(
        printable.map((i) => ({
          nombre: i.nombre,
          valor: i.valor,
          code: i.code,
          barcodeImageUrl: i.barcodeImageUrl,
          copies: copiesFor(i),
        })),
        { showPrice, showName },
      );
      onClose();
    } catch (err) {
      toast.error(err?.message || "No se pudieron generar las etiquetas.");
    } finally {
      setPrinting(false);
    }
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="Imprimir etiquetas">
      <Text muted variant="small">
        Sticker de {LABEL_WIDTH_MM} x {LABEL_HEIGHT_MM}mm (tamaño fijo, el
        código de barras sale más claro a este alto).
      </Text>

      {multiple ? (
        <Toggle
          label="Una etiqueta por unidad en stock"
          value={perStock}
          onValueChange={setPerStock}
        />
      ) : null}
      {!multiple || !perStock ? (
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <Text muted>{multiple ? "Copias de cada uno" : "Copias"}</Text>
          <Stepper
            value={fixedCopies}
            onChange={setFixedCopies}
            min={1}
            max={MAX_COPIES}
          />
        </View>
      ) : null}

      <Toggle
        label="Mostrar el precio"
        value={showPrice}
        onValueChange={setShowPrice}
      />
      <Toggle
        label="Mostrar el nombre del producto"
        value={showName}
        onValueChange={setShowName}
      />
      <Text variant="caption" muted>
        Sin el nombre, el código de barras sale más grande (más fácil de
        escanear).
      </Text>

      <Text muted variant="small">
        {multiple
          ? `${printable.length} producto${printable.length === 1 ? "" : "s"}, ${total} etiqueta${total === 1 ? "" : "s"} en total.`
          : `${total} etiqueta${total === 1 ? "" : "s"}.`}
        {total > MAX_TOTAL ? ` El máximo por impresión es ${MAX_TOTAL}.` : ""}
      </Text>
      {skipped > 0 ? (
        <Text color="danger" variant="small">
          {skipped === 1
            ? "1 producto no tiene código de barras generado y se omitirá."
            : `${skipped} productos no tienen código de barras generado y se omitirán.`}
        </Text>
      ) : null}

      <Button
        title="Imprimir"
        loading={printing}
        disabled={printable.length === 0 || total > MAX_TOTAL}
        onPress={onPrint}
      />
    </Sheet>
  );
}
