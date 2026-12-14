"use client";

import { useActionState } from "react";

import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";

import NextLink from "@/components/next-link";

import { requestReset, type RequestResetState } from "./actions";

const initialState: RequestResetState = {};

type Props = {
  usuarioInicial: string;
};

export function RequestResetForm({ usuarioInicial }: Props) {
  const [state, formAction, pending] = useActionState(
    requestReset,
    initialState,
  );

  return (
    <Stack component="form" action={formAction} spacing={2.5} noValidate>
      <Alert severity="info">
        La Junta verificará tu identidad antes de entregarte una clave temporal.
        Nunca te pedirá tu contraseña actual.
      </Alert>

      <TextField
        id="usuario"
        name="usuario"
        label="Usuario"
        placeholder="apto11"
        defaultValue={usuarioInicial}
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        required
        fullWidth
      />
      <TextField
        id="nota"
        name="nota"
        label="Datos de contacto o nota (opcional)"
        helperText="Ejemplo: nombre, teléfono o cómo confirmar tu identidad. Máximo 500 caracteres."
        multiline
        minRows={3}
        slotProps={{ htmlInput: { maxLength: 500 } }}
        fullWidth
      />

      {state.error ? <Alert severity="error">{state.error}</Alert> : null}
      {state.success ? <Alert severity="success">{state.success}</Alert> : null}

      <Button type="submit" variant="contained" size="large" disabled={pending} fullWidth>
        {pending ? "Enviando..." : "Solicitar clave temporal"}
      </Button>

      <Button component={NextLink} href="/login" variant="text" size="small">
        Volver al acceso
      </Button>
    </Stack>
  );
}
