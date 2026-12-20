"use client";

import { useActionState, useRef, useState, type ChangeEvent } from "react";
import AttachFileIcon from "@mui/icons-material/AttachFile";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import Chip from "@mui/material/Chip";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import FormControlLabel from "@mui/material/FormControlLabel";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";

import { COMPROBANTE_MAX_BYTES } from "@/lib/cobranza-pagos";
import { CATEGORIA_INCIDENCIA_OPTIONS } from "@/lib/incidencias";

import { reportarIncidencia, type IncidenciaFormState } from "./actions";

const initialState: IncidenciaFormState = {};

const FOTOS_MIME = new Set(["image/jpeg", "image/png", "image/webp"]);

function fileSizeLabel(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

type Props = {
  open: boolean;
  onClose: () => void;
};

export function IncidenciaFormDialog({ open, onClose }: Props) {
  const [state, formAction, pending] = useActionState(
    reportarIncidencia,
    initialState,
  );
  const [categoria, setCategoria] = useState("ascensor");
  const [ubicacion, setUbicacion] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [esAnonimo, setEsAnonimo] = useState(false);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [archivoError, setArchivoError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function limpiarFoto() {
    setArchivo(null);
    setArchivoError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function handleFotoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    if (!file) {
      setArchivo(null);
      setArchivoError(null);
      return;
    }
    if (!FOTOS_MIME.has(file.type.toLowerCase())) {
      setArchivo(null);
      setArchivoError("La foto debe ser JPG, PNG o WebP.");
      event.target.value = "";
      return;
    }
    if (file.size > COMPROBANTE_MAX_BYTES) {
      setArchivo(null);
      setArchivoError("La foto no puede superar 5 MB.");
      event.target.value = "";
      return;
    }
    setArchivo(file);
    setArchivoError(null);
  }

  const canSubmit = Boolean(
    !pending &&
      categoria &&
      descripcion.trim() !== "" &&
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
        <DialogTitle>Reportar avería</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {state.error ? <Alert severity="error">{state.error}</Alert> : null}
            <TextField
              name="categoria"
              label="Categoría"
              select
              value={categoria}
              onChange={(event) => setCategoria(event.target.value)}
              required
              fullWidth
              disabled={pending}
            >
              {CATEGORIA_INCIDENCIA_OPTIONS.map((opcion) => (
                <MenuItem key={opcion.value} value={opcion.value}>
                  {opcion.label}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              name="ubicacion"
              label="Ubicación"
              value={ubicacion}
              onChange={(event) => setUbicacion(event.target.value)}
              placeholder="Ej.: Ascensor, pasillo piso 3, estacionamiento"
              fullWidth
              disabled={pending}
            />
            <TextField
              name="descripcion"
              label="Descripción"
              value={descripcion}
              onChange={(event) => setDescripcion(event.target.value)}
              multiline
              minRows={3}
              required
              fullWidth
              disabled={pending}
            />

            <Stack spacing={1}>
              <Typography variant="subtitle2" component="h3">
                Foto
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Opcional. JPG, PNG o WebP de hasta 5 MB.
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
                  Adjuntar foto
                  <input
                    ref={fileInputRef}
                    hidden
                    type="file"
                    name="foto"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleFotoChange}
                  />
                </Button>
                {archivo ? (
                  <Chip
                    label={`${archivo.name} · ${fileSizeLabel(archivo.size)}`}
                    onDelete={pending ? undefined : limpiarFoto}
                    variant="outlined"
                    sx={{ maxWidth: "100%" }}
                  />
                ) : (
                  <Typography variant="body2" color="text.secondary">
                    Ningún archivo seleccionado.
                  </Typography>
                )}
              </Stack>
              {archivoError ? (
                <Alert severity="error">{archivoError}</Alert>
              ) : null}
            </Stack>

            <FormControlLabel
              control={
                <Checkbox
                  name="esAnonimo"
                  value="si"
                  checked={esAnonimo}
                  onChange={(event) => setEsAnonimo(event.target.checked)}
                  disabled={pending}
                />
              }
              label="Reportar de forma anónima (no mostrar mi identidad)"
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={pending}>
            Cancelar
          </Button>
          <Button type="submit" variant="contained" disabled={!canSubmit}>
            {pending ? "Enviando..." : "Reportar avería"}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}
