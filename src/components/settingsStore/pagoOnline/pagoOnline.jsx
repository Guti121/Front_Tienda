import { useState } from "react";
import { View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSelector } from "react-redux";
import * as WebBrowser from "expo-web-browser";

import {
  retrievePagoOnlineConfig,
  updatePagoOnlineConfig,
  iniciarConexionMercadoPago,
  desconectarMercadoPago,
} from "../../../api/pagoOnline";
import { ApiError } from "../../../api/http";
import { isWeb } from "../../token/localstorage";
import { useTheme } from "../../../theme/ThemeProvider";
import {
  Button,
  Card,
  Icon,
  Loader,
  Screen,
  Text,
  TextField,
  Toggle,
  useToast,
} from "../../../ui";
import { toLocalDateStr } from "../../../utils/date";

const DEEP_LINK_RETORNO = "mystockapp://pago-online";

export default function PagoOnline() {
  const { colors, spacing } = useTheme();
  const toast = useToast();
  const queryClient = useQueryClient();
  const user = useSelector((state) => state.user.user);
  const isCreator = user?.typeUser === "creator";

  const { data, isLoading, isError } = useQuery({
    queryKey: ["pagoOnlineConfig"],
    queryFn: retrievePagoOnlineConfig,
    // En web, "Conectar" abre una pestaña nueva: al volver a esta, se
    // refresca solo (no hay deep link que interceptar como en la app nativa).
    refetchOnWindowFocus: isWeb,
  });

  const [accessToken, setAccessToken] = useState("");
  const [avanzadoAbierto, setAvanzadoAbierto] = useState(false);

  const conectada = Boolean(data?.mercadopago_conectado);
  const requiereReconexion =
    data?.acepta_pago_online === false &&
    !conectada &&
    Boolean(data?.mercadopago_access_token_estado) &&
    data.mercadopago_access_token_estado !== "sin configurar";

  const toggleAceptaPagoOnline = useMutation({
    mutationFn: (value) =>
      updatePagoOnlineConfig({ acepta_pago_online: value }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pagoOnlineConfig"] });
    },
    onError: (err) =>
      toast.error(
        err instanceof ApiError ? err.message : "No se pudo actualizar.",
      ),
  });

  const toggleAceptaContraEntrega = useMutation({
    mutationFn: (value) =>
      updatePagoOnlineConfig({ acepta_contra_entrega: value }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pagoOnlineConfig"] });
    },
    onError: (err) =>
      toast.error(
        err instanceof ApiError ? err.message : "No se pudo actualizar.",
      ),
  });

  const guardarTokenManual = useMutation({
    mutationFn: () =>
      updatePagoOnlineConfig({ mercadopago_access_token: accessToken }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pagoOnlineConfig"] });
      setAccessToken("");
      toast.success("Token guardado");
    },
    onError: (err) =>
      toast.error(
        err instanceof ApiError ? err.message : "No se pudo guardar el token.",
      ),
  });

  const conectar = useMutation({
    mutationFn: async () => {
      const { url } = await iniciarConexionMercadoPago();
      if (isWeb) {
        window.open(url, "_blank");
        return { type: "web" };
      }
      return WebBrowser.openAuthSessionAsync(url, DEEP_LINK_RETORNO);
    },
    onSuccess: (result) => {
      if (result.type === "web") return; // se refresca solo al volver a la pestaña
      if (result.type !== "success") return; // el usuario cerró el navegador sin terminar
      queryClient.invalidateQueries({ queryKey: ["pagoOnlineConfig"] });
      if (result.url?.includes("conectado=1")) {
        toast.success("Cuenta de Mercado Pago conectada");
      } else {
        toast.error("No se pudo conectar la cuenta de Mercado Pago.");
      }
    },
    onError: (err) =>
      toast.error(
        err instanceof ApiError
          ? err.message
          : "No se pudo iniciar la conexión.",
      ),
  });

  const desconectar = useMutation({
    mutationFn: desconectarMercadoPago,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pagoOnlineConfig"] });
      toast.success("Cuenta de Mercado Pago desconectada");
    },
    onError: (err) =>
      toast.error(
        err instanceof ApiError ? err.message : "No se pudo desconectar.",
      ),
  });

  if (isLoading) return <Loader label="Cargando…" />;
  if (isError) {
    return (
      <Screen>
        <Text color="danger" center>
          No se pudo cargar la configuración de pago.
        </Text>
      </Screen>
    );
  }

  return (
    <Screen scroll contentStyle={{ gap: spacing.lg }}>
      <Text variant="body" muted>
        Cada tienda cobra con su PROPIA cuenta de Mercado Pago: la plata del
        cliente entra directo a tu cuenta, nunca pasa por esta app.
      </Text>

      {requiereReconexion ? (
        <Card level={1} style={{ gap: spacing.sm, borderColor: colors.danger }}>
          <Text weight="bold" color="danger">
            Se desconectó tu cuenta de Mercado Pago
          </Text>
          <Text variant="small" muted>
            No se pudo renovar la conexión. Volvé a conectarla para seguir
            aceptando pagos en línea.
          </Text>
        </Card>
      ) : null}

      <Card level={1} style={{ gap: spacing.md }}>
        <Text variant="small" weight="medium" muted>
          Cuenta de Mercado Pago
        </Text>
        {conectada ? (
          <>
            {data.mercadopago_user_id ? (
              <Text variant="small">Cuenta: {data.mercadopago_user_id}</Text>
            ) : null}
            <Text variant="small" muted>
              Modo:{" "}
              {data.mercadopago_live_mode === null
                ? "desconocido"
                : data.mercadopago_live_mode
                  ? "producción"
                  : "prueba"}
            </Text>
            {data.mercadopago_conectado_en ? (
              <Text variant="small" muted>
                Conectada el{" "}
                {toLocalDateStr(new Date(data.mercadopago_conectado_en))}
              </Text>
            ) : null}
          </>
        ) : (
          <Text variant="small" muted>
            {data?.mercadopago_access_token_estado === "sin configurar"
              ? "Todavía no conectaste ninguna cuenta."
              : data?.mercadopago_access_token_estado}
          </Text>
        )}

        {isCreator ? (
          conectada ? (
            <Button
              title="Desconectar"
              variant="danger"
              loading={desconectar.isPending}
              onPress={() => desconectar.mutate()}
            />
          ) : (
            <Button
              title={
                requiereReconexion ? "Reconectar" : "Conectar con Mercado Pago"
              }
              loading={conectar.isPending}
              left={
                <Icon
                  name="link-variant"
                  size={18}
                  color={colors.textOnBrand}
                />
              }
              onPress={() => conectar.mutate()}
            />
          )
        ) : null}
      </Card>

      {isCreator ? (
        <Card level={1} style={{ gap: spacing.md }}>
          <Toggle
            label="Aceptar pagos en línea"
            value={Boolean(data?.acepta_pago_online)}
            onValueChange={(v) => toggleAceptaPagoOnline.mutate(v)}
            disabled={toggleAceptaPagoOnline.isPending}
          />
        </Card>
      ) : null}

      {isCreator ? (
        <Card level={1} style={{ gap: spacing.md }}>
          <Toggle
            label="Aceptar pago contra entrega"
            value={Boolean(data?.acepta_contra_entrega)}
            onValueChange={(v) => toggleAceptaContraEntrega.mutate(v)}
            disabled={toggleAceptaContraEntrega.isPending}
          />
          <Text variant="small" muted>
            No necesita conectar ninguna cuenta — el cliente paga en efectivo
            al recibir, y tu equipo hace el seguimiento desde "Contra
            entrega".
          </Text>
        </Card>
      ) : null}

      {isCreator ? (
        <View style={{ gap: spacing.sm }}>
          <Button
            title={
              avanzadoAbierto
                ? "Ocultar configuración avanzada"
                : "Configuración avanzada"
            }
            variant="secondary"
            left={
              <Icon
                name={avanzadoAbierto ? "chevron-up" : "chevron-down"}
                size={18}
                color={colors.text}
              />
            }
            onPress={() => setAvanzadoAbierto((v) => !v)}
          />
          {avanzadoAbierto ? (
            <Card level={0} style={{ gap: spacing.sm }}>
              <Text variant="small" muted>
                Respaldo: pegar un access token de Mercado Pago a mano, sin
                pasar por el botón de conectar de arriba.
              </Text>
              <TextField
                value={accessToken}
                onChangeText={setAccessToken}
                autoCapitalize="none"
                autoCorrect={false}
                secureTextEntry
                placeholder="Access token de Mercado Pago"
              />
              <Button
                title="Guardar token"
                variant="secondary"
                loading={guardarTokenManual.isPending}
                disabled={!accessToken}
                onPress={() => guardarTokenManual.mutate()}
              />
            </Card>
          ) : null}
        </View>
      ) : null}
    </Screen>
  );
}
