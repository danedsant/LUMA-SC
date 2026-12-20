"use client";

import { useActionState, useRef, useState, type ChangeEvent } from "react";
import AttachFileIcon from "@mui/icons-material/AttachFile";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";

import {
  COMPROBANTE_MAX_BYTES,
  COMPROBANTE_MIME_EXTENSIONS,
} from "@/lib/cobranza-pagos";
import {
  ESTADO_ANUNCIO_OPTIONS,
  type AnuncioRow,
  type EstadoAnuncio,
} from "@/lib/cartelera";

import { guardarAnuncio, type AnuncioFormState } from "./actions";

const initialState: AnuncioFormState = {};

function fileSizeLabel(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

type Props = {
  open: boolean;
  onClose: () => void;
  initial: AnuncioRow | null;
};

export function AnuncioFormDialog({ open, onClose, initial }: Props) {
  const [state, formAction, pending] = useActionState(
    guardarAnuncio,
    initialState,
  );
  const [titulo, setTitulo] = useState(initial?.titulo ?? "");
  const [cuerpo, setCuerpo] = useState(initial?.cuerpo ?? "");
  const [estado, setEstado] = useState<EstadoAnuncio>(
    initial?.estado ?? "borrador",
  );
  const [archivo, setArchivo] = useState<File | null>(null);
  const [archivoError, setArchivoError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function limpiarAdjunto() {
    setArchivo(null);
    setArchivoError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function handleAdjuntoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    if (!file) {
      setArchivo(null);
      setArchivoError(null);
      return;
    }
    if (!COMPROBANTE_MIME_EXTENSIONS[file.type.toLowerCase()]) {
      setArchivo(null);
      setArchivoError("El adjunto debe ser PDF, JPG, PNG o WebP.");
      event.target.value = "";
      return;
    }
    if (file.size > COMPROBANTE_MAX_BYTES) {
      setArchivo(null);
      setArchivoError("El adjunto no puede superar 5 MB.");
      event.target.value = "";
      return;
    }
    setArchivo(file);
    setArchivoError(null);
  }

  const canSubmit = Boolean(
    !pending &&
      titulo.trim() !== "" &&
      cuerpo.trim() !== "" &&
      !archivoError,
  );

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
        <DialogTitle>{initial ? "Editar anuncio" : "Nuevo anuncio"}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {state.error ? <Alert severity="error">{state.error}</Alert> : null}
            {initial ? (
              <input type="hidden" name="id" value={initial.id} />
            ) : null}
            <TextField
              name="titulo"
              label="Título"
              value={titulo}
              onChange={(event) => setTitulo(event.target.value)}
              required
              fullWidth
              disabled={pending}
            />
            <TextField
              name="cuerpo"
              label="Cuerpo"
              value={cuerpo}
              onChange={(event) => setCuerpo(event.target.value)}
              multiline
              minRows={4}
              required
              fullWidth
              disabled={pending}
            />
            <TextField
              name="estado"
              label="Estado"
              select
              value={estado}
              onChange={(event) =>
                setEstado(event.target.value as EstadoAnuncio)
              }
              fullWidth
              disabled={pending}
            >
              {ESTADO_ANUNCIO_OPTIONS.map((opcion) => (
                <MenuItem key={opcion.value} value={opcion.value}>
                  {opcion.label}
                </MenuItem>
              ))}
            </TextField>

            <Stack spacing={1}>
              <Typography variant="subtitle2" component="h3">
                Adjunto
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Opcional. PDF, JPG, PNG o WebP de hasta 5 MB.
                {initial?.adjunto_path
                  ? " Sube otro archivo para reemplazar el actual."
                  : ""}
              </Typography>
              <Stack
                direction={{ xs: "column", sm: "row" }}
                spacing={1.5}
                sx={{ alignItems: { xs: "flex-start", sm: "center" } }}
              >
                <Button
                  component="label"
                  variant="outlined"
                  startIcon={<AttachFileIcon />}
                  disabled={pending}
                >
                  Adjuntar archivo
                  <input
                    ref={fileInputRef}
                    hidden
                    type="file"
                    name="adjunto"
                    accept=".pdf,image/jpeg,image/png,image/webp"
                    onChange={handleAdjuntoChange}
                  />
                </Button>
                {archivo ? (
                  <Chip
                    label={`${archivo.name} · ${fileSizeLabel(archivo.size)}`}
                    onDelete={pending ? undefined : limpiarAdjunto}
                    variant="outlined"
                    sx={{ maxWidth: "100%" }}
                  />
                ) : (
                  <Typography variant="body2" color="text.secondary">
                    {initial?.adjunto_path
                      ? "Adjunto actual conservado."
                      : "Ningún archivo seleccionado."}
                  </Typography>
                )}
              </Stack>
              {archivoError ? (
                <Alert severity="error">{archivoError}</Alert>
              ) : null}
            </Stack>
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
