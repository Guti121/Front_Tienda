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

const EMPTY = {
  acepta_pago_online: false,
  epayco_public_key: "",
  epayco_p_cust_id_cliente: "",
  epayco_p_key: "",
  epayco_test_mode: true,
};
// La llave privada NUNCA se precarga (el backend no la devuelve) — es su
// propio campo, separado del resto del form.
const CAMPOS_TEXTO_BOOL = Object.keys(EMPTY);

const seedFrom = (data) =>
  Object.fromEntries(CAMPOS_TEXTO_BOOL.map((k) => [k, data?.[k] ?? EMPTY[k]]));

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

  const [form, setForm] = useState(EMPTY);
  const [privateKey, setPrivateKey] = useState("");
  const [editable, setEditable] = useState(false);

  useEffect(() => {
    if (data) setForm(seedFrom(data));
  }, [data]);

  const dirty =
    CAMPOS_TEXTO_BOOL.some(
      (k) => (form[k] ?? EMPTY[k]) !== (data?.[k] ?? EMPTY[k]),
    ) || Boolean(privateKey);

  const set = (patch) => setForm((p) => ({ ...p, ...patch }));

  const save = useMutation({
    mutationFn: () => {
      const patch = {};
      CAMPOS_TEXTO_BOOL.forEach((k) => {
        if ((form[k] ?? EMPTY[k]) !== (data?.[k] ?? EMPTY[k]))
          patch[k] = form[k];
      });
      if (privateKey) patch.epayco_private_key = privateKey;
      return updatePagoOnlineConfig(patch);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pagoOnlineConfig"] });
      setEditable(false);
      setPrivateKey("");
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
        Cada tienda cobra con su PROPIA cuenta de ePayco: la plata del cliente
        entra directo a tu cuenta, nunca pasa por esta app.
      </Text>

      <Card level={1} style={{ gap: spacing.md }}>
        <Toggle
          label="Aceptar pagos en línea"
          value={form.acepta_pago_online}
          onValueChange={(v) => editable && set({ acepta_pago_online: v })}
          disabled={!editable}
        />
        <Toggle
          label="Modo de pruebas (sandbox)"
          value={form.epayco_test_mode}
          onValueChange={(v) => editable && set({ epayco_test_mode: v })}
          disabled={!editable}
        />
      </Card>

      <Card level={0} style={{ gap: spacing.md }}>
        <Text variant="small" weight="medium" muted>
          Credenciales de ePayco
        </Text>
        <TextField
          label="Llave pública (Public key)"
          value={form.epayco_public_key}
          onChangeText={(v) => set({ epayco_public_key: v })}
          editable={editable}
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="pub_..."
        />
        <TextField
          label="ID de cliente (p_cust_id_cliente)"
          value={form.epayco_p_cust_id_cliente}
          onChangeText={(v) => set({ epayco_p_cust_id_cliente: v })}
          editable={editable}
          autoCapitalize="none"
          autoCorrect={false}
        />
        <TextField
          label="Firma de integridad (P-Key)"
          value={form.epayco_p_key}
          onChangeText={(v) => set({ epayco_p_key: v })}
          editable={editable}
          autoCapitalize="none"
          autoCorrect={false}
          secureTextEntry
        />
        <View style={{ gap: spacing.xs }}>
          <Text variant="small" weight="medium" muted>
            Llave privada
          </Text>
          <Text variant="caption" style={{ color: colors.textFaint }}>
            {data?.epayco_private_key_estado}
          </Text>
          {editable ? (
            <TextField
              value={privateKey}
              onChangeText={setPrivateKey}
              editable={editable}
              autoCapitalize="none"
              autoCorrect={false}
              secureTextEntry
              placeholder="Pegar una llave nueva para reemplazarla"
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
                  setPrivateKey("");
                  if (data) setForm(seedFrom(data));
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
