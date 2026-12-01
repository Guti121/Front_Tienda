import { useState } from "react";
import { View } from "react-native";
import { useSelector } from "react-redux";
import { router } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Print from "expo-print";

import {
  retrieveInvoice,
  deleteInvoice,
  crearDevolucion,
} from "../../api/billing";
import { paymentMethodLabel } from "../../constants/payments";
import { ApiError } from "../../api/http";
import { isWeb } from "../token/localstorage";
import { useTheme } from "../../theme/ThemeProvider";
import {
  Badge,
  Button,
  Card,
  Divider,
  Icon,
  Loader,
  Screen,
  Sheet,
  Stepper,
  Text,
  TextField,
  Toggle,
  useToast,
} from "../../ui";
import { pesosFormat } from "../icons/functionFormat";
import { toLocalDateStr } from "../../utils/date";

function facturaHtml(f, id) {
  const rows = (f.detalles ?? [])
    .map((it, i) => {
      const pct = Number(it.descuento_porcentaje || 0);
      const cantidad = pct > 0 ? `${it.cantidad} (-${pct}%)` : it.cantidad;
      const ref = it.numero_producto ? ` (Ref. #${it.numero_producto})` : "";
      return (
        `<tr><td>${i + 1}</td><td>${it.nombre_producto}${ref}</td><td>${cantidad}</td>` +
        `<td>${pesosFormat(it.valor_und)}</td><td>${it.subtotal_cop}</td></tr>`
      );
    })
    .join("");
  const descuentoGeneral = Number(f.descuento_porcentaje || 0);
  return `<html><body style="font-family:Arial,sans-serif">
    <h2 style="text-align:center;text-transform:uppercase">${f.tienda_nombre ?? ""}</h2>
    ${f.tienda_nit ? `<p style="text-align:center">NIT: ${f.tienda_nit}</p>` : ""}
    <h3 style="text-align:center">Factura #${id}</h3>
    <p style="text-align:center">Vendedor: ${f.creado_por_full_name ?? ""}</p>
    <p style="text-align:center">Método de pago: ${paymentMethodLabel(f.metodo_pago)}</p>
    <table border="1" style="width:100%;border-collapse:collapse">
      <thead><tr><th>#</th><th>Producto</th><th>Cantidad</th><th>Valor unitario</th><th>Subtotal</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
    <p style="text-align:right">Subtotal: ${f.subtotal_cop ?? ""}</p>
    ${descuentoGeneral > 0 ? `<p style="text-align:right">Descuento general: -${descuentoGeneral}%</p>` : ""}
    <h3 style="text-align:right">Total: ${f.total_cop ?? ""}</h3>
  </body></html>`;
}

// 58mm = ancho estándar de rollo térmico de tickets. `width`/`height` de
// Print.printAsync son px a 72 PPI (nativo); en web el ancho lo pone
// `@page { size: 58mm auto }`, que el diálogo de impresión del navegador
// respeta directo — por eso el mismo HTML sirve para los dos casos.
const TICKET_58MM_PX_WIDTH = 164; // 58mm * 72 / 25.4

function ticketHtml58mm(f, id) {
  const fecha = f.fecha ? new Date(f.fecha) : null;
  const descuentoGeneral = Number(f.descuento_porcentaje || 0);
  const items = (f.detalles ?? [])
    .map((it) => {
      const pct = Number(it.descuento_porcentaje || 0);
      const talla = it.talla_nombre ? ` · Talla ${it.talla_nombre}` : "";
      const ref = it.numero_producto ? ` · Ref. #${it.numero_producto}` : "";
      return `
        <div class="item-nombre">${it.nombre_producto}${talla}${ref}</div>
        <div class="row">
          <span>${it.cantidad} x ${pesosFormat(it.valor_und)}${pct > 0 ? ` (-${pct}%)` : ""}</span>
          <span>${it.subtotal_cop}</span>
        </div>`;
    })
    .join("");

  return `<html><head><meta charset="utf-8"><style>
    @page { size: 58mm auto; margin: 2mm; }
    * { box-sizing: border-box; }
    body {
      font-family: 'Courier New', monospace;
      font-size: 12px;
      font-weight: bold;
      width: 54mm;
      margin: 0 auto;
    }
    p { margin: 2px 0; }
    .center { text-align: center; }
    .bold { font-weight: bold; }
    .linea { border-top: 1px dashed #000; margin: 6px 0; }
    .row { display: flex; justify-content: space-between; gap: 4px; }
    .item-nombre { font-weight: bold; margin-top: 4px; }
    .total { font-size: 13px; }
  </style></head>
  <body>
    <p class="center bold" style="text-transform:uppercase;font-size:13px">${f.tienda_nombre ?? ""}</p>
    ${f.tienda_nit ? `<p class="center">NIT: ${f.tienda_nit}</p>` : ""}
    <p class="center">Factura #${id}</p>
    ${fecha ? `<p class="center">${toLocalDateStr(fecha)} ${fecha.toTimeString().split(" ")[0]}</p>` : ""}
    <p class="center">${f.creado_por_full_name ?? ""}</p>
    <p class="center">${paymentMethodLabel(f.metodo_pago)}</p>
    <div class="linea"></div>
    ${items}
    <div class="linea"></div>
    <div class="row"><span>Subtotal</span><span>${f.subtotal_cop ?? ""}</span></div>
    ${descuentoGeneral > 0 ? `<div class="row"><span>Descuento</span><span>-${descuentoGeneral}%</span></div>` : ""}
    <div class="row bold total"><span>TOTAL</span><span>${f.total_cop ?? ""}</span></div>
    <p class="center" style="margin-top:10px">¡Gracias por su compra!</p>
  </body></html>`;
}

export function BillGenerateDetail({ id }) {
  const { colors, spacing } = useTheme();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [devolverSheet, setDevolverSheet] = useState(false);
  const [cantidadesDevolver, setCantidadesDevolver] = useState({}); // { [detalleId]: cantidad }
  const [motivoDevolucion, setMotivoDevolucion] = useState("");
  const [reembolsarEfectivo, setReembolsarEfectivo] = useState(false);
  // El backend solo deja eliminar facturas al propietario y al administrador.
  const tipo = useSelector((state) => state.user.user?.typeUser);
  const puedeEliminarPorRol = tipo === "creator" || tipo === "admin";

  const { data, isLoading, isError } = useQuery({
    queryKey: ["invoice", id],
    queryFn: () => retrieveInvoice(id),
    enabled: !!id,
  });

  const tieneDevoluciones = (data?.devoluciones?.length ?? 0) > 0;
  // Viene de un pedido en línea (ver crear_factura_desde_pedido en el
  // backend) — el servidor la bloquea de todas formas, pero no tiene caso
  // mostrar un botón que siempre va a dar error. Para eso están "Devolver" y
  // resolver el pedido desde Pedidos.
  const esDePedidoOnline = data?.metodo_pago === "mercadopago";
  const puedeEliminar = puedeEliminarPorRol && !esDePedidoOnline;

  const abrirDevolverSheet = () => {
    setCantidadesDevolver({});
    setMotivoDevolucion("");
    setReembolsarEfectivo(data?.metodo_pago === "efectivo");
    setDevolverSheet(true);
  };

  const devolver = useMutation({
    mutationFn: () => {
      const detalles = Object.entries(cantidadesDevolver)
        .filter(([, cantidad]) => cantidad > 0)
        .map(([factura_detalle, cantidad]) => ({
          factura_detalle: Number(factura_detalle),
          cantidad,
        }));
      return crearDevolucion(id, detalles, {
        motivo: motivoDevolucion,
        reembolsarEfectivo,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["invoice", id] });
      setDevolverSheet(false);
      toast.success("Devolución registrada y stock repuesto");
    },
    onError: (err) => {
      toast.error(
        err instanceof ApiError
          ? err.message
          : "No se pudo registrar la devolución.",
      );
    },
  });

  const del = useMutation({
    mutationFn: () => deleteInvoice(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
      setConfirmDelete(false);
      toast.success("Factura eliminada y stock repuesto");
      setTimeout(() => router.back(), 500);
    },
    onError: (err) => {
      setConfirmDelete(false);
      toast.error(
        err instanceof ApiError ? err.message : "No se pudo eliminar.",
      );
    },
  });

  const imprimir = async () => {
    const html = facturaHtml(data, id);
    if (isWeb) {
      const w = window.open("", "_blank");
      if (!w) return toast.error("No se pudo abrir la ventana de impresión.");
      w.document.write(html);
      w.document.close();
      w.focus();
      w.print();
    } else {
      await Print.printAsync({ html });
    }
  };

  const imprimirTicket58mm = async () => {
    const html = ticketHtml58mm(data, id);
    if (isWeb) {
      const w = window.open("", "_blank");
      if (!w) return toast.error("No se pudo abrir la ventana de impresión.");
      w.document.write(html);
      w.document.close();
      w.focus();
      w.print();
    } else {
      // Alto generoso (no hay "tamaño de hoja" real en un rollo continuo):
      // el driver de la impresora corta al terminar el contenido real.
      const lineas = 10 + (data.detalles?.length ?? 0) * 2;
      await Print.printAsync({
        html,
        width: TICKET_58MM_PX_WIDTH,
        height: Math.max(400, lineas * 20 + 100),
      });
    }
  };

  if (isLoading) return <Loader label="Cargando factura…" />;
  if (isError || !data) {
    return (
      <Screen>
        <Text color="danger" center>
          No se encontró la factura #{id}.
        </Text>
      </Screen>
    );
  }

  const d = data.fecha ? new Date(data.fecha) : null;

  return (
    <Screen scroll>
      <View style={{ gap: spacing.lg }}>
        <Card level={1}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <Text variant="title" weight="bold">
              Factura #{id}
            </Text>
            {data.anulada ? <Badge label="Anulada" tone="danger" /> : null}
          </View>
          <Text muted style={{ textTransform: "uppercase" }}>
            {data.tienda_nombre}
          </Text>
          {data.tienda_nit ? (
            <Text variant="small" muted>
              NIT: {data.tienda_nit}
            </Text>
          ) : null}
          <Text variant="small" muted>
            {data.creado_por_full_name}
          </Text>
          <Text variant="small" muted>
            Método de pago: {paymentMethodLabel(data.metodo_pago)}
          </Text>
          {d ? (
            <Text variant="small" muted>
              {toLocalDateStr(d)} · {d.toTimeString().split(" ")[0]}
            </Text>
          ) : null}
        </Card>

        <Card level={0} padded={false}>
          {(data.detalles ?? []).map((it, i) => {
            const pct = Number(it.descuento_porcentaje || 0);
            return (
              <View key={it.id ?? i}>
                {i > 0 ? <Divider /> : null}
                <View style={{ padding: spacing.md, gap: spacing.xxs }}>
                  <Text weight="medium">{it.nombre_producto}</Text>
                  {it.numero_producto ? (
                    <Text variant="small" muted>
                      Ref. #{it.numero_producto}
                    </Text>
                  ) : null}
                  <View
                    style={{
                      flexDirection: "row",
                      justifyContent: "space-between",
                    }}
                  >
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: spacing.xs,
                      }}
                    >
                      <Text variant="small" muted>
                        {it.cantidad} × {pesosFormat(it.valor_und)}
                      </Text>
                      {pct > 0 ? (
                        <Text variant="small" color="danger">
                          -{pct}%
                        </Text>
                      ) : null}
                    </View>
                    <Text variant="small" weight="bold">
                      {it.subtotal_cop}
                    </Text>
                  </View>
                  {Number(it.devuelta_cantidad || 0) > 0 ? (
                    <Text variant="caption" color="danger">
                      Devuelto: {it.devuelta_cantidad} u.
                    </Text>
                  ) : null}
                </View>
              </View>
            );
          })}
        </Card>

        <Card level={1}>
          {Number(data.descuento_porcentaje || 0) > 0 ? (
            <>
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                }}
              >
                <Text muted>Subtotal</Text>
                <Text>{data.subtotal_cop}</Text>
              </View>
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                }}
              >
                <Text muted>Descuento general</Text>
                <Text color="danger">
                  -{Number(data.descuento_porcentaje)}%
                </Text>
              </View>
              <Divider />
            </>
          ) : null}
          <View
            style={{ flexDirection: "row", justifyContent: "space-between" }}
          >
            <Text weight="bold">Total pagado</Text>
            <Text variant="title" weight="bold" color="primary">
              {data.total_cop}
            </Text>
          </View>
        </Card>

        <View style={{ flexDirection: "row", gap: spacing.md }}>
          {puedeEliminar && !tieneDevoluciones ? (
            <Button
              title="Eliminar"
              variant="danger"
              style={{ flex: 1 }}
              left={
                <Icon
                  name="trash-can-outline"
                  size={18}
                  color={colors.textOnBrand}
                />
              }
              onPress={() => setConfirmDelete(true)}
            />
          ) : null}
          <Button
            title="Imprimir / compartir"
            style={{ flex: puedeEliminar && !tieneDevoluciones ? 2 : 1 }}
            left={
              <Icon
                name="printer-outline"
                size={18}
                color={colors.textOnBrand}
              />
            }
            onPress={imprimir}
          />
        </View>
        {puedeEliminar && tieneDevoluciones ? (
          <Text variant="caption" muted>
            Esta factura tiene devoluciones registradas; no se puede eliminar
            completa.
          </Text>
        ) : null}

        {!data.anulada ? (
          <Button
            title="Devolver"
            variant="secondary"
            left={<Icon name="undo" size={18} color={colors.text} />}
            onPress={abrirDevolverSheet}
          />
        ) : (
          <Text variant="caption" muted>
            Esta factura fue anulada (se reembolsó sin entregar el producto) —
            no hay nada que devolver.
          </Text>
        )}

        <Button
          title="Imprimir ticket (58mm)"
          variant="secondary"
          left={<Icon name="receipt" size={18} color={colors.text} />}
          onPress={imprimirTicket58mm}
        />
      </View>

      <Sheet
        visible={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Eliminar factura"
      >
        <Text muted>
          Se eliminará la factura #{id} completa y se repondrá el stock de sus
          productos. Para devolver solo algunos productos, usá "Devolver" en vez
          de esto.
        </Text>
        <Button
          title="Sí, eliminar"
          variant="danger"
          loading={del.isPending}
          onPress={() => del.mutate()}
        />
        <Button
          title="Cancelar"
          variant="secondary"
          onPress={() => setConfirmDelete(false)}
        />
      </Sheet>

      <Sheet
        visible={devolverSheet}
        onClose={() => setDevolverSheet(false)}
        title="Devolver productos"
      >
        {(data.detalles ?? []).map((it) => {
          const disponible = it.cantidad - Number(it.devuelta_cantidad || 0);
          if (disponible <= 0) return null;
          const cantidad = cantidadesDevolver[it.id] || 0;
          return (
            <View
              key={it.id}
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                paddingVertical: spacing.xs,
              }}
            >
              <View style={{ flex: 1 }}>
                <Text>{it.nombre_producto}</Text>
                {it.numero_producto ? (
                  <Text variant="caption" muted>
                    Ref. #{it.numero_producto}
                  </Text>
                ) : null}
                <Text variant="caption" muted>
                  Disponible para devolver: {disponible} u.
                </Text>
              </View>
              <Stepper
                value={cantidad}
                min={0}
                max={disponible}
                onChange={(v) =>
                  setCantidadesDevolver((prev) => ({ ...prev, [it.id]: v }))
                }
              />
            </View>
          );
        })}

        <TextField
          label="Motivo (opcional)"
          value={motivoDevolucion}
          onChangeText={setMotivoDevolucion}
          placeholder="Ej. talla equivocada"
        />

        {data.metodo_pago === "efectivo" ? (
          <Toggle
            label="Reembolsar en efectivo"
            value={reembolsarEfectivo}
            onValueChange={setReembolsarEfectivo}
          />
        ) : null}

        <Button
          title="Confirmar devolución"
          loading={devolver.isPending}
          disabled={!Object.values(cantidadesDevolver).some((c) => c > 0)}
          onPress={() => devolver.mutate()}
        />
        <Button
          title="Cancelar"
          variant="secondary"
          onPress={() => setDevolverSheet(false)}
        />
      </Sheet>
    </Screen>
  );
}

export default BillGenerateDetail;
