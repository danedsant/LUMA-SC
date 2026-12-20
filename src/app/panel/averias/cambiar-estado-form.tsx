"use client";

import { useActionState, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";

import {
  CATEGORIA_INCIDENCIA_LABELS,
  ESTADO_INCIDENCIA_LABELS,
  ESTADO_INCIDENCIA_OPTIONS,
  SIGUIENTE_ESTADO,
  type EstadoIncidencia,
  type IncidenciaRow,
} from "@/lib/incidencias";

import {
  cambiarEstadoIncidencia,
  type EstadoIncidenciaFormState,
} from "./actions";

const initialState: EstadoIncidenciaFormState = {};

type Props = {
  open: boolean;
  onClose: () => void;
  incidencia: IncidenciaRow;
};

export function CambiarEstadoFormDialog({ open, onClose, incidencia }: Props) {
  const [state, formAction, pending] = useActionState(
    cambiarEstadoIncidencia,
    initialState,
  );
  const [estado, setEstado] = useState<EstadoIncidencia>(
    SIGUIENTE_ESTADO[incidencia.estado] ?? incidencia.estado,
  );
  const [asignadoA, setAsignadoA] = useState(incidencia.asignado_a ?? "");
  const [observacion, setObservacion] = useState("");

  const canSubmit = Boolean(!pending && estado);

  return (
    <Dialog
      open={open}
      onClose={pending ? undefined : onClose}
      maxWidth="sm"
      fullWidth
    >
      <Box
        component="form"
        action={formAction}
        noValidate
        onSubmit={(event) => {
          if (!canSubmit) event.preventDefault();
        }}
      >
        <DialogTitle>Actualizar avería</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {state.error ? <Alert severity="error">{state.error}</Alert> : null}
            <input
              type="hidden"
              name="incidenciaId"
              value={incidencia.id}
            />
            <Alert severity="info">
              {CATEGORIA_INCIDENCIA_LABELS[incidencia.categoria ?? ""] ??
                incidencia.categoria ??
                "Avería"}{" "}
              · Estado actual:{" "}
              {ESTADO_INCIDENCIA_LABELS[incidencia.estado] ?? incidencia.estado}
            </Alert>
            <TextField
              name="estado"
              label="Nuevo estado"
              select
              value={estado}
              onChange={(event) =>
                setEstado(event.target.value as EstadoIncidencia)
              }
              required
              fullWidth
              disabled={pending}
            >
              {ESTADO_INCIDENCIA_OPTIONS.map((opcion) => (
                <MenuItem key={opcion.value} value={opcion.value}>
                  {opcion.label}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              name="asignadoA"
              label="Responsable / proveedor"
              value={asignadoA}
              onChange={(event) => setAsignadoA(event.target.value)}
              fullWidth
              disabled={pending}
              helperText="Opcional. Déjalo vacío para quitar el responsable."
            />
            <TextField
              name="observacion"
              label="Observación"
              value={observacion}
              onChange={(event) => setObservacion(event.target.value)}
              multiline
              minRows={2}
              fullWidth
              disabled={pending}
              helperText="Se guarda en el historial de la avería."
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={pending}>
            Cancelar
          </Button>
          <Button type="submit" variant="contained" disabled={!canSubmit}>
            {pending ? "Guardando..." : "Guardar"}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}
