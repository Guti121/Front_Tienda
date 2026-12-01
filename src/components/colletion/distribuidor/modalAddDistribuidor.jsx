import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { createDistribuidor } from "../../../api/distribuidores";
import { ApiError } from "../../../api/http";
import { useTheme } from "../../../theme/ThemeProvider";
import { Button, Screen, Text, TextField, useToast } from "../../../ui";

// Alta de distribuidor — mismo patrón que modalAddTypeProduct.jsx, sin
// selector de categoría (no aplica acá). Solo vendedor/empresa son
// obligatorios; celular/dirección/ciudad quedan como respaldo opcional.
export const ModalAddDistribuidor = () => {
  const { spacing } = useTheme();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [nombreVendedor, setNombreVendedor] = useState("");
  const [nombreEmpresa, setNombreEmpresa] = useState("");
  const [celular, setCelular] = useState("");
  const [direccion, setDireccion] = useState("");
  const [ciudad, setCiudad] = useState("");
  const [error, setError] = useState(null);

  const create = useMutation({
    mutationFn: (payload) => createDistribuidor(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["distribuidores"] });
      toast.success("Distribuidor creado");
      if (router.canGoBack()) router.back();
    },
    onError: (err) =>
      setError(
        err instanceof ApiError
          ? err.message
          : "No se pudo crear el distribuidor.",
      ),
  });

  const submit = () => {
    if (!nombreVendedor.trim()) {
      setError("El nombre del vendedor es obligatorio.");
      return;
    }
    if (!nombreEmpresa.trim()) {
      setError("El nombre de la empresa es obligatorio.");
      return;
    }
    setError(null);
    create.mutate({
      nombre_vendedor: nombreVendedor.trim(),
      nombre_empresa: nombreEmpresa.trim(),
      celular: celular.trim(),
      direccion: direccion.trim(),
      ciudad: ciudad.trim(),
    });
  };

  return (
    <Screen scroll>
      <View style={{ gap: spacing.lg }}>
        <Text variant="title" weight="bold">
          Nuevo distribuidor
        </Text>
        <TextField
          label="Nombre del vendedor"
          value={nombreVendedor}
          onChangeText={(t) => {
            setNombreVendedor(t);
            setError(null);
          }}
          placeholder="Ej. Juan Pérez"
        />
        <TextField
          label="Nombre de la empresa"
          value={nombreEmpresa}
          onChangeText={(t) => {
            setNombreEmpresa(t);
            setError(null);
          }}
          placeholder="Ej. Distribuciones XYZ"
        />
        <TextField
          label="Celular (opcional)"
          value={celular}
          onChangeText={setCelular}
          inputMode="tel"
          placeholder="Ej. 3001234567"
        />
        <TextField
          label="Dirección (opcional)"
          value={direccion}
          onChangeText={setDireccion}
        />
        <TextField
          label="Ciudad (opcional)"
          value={ciudad}
          onChangeText={setCiudad}
        />

        {error && (
          <Text variant="small" color="danger">
            {error}
          </Text>
        )}

        <Button title="Crear" onPress={submit} loading={create.isPending} />
      </View>
    </Screen>
  );
};

export default ModalAddDistribuidor;
