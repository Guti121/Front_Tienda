// Carrito de facturación. Estado en el storage local bajo la clave "arrayCar"
// (misma clave y forma de item que antes, para no romper modalBarCode.jsx):
//   { producto: <id>, nombrePro: <string>, cantidad: <n>, valorPro: <number>,
//     descuentoPct?: <number>, talla?: <id>, tallaNombre?: <string> }
// `descuentoPct` es el % de promo del producto al momento de agregarlo al
// carrito: solo sirve de preview en ModalCar, el backend vuelve a resolver la
// promo vigente real al facturar (nunca se manda en el POST).
// `talla`/`tallaNombre`: si el producto maneja tallas, cuál se eligió. Dos
// tallas del mismo producto son líneas de carrito DISTINTAS (ver lineKey).
import { useCallback, useEffect, useState } from "react";
import { useFocusEffect } from "expo-router";

import Storage from "../components/token/localstorage";

const KEY = "arrayCar";

const lineKey = (item) => `${item.producto}:${item.talla ?? ""}`;

export async function readCart() {
  try {
    const raw = await Storage.getItem(KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export async function writeCart(items) {
  await Storage.setItem(KEY, JSON.stringify(items));
}

// Agrega (o suma cantidad si el producto/talla ya está en el carrito).
export async function addToCart(
  {
    producto,
    nombrePro,
    valorPro,
    descuentoPct = 0,
    talla = null,
    tallaNombre = null,
  },
  cantidad = 1,
) {
  const items = await readCart();
  const nuevo = {
    producto,
    nombrePro,
    valorPro,
    descuentoPct,
    talla,
    tallaNombre,
    cantidad,
  };
  const i = items.findIndex((it) => lineKey(it) === lineKey(nuevo));
  if (i >= 0) {
    items[i] = { ...items[i], cantidad: items[i].cantidad + cantidad };
  } else {
    items.push(nuevo);
  }
  await writeCart(items);
  return items;
}

export const cartCount = (items) =>
  items.reduce((acc, it) => acc + it.cantidad, 0);

// Preview con el % de promo capturado al agregar (no incluye overrides ni el
// descuento general de la venta: esos solo existen en el estado de ModalCar).
export const cartTotal = (items) =>
  items.reduce((acc, it) => {
    const pct = Number(it.descuentoPct || 0);
    const precio = Number(it.valorPro || 0) * (1 - pct / 100);
    return acc + it.cantidad * precio;
  }, 0);

export function useCart() {
  const [items, setItems] = useState([]);

  const reload = useCallback(async () => {
    setItems(await readCart());
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  // Al volver a enfocar la pantalla (p. ej. tras escanear un código) se recarga.
  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  const persist = useCallback(async (next) => {
    setItems(next);
    await writeCart(next);
  }, []);

  const add = useCallback(async (product, qty = 1) => {
    const next = await addToCart(product, qty);
    setItems(next);
  }, []);

  const setQty = useCallback(
    (producto, talla, qty) =>
      persist(
        items.map((it) =>
          lineKey(it) === lineKey({ producto, talla })
            ? { ...it, cantidad: Math.max(1, qty) }
            : it,
        ),
      ),
    [items, persist],
  );

  const remove = useCallback(
    (producto, talla) =>
      persist(
        items.filter((it) => lineKey(it) !== lineKey({ producto, talla })),
      ),
    [items, persist],
  );

  const clear = useCallback(() => persist([]), [persist]);

  return {
    items,
    count: cartCount(items),
    total: cartTotal(items),
    reload,
    add,
    setQty,
    remove,
    clear,
  };
}

export default useCart;
