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

import {
  alicuotaParaApto,
  ESTADO_APTO_LABELS,
  ROL_CONTACTO_LABELS,
  TIPO_APTO_LABELS,
  type AptoRow,
  type LocalRow,
  type PersonaRow,
} from "@/lib/padron";
import { fechaHoyCaracas } from "@/lib/cobranza-pagos";
import { contratoExcedeUnAnio, estadoContrato } from "@/lib/locales";

import {
  saveApto,
  saveLocal,
  savePersona,
  saveVinculo,
  type PadronState,
} from "./actions";

const initialState: PadronState = {};

type BaseDialogProps = {
  open: boolean;
  onClose: () => void;
};

// ── Apartamento ─────────────────────────────────────────────────────────────

export function AptoFormDialog({
  open,
  onClose,
  initial,
}: BaseDialogProps & { initial: AptoRow | null }) {
  const [state, formAction, pending] = useActionState(saveApto, initialState);
  const [codigo, setCodigo] = useState(initial?.codigo ?? "");
  const [piso, setPiso] = useState(initial ? String(initial.piso) : "");
  const [tipo, setTipo] = useState(initial?.tipo ?? "apartamento");
  const [balcon, setBalcon] = useState(initial?.balcon ?? false);
  const [estado, setEstado] = useState(initial?.estado ?? "ocupado");

  const esPlantaBaja = tipo === "planta_baja";
  const balconEfectivo = esPlantaBaja ? false : balcon;
  const alicuota = alicuotaParaApto(balconEfectivo, tipo);

  return (
    <Dialog open={open} onClose={pending ? undefined : onClose} maxWidth="sm" fullWidth>
      <Box component="form" action={formAction} noValidate>
        <DialogTitle>{initial ? "Editar apartamento" : "Nuevo apartamento"}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {state.error ? <Alert severity="error">{state.error}</Alert> : null}
            {initial ? <input type="hidden" name="id" value={initial.id} /> : null}
            <TextField
              name="codigo"
              label="Código"
              value={codigo}
              onChange={(event) => setCodigo(event.target.value.toUpperCase())}
              placeholder="101 o PB-2"
              required
              fullWidth
              disabled={pending}
              helperText="Ejemplos: 11, 101, PB-2."
            />
            <TextField
              name="piso"
              label="Piso"
              type="number"
              value={piso}
              onChange={(event) => setPiso(event.target.value)}
              required
              fullWidth
              disabled={pending}
              slotProps={{ htmlInput: { min: 0, max: 12 } }}
            />
            <TextField
              name="tipo"
              label="Tipo"
              select
              value={tipo}
              onChange={(event) => setTipo(event.target.value)}
              required
              fullWidth
              disabled={pending}
            >
              {Object.entries(TIPO_APTO_LABELS).map(([value, label]) => (
                <MenuItem key={value} value={value}>
                  {label}
                </MenuItem>
              ))}
            </TextField>
            <FormControlLabel
              control={
                <Checkbox
                  name="balcon"
                  value="si"
                  checked={balconEfectivo}
                  onChange={(event) => setBalcon(event.target.checked)}
                  disabled={pending || esPlantaBaja}
                />
              }
              label={esPlantaBaja ? "Planta baja (sin balcón)" : "Con balcón"}
            />
            <TextField
              name="estado"
              label="Estado"
              select
              value={estado}
              onChange={(event) => setEstado(event.target.value)}
              required
              fullWidth
              disabled={pending}
            >
              {Object.entries(ESTADO_APTO_LABELS).map(([value, label]) => (
                <MenuItem key={value} value={value}>
                  {label}
                </MenuItem>
              ))}
            </TextField>
            <Alert severity="info">
              Alícuota asignada automáticamente: {(alicuota * 100).toFixed(6)}%.
            </Alert>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={pending}>
            Cancelar
          </Button>
          <Button type="submit" variant="contained" disabled={pending}>
            {pending ? "Guardando..." : "Guardar"}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}

// ── Persona ─────────────────────────────────────────────────────────────────

export function PersonaFormDialog({
  open,
  onClose,
  initial,
}: BaseDialogProps & { initial: PersonaRow | null }) {
  const [state, formAction, pending] = useActionState(savePersona, initialState);
  const [cedula, setCedula] = useState(initial?.cedula ?? "");
  const [nombre, setNombre] = useState(initial?.nombre ?? "");
  const [telefono, setTelefono] = useState(initial?.telefono ?? "");
  const [email, setEmail] = useState(initial?.email ?? "");

  return (
    <Dialog open={open} onClose={pending ? undefined : onClose} maxWidth="sm" fullWidth>
      <Box component="form" action={formAction} noValidate>
        <DialogTitle>{initial ? "Editar persona" : "Nueva persona"}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {state.error ? <Alert severity="error">{state.error}</Alert> : null}
            <TextField
              name="cedula"
              label="Cédula"
              value={cedula}
              onChange={(event) => setCedula(event.target.value.toUpperCase())}
              required
              fullWidth
              disabled={pending || Boolean(initial)}
              helperText={initial ? "La cédula no se puede cambiar." : undefined}
            />
            <TextField
              name="nombre"
              label="Nombre"
              value={nombre}
              onChange={(event) => setNombre(event.target.value)}
              required
              fullWidth
              disabled={pending}
            />
            <TextField
              name="telefono"
              label="Teléfono"
              value={telefono}
              onChange={(event) => setTelefono(event.target.value)}
              fullWidth
              disabled={pending}
            />
            <TextField
              name="email"
              label="Correo"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              fullWidth
              disabled={pending}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={pending}>
            Cancelar
          </Button>
          <Button type="submit" variant="contained" disabled={pending}>
            {pending ? "Guardando..." : "Guardar"}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}

// ── Vínculo ─────────────────────────────────────────────────────────────────

export function VinculoFormDialog({
  open,
  onClose,
  aptos,
  personas,
}: BaseDialogProps & { aptos: AptoRow[]; personas: PersonaRow[] }) {
  const [state, formAction, pending] = useActionState(saveVinculo, initialState);
  const [aptoId, setAptoId] = useState("");
  const [cedula, setCedula] = useState("");
  const [rol, setRol] = useState("propietario");
  const [esTitular, setEsTitular] = useState(true);
  const [vigenteDesde, setVigenteDesde] = useState("");

  return (
    <Dialog open={open} onClose={pending ? undefined : onClose} maxWidth="sm" fullWidth>
      <Box component="form" action={formAction} noValidate>
        <DialogTitle>Nuevo vínculo persona → apartamento</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {state.error ? <Alert severity="error">{state.error}</Alert> : null}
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
              <MenuItem value="">
                <em>Selecciona un apartamento</em>
              </MenuItem>
              {aptos.map((apto) => (
                <MenuItem key={apto.id} value={apto.id}>
                  {apto.codigo}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              name="cedula"
              label="Persona"
              select
              value={cedula}
              onChange={(event) => setCedula(event.target.value)}
              required
              fullWidth
              disabled={pending}
            >
              <MenuItem value="">
                <em>Selecciona una persona</em>
              </MenuItem>
              {personas.map((persona) => (
                <MenuItem key={persona.cedula} value={persona.cedula}>
                  {persona.nombre} · {persona.cedula}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              name="rol"
              label="Rol de contacto"
              select
              value={rol}
              onChange={(event) => setRol(event.target.value)}
              required
              fullWidth
              disabled={pending}
            >
              {Object.entries(ROL_CONTACTO_LABELS).map(([value, label]) => (
                <MenuItem key={value} value={value}>
                  {label}
                </MenuItem>
              ))}
            </TextField>
            <FormControlLabel
              control={
                <Checkbox
                  name="esTitular"
                  value="si"
                  checked={esTitular}
                  onChange={(event) => setEsTitular(event.target.checked)}
                  disabled={pending}
                />
              }
              label="Es titular del apartamento"
            />
            <TextField
              name="vigenteDesde"
              label="Vigente desde"
              type="date"
              value={vigenteDesde}
              onChange={(event) => setVigenteDesde(event.target.value)}
              fullWidth
              disabled={pending}
              slotProps={{ inputLabel: { shrink: true } }}
              helperText="Opcional; por defecto hoy."
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={pending}>
            Cancelar
          </Button>
          <Button type="submit" variant="contained" disabled={pending}>
            {pending ? "Guardando..." : "Guardar"}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}

// ── Local ───────────────────────────────────────────────────────────────────

export function LocalFormDialog({
  open,
  onClose,
  initial,
}: BaseDialogProps & { initial: LocalRow | null }) {
  const [state, formAction, pending] = useActionState(saveLocal, initialState);
  const [nombre, setNombre] = useState(initial?.nombre ?? "");
  const [cuotaUsd, setCuotaUsd] = useState(
    initial ? String(initial.cuota_usd) : "",
  );
  const [encargado, setEncargado] = useState(initial?.encargado ?? "");
  const [telefono, setTelefono] = useState(initial?.telefono ?? "");
  const [contratoInicio, setContratoInicio] = useState(initial?.contrato_inicio ?? "");
  const [contratoFin, setContratoFin] = useState(initial?.contrato_fin ?? "");
  const contratoEstado = estadoContrato(contratoFin || null, fechaHoyCaracas());
  const excedeAnio = Boolean(
    contratoInicio &&
      contratoFin &&
      contratoExcedeUnAnio(contratoInicio, contratoFin),
  );

  return (
    <Dialog open={open} onClose={pending ? undefined : onClose} maxWidth="sm" fullWidth>
      <Box component="form" action={formAction} noValidate>
        <DialogTitle>{initial ? "Editar local" : "Nuevo local"}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {state.error ? <Alert severity="error">{state.error}</Alert> : null}
            {excedeAnio ? (
              <Alert severity="warning">
                El contrato supera un año desde la fecha de inicio.
              </Alert>
            ) : contratoEstado === "vencido" ? (
              <Alert severity="warning">
                El contrato está vencido (fin {contratoFin}).
              </Alert>
            ) : contratoEstado === "por_vencer" ? (
              <Alert severity="info">
                El contrato vence pronto (fin {contratoFin}).
              </Alert>
            ) : null}
            {initial ? <input type="hidden" name="id" value={initial.id} /> : null}
            <TextField
              name="nombre"
              label="Nombre"
              value={nombre}
              onChange={(event) => setNombre(event.target.value)}
              required
              fullWidth
              disabled={pending}
            />
            <TextField
              name="cuotaUsd"
              label="Cuota mensual (USD)"
              value={cuotaUsd}
              onChange={(event) => setCuotaUsd(event.target.value)}
              placeholder="0,00"
              required
              fullWidth
              disabled={pending}
              slotProps={{ htmlInput: { inputMode: "decimal" } }}
            />
            <TextField
              name="encargado"
              label="Encargado"
              value={encargado}
              onChange={(event) => setEncargado(event.target.value)}
              fullWidth
              disabled={pending}
            />
            <TextField
              name="telefono"
              label="Teléfono"
              value={telefono}
              onChange={(event) => setTelefono(event.target.value)}
              fullWidth
              disabled={pending}
            />
            <TextField
              name="contratoInicio"
              label="Inicio de contrato"
              type="date"
              value={contratoInicio}
              onChange={(event) => setContratoInicio(event.target.value)}
              fullWidth
              disabled={pending}
              slotProps={{ inputLabel: { shrink: true } }}
            />
            <TextField
              name="contratoFin"
              label="Fin de contrato"
              type="date"
              value={contratoFin}
              onChange={(event) => setContratoFin(event.target.value)}
              fullWidth
              disabled={pending}
              slotProps={{ inputLabel: { shrink: true } }}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={pending}>
            Cancelar
          </Button>
          <Button type="submit" variant="contained" disabled={pending}>
            {pending ? "Guardando..." : "Guardar"}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}
