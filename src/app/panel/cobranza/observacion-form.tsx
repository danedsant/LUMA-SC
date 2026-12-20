"use client";

import { useActionState, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";

import {
  guardarObservacionPeriodo,
  type ObservacionFormState,
} from "@/app/panel/notas/actions";

const initialState: ObservacionFormState = {};

type Props = {
  periodoId: string;
  observacion: string | null;
};

export function ObservacionForm({ periodoId, observacion }: Props) {
  const [state, formAction, pending] = useActionState(
    guardarObservacionPeriodo,
    initialState,
  );
  const [value, setValue] = useState(observacion ?? "");

  return (
    <Box component="form" action={formAction} noValidate>
      <input type="hidden" name="periodoId" value={periodoId} />
      <Stack spacing={1.5}>
        {state.error ? <Alert severity="error">{state.error}</Alert> : null}
        <TextField
          id="observacion-periodo"
          name="observacion"
          label="Observación general del periodo"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          multiline
          minRows={3}
          fullWidth
          disabled={pending}
          helperText="Exhortos de pago, datos de cuenta y tasa. Máximo 2000 caracteres."
        />
        <Button
          type="submit"
          variant="contained"
          disabled={pending}
          sx={{ alignSelf: "flex-start" }}
        >
          {pending ? "Guardando..." : "Guardar observación"}
        </Button>
      </Stack>
    </Box>
  );
}
