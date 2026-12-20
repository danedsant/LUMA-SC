"use client";

import { useActionState, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import FormControlLabel from "@mui/material/FormControlLabel";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";

import { formatPeriodo } from "@/lib/cobranza";
import type {
  AptoNotaOpcion,
  NotaConContexto,
  PeriodoNotaOpcion,
} from "@/lib/notas";

import { guardarNota, type NotaFormState } from "./actions";

const initialState: NotaFormState = {};

type Props = {
  open: boolean;
  onClose: () => void;
  initial: NotaConContexto | null;
  aptos: AptoNotaOpcion[];
  periodos: PeriodoNotaOpcion[];
};

export function NotaFormDialog({
  open,
  onClose,
  initial,
  aptos,
  periodos,
}: Props) {
  const [state, formAction, pending] = useActionState(
    guardarNota,
    initialState,
  );
  const [aptoId, setAptoId] = useState(initial?.apto_id ?? "");
  const [periodoId, setPeriodoId] = useState(initial?.periodo_id ?? "");
  const [nota, setNota] = useState(initial?.nota ?? "");
  const [visibleVecino, setVisibleVecino] = useState(
    initial?.visible_vecino ?? false,
  );

  const canSubmit = Boolean(!pending && aptoId !== "" && nota.trim() !== "");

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
        <DialogTitle>{initial ? "Editar nota" : "Nueva nota"}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {state.error ? <Alert severity="error">{state.error}</Alert> : null}
            {initial ? (
              <input type="hidden" name="id" value={initial.id} />
            ) : null}
            <TextField
              name="aptoId"
              label="Apartamento"
              select
              value={aptoId}
              onChange={(event) => setAptoId(event.target.value)}
              required
              fullWidth
              disabled={pending}
            >
              {aptos.map((apto) => (
                <MenuItem key={apto.id} value={apto.id}>
                  {apto.codigo}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              name="periodoId"
              label="Periodo"
              select
              value={periodoId}
              onChange={(event) => setPeriodoId(event.target.value)}
              fullWidth
              disabled={pending}
              helperText="Opcional. Asocia la nota a un periodo."
            >
              <MenuItem value="">Sin periodo</MenuItem>
              {periodos.map((periodo) => (
                <MenuItem key={periodo.id} value={periodo.id}>
                  {formatPeriodo(periodo.anio, periodo.mes)}
                  {periodo.estado === "cerrado" ? " · Cerrado" : ""}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              name="nota"
              label="Nota"
              value={nota}
              onChange={(event) => setNota(event.target.value)}
              multiline
              minRows={4}
              required
              fullWidth
              disabled={pending}
            />
            <FormControlLabel
              control={
                <Checkbox
                  name="visibleVecino"
                  value="si"
                  checked={visibleVecino}
                  onChange={(event) => setVisibleVecino(event.target.checked)}
                  disabled={pending}
                />
              }
              label="Visible para el vecino"
            />
            <Typography variant="caption" color="text.secondary">
              Las notas internas solo las ve la junta; las visibles se muestran
              al vecino en Mensajes y notas.
            </Typography>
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
