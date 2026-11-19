import { useEffect, useState } from "react";
import { View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSelector } from "react-redux";

import {
  retrievePagoOnlineConfig,
  updatePagoOnlineConfig,
} from "../../../api/pagoOnline";
import { ApiError } from "../../../api/http";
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

export default function PagoOnline() {
  const { colors, spacing } = useTheme();
  const toast = useToast();
  const queryClient = useQueryClient();
  const user = useSelector((state) => state.user.user);
  const isCreator = user?.typeUser === "creator";

  const { data, isLoading, isError } = useQuery({
    queryKey: ["pagoOnlineConfig"],
    queryFn: retrievePagoOnlineConfig,
  });

  const [aceptaPagoOnline, setAceptaPagoOnline] = useState(false);
  const [accessToken, setAccessToken] = useState("");
  const [editable, setEditable] = useState(false);

  useEffect(() => {
    if (data) setAceptaPagoOnline(data.acepta_pago_online ?? false);
  }, [data]);

  const dirty =
    aceptaPagoOnline !== (data?.acepta_pago_online ?? false) ||
    Boolean(accessToken);

  const save = useMutation({
    mutationFn: () => {
      const patch = {};
      if (aceptaPagoOnline !== (data?.acepta_pago_online ?? false)) {
        patch.acepta_pago_online = aceptaPagoOnline;
      }
      if (accessToken) patch.mercadopago_access_token = accessToken;
      return updatePagoOnlineConfig(patch);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pagoOnlineConfig"] });
      setEditable(false);
      setAccessToken("");
      toast.success("Pago en línea actualizado");
    },
    onError: (err) =>
      toast.error(
        err instanceof ApiError ? err.message : "No se pudo actualizar.",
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

      <Card level={1} style={{ gap: spacing.md }}>
        <Toggle
          label="Aceptar pagos en línea"
          value={aceptaPagoOnline}
          onValueChange={(v) => editable && setAceptaPagoOnline(v)}
          disabled={!editable}
        />
      </Card>

      <Card level={0} style={{ gap: spacing.md }}>
        <Text variant="small" weight="medium" muted>
          Credenciales de Mercado Pago
        </Text>
        <View style={{ gap: spacing.xs }}>
          <Text variant="small" weight="medium" muted>
            Access Token
          </Text>
          <Text variant="caption" style={{ color: colors.textFaint }}>
            {data?.mercadopago_access_token_estado}
          </Text>
          {editable ? (
            <TextField
              value={accessToken}
              onChangeText={setAccessToken}
              editable={editable}
              autoCapitalize="none"
              autoCorrect={false}
              secureTextEntry
              placeholder="Pegar un access token nuevo para reemplazarlo"
            />
          ) : null}
        </View>
      </Card>

      {isCreator ? (
        <View style={{ gap: spacing.md }}>
          {editable ? (
            <>
              <Button
                title="Guardar cambios"
                loading={save.isPending}
                disabled={!dirty}
                onPress={() => save.mutate()}
              />
              <Button
                title="Cancelar"
                variant="secondary"
                onPress={() => {
                  setEditable(false);
                  setAccessToken("");
                  if (data)
                    setAceptaPagoOnline(data.acepta_pago_online ?? false);
                }}
              />
            </>
          ) : (
            <Button
              title="Editar"
              variant="secondary"
              left={
                <Icon name="pencil-outline" size={18} color={colors.text} />
              }
              onPress={() => setEditable(true)}
            />
          )}
        </View>
      ) : null}
    </Screen>
  );
}
