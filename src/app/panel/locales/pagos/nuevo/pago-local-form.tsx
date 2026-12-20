"use client";

import {
  useActionState,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import AttachFileIcon from "@mui/icons-material/AttachFile";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Checkbox from "@mui/material/Checkbox";
import Chip from "@mui/material/Chip";
import Divider from "@mui/material/Divider";
import FormControlLabel from "@mui/material/FormControlLabel";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";

import NextLink from "@/components/next-link";
import { formatPeriodo } from "@/lib/cobranza";
import {
  calcUsdCents,
  COMPROBANTE_MAX_BYTES,
  COMPROBANTE_MIME_EXTENSIONS,
  normalizeUsdCents,
  parseMontoBsCents,
  parseTasaBcvUnits,
  usdFromCents,
} from "@/lib/cobranza-pagos";
import { formatUsd } from "@/lib/format";
import {
  METODOS_PAGO_LOCAL,
  type CuotaLocalPendiente,
  type MetodoPagoLocal,
  type PeriodoLocalOption,
} from "@/lib/locales";

import { registrarPagoLocal, type RegistrarPagoLocalState } from "../../actions";

const initialState: RegistrarPagoLocalState = {};

type Props = {
  periodos: PeriodoLocalOption[];
  cuotas: CuotaLocalPendiente[];
  defaultPeriodoId: string;
  defaultLocalId: string;
  today: string;
  idempotencyKey: string;
};

function fileSizeLabel(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function PagoLocalForm({
  periodos,
  cuotas,
  defaultPeriodoId,
  defaultLocalId,
  today,
  idempotencyKey,
}: Props) {
  const [state, formAction, pending] = useActionState(
    registrarPagoLocal,
    initialState,
  );
  const [periodoId, setPeriodoId] = useState(defaultPeriodoId);
  const [localId, setLocalId] = useState(defaultLocalId);
  const [fechaPago, setFechaPago] = useState(today);
  const [metodo, setMetodo] = useState<MetodoPagoLocal>("transferencia");
  const [montoBs, setMontoBs] = useState("");
  const [tasaBcv, setTasaBcv] = useState("");
  const [referencia, setReferencia] = useState("");
  const [observacion, setObservacion] = useState("");
  const [confirmoManual, setConfirmoManual] = useState(false);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [archivoError, setArchivoError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const cuotasPeriodo = useMemo(
    () =>
      cuotas
        .filter((cuota) => cuota.periodoId === periodoId)
        .sort((a, b) => a.localNombre.localeCompare(b.localNombre)),
    [cuotas, periodoId],
  );

  const selectedCuota =
    cuotasPeriodo.find((cuota) => cuota.localId === localId) ?? null;
  const pendienteCents = selectedCuota
    ? normalizeUsdCents(selectedCuota.pendienteUsd)
    : 0;

  const montoBsCents = parseMontoBsCents(montoBs);
  const tasaBcvUnits = parseTasaBcvUnits(tasaBcv);
  const usdCents =
    montoBsCents != null && tasaBcvUnits != null
      ? calcUsdCents(montoBsCents, tasaBcvUnits)
      : null;

  const montoError =
    montoBs.trim() !== "" && (montoBsCents == null || montoBsCents <= 0);
  const tasaError =
    tasaBcv.trim() !== "" && (tasaBcvUnits == null || tasaBcvUnits <= 0);
  const fechaError = !fechaPago || fechaPago > today;
  const excede =
    usdCents != null &&
    selectedCuota != null &&
    usdCents > pendienteCents;

  const requiereConfirmacion = metodo === "efectivo";
  const requiereReferencia = metodo === "transferencia";
  const referenciaError =
    requiereReferencia && referencia.trim() === ""
      ? "Ingresa la referencia para pagos por transferencia."
      : undefined;

  const canSubmit = Boolean(
    !pending &&
      periodoId &&
      localId &&
      selectedCuota &&
      !fechaError &&
      !montoError &&
      montoBsCents != null &&
      montoBsCents > 0 &&
      !tasaError &&
      tasaBcvUnits != null &&
      tasaBcvUnits > 0 &&
      usdCents != null &&
      usdCents > 0 &&
      !excede &&
      !referenciaError &&
      (!requiereConfirmacion ||
        (confirmoManual && observacion.trim().length > 0)) &&
      !archivoError,
  );

  function limpiarComprobante() {
    setArchivo(null);
    setArchivoError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function handleComprobanteChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    if (!file) {
      setArchivo(null);
      setArchivoError(null);
      return;
    }
    if (!COMPROBANTE_MIME_EXTENSIONS[file.type.toLowerCase()]) {
      setArchivo(null);
      setArchivoError("El comprobante debe ser PDF, JPG, PNG o WebP.");
      event.target.value = "";
      return;
    }
    if (file.size > COMPROBANTE_MAX_BYTES) {
      setArchivo(null);
      setArchivoError("El comprobante no puede superar 5 MB.");
      event.target.value = "";
      return;
    }
    setArchivo(file);
    setArchivoError(null);
  }

  return (
    <Stack
      component="form"
      action={formAction}
      spacing={3}
      noValidate
      onSubmit={(event) => {
        if (!canSubmit) event.preventDefault();
      }}
    >
      <input type="hidden" name="idempotencyKey" value={idempotencyKey} />

      {state.error ? <Alert severity="error">{state.error}</Alert> : null}

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "minmax(0, 1fr)",
            md: "repeat(2, minmax(0, 1fr))",
          },
          gap: 2,
        }}
      >
        <TextField
          id="periodoId"
          name="periodoId"
          label="Periodo"
          select
          value={periodoId}
          onChange={(event) => {
            const nextPeriodo = event.target.value;
            setPeriodoId(nextPeriodo);
            const nextCuotas = cuotas.filter(
              (cuota) => cuota.periodoId === nextPeriodo,
            );
            if (!nextCuotas.some((cuota) => cuota.localId === localId)) {
              setLocalId("");
            }
          }}
          required
          fullWidth
          disabled={pending}
        >
          <MenuItem value="">
            <em>Selecciona un periodo</em>
          </MenuItem>
          {periodos.map((periodo) => (
            <MenuItem
              key={periodo.id}
              value={periodo.id}
              disabled={periodo.estado !== "abierto"}
            >
              {formatPeriodo(periodo.anio, periodo.mes)}
              {periodo.estado === "cerrado" ? " · Cerrado" : ""}
            </MenuItem>
          ))}
        </TextField>

        <TextField
          id="localId"
          name="localId"
          label="Local"
          select
          value={localId}
          onChange={(event) => setLocalId(event.target.value)}
          required
          fullWidth
          disabled={pending || cuotasPeriodo.length === 0}
          helperText={
            cuotasPeriodo.length === 0
              ? "Este periodo no tiene cuotas de locales pendientes."
              : undefined
          }
        >
          <MenuItem value="">
            <em>Selecciona un local</em>
          </MenuItem>
          {cuotasPeriodo.map((cuota) => (
            <MenuItem key={cuota.cuotaLocalId} value={cuota.localId}>
              {cuota.localNombre} · Pendiente {formatUsd(cuota.pendienteUsd)}
            </MenuItem>
          ))}
        </TextField>

        <TextField
          id="fechaPago"
          name="fechaPago"
          label="Fecha del pago"
          type="date"
          value={fechaPago}
          onChange={(event) => setFechaPago(event.target.value)}
          required
          fullWidth
          disabled={pending}
          error={fechaError}
          helperText={fechaError ? "Ingresa una fecha válida." : undefined}
          slotProps={{
            inputLabel: { shrink: true },
            htmlInput: { max: today },
          }}
        />

        <TextField
          id="metodo"
          name="metodo"
          label="Método de pago"
          select
          value={metodo}
          onChange={(event) => {
            const next = event.target.value as MetodoPagoLocal;
            setMetodo(next);
            if (next !== "efectivo") {
              setConfirmoManual(false);
            }
          }}
          required
          fullWidth
          disabled={pending}
          helperText="El efectivo requiere confirmación manual."
        >
          {METODOS_PAGO_LOCAL.map((opcion) => (
            <MenuItem key={opcion.value} value={opcion.value}>
              {opcion.label}
            </MenuItem>
          ))}
        </TextField>

        <TextField
          id="montoBs"
          name="montoBs"
          label="Monto recibido (Bs)"
          value={montoBs}
          onChange={(event) => setMontoBs(event.target.value)}
          placeholder="0,00"
          required
          fullWidth
          disabled={pending}
          error={montoError || excede}
          helperText={
            montoError
              ? "Monto inválido. Usa hasta dos decimales."
              : excede && selectedCuota
                ? `Excede el pendiente de la cuota (${formatUsd(selectedCuota.pendienteUsd)}).`
                : "Puedes usar coma o punto decimal."
          }
          slotProps={{ htmlInput: { inputMode: "decimal" } }}
        />

        <TextField
          id="tasaBcv"
          name="tasaBcv"
          label="Tasa BCV (Bs/USD)"
          value={tasaBcv}
          onChange={(event) => setTasaBcv(event.target.value)}
          placeholder="0,0000"
          required
          fullWidth
          disabled={pending}
          error={tasaError}
          helperText={
            tasaError
              ? "Tasa inválida. Usa hasta cuatro decimales."
              : usdCents != null
                ? `Equivale a ${formatUsd(usdFromCents(usdCents))}.`
                : "Ingresa la tasa aplicada a este pago."
          }
          slotProps={{ htmlInput: { inputMode: "decimal" } }}
        />
      </Box>

      <Card variant="outlined">
        <CardContent sx={{ p: { xs: 2, sm: 2.5 } }}>
          <Typography variant="h6" component="h2">
            Cuota del local seleccionada
          </Typography>
          {!localId || !selectedCuota ? (
            <Alert severity="info" sx={{ mt: 1.5 }}>
              Selecciona un local para ver su cuota pendiente.
            </Alert>
          ) : (
            <Stack
              direction={{ xs: "column", sm: "row" }}
              spacing={2}
              sx={{ mt: 1.5, flexWrap: "wrap" }}
            >
              <Typography variant="body2">
                Local <strong>{selectedCuota.localNombre}</strong>
              </Typography>
              <Typography variant="body2">
                Cuota: <strong>{formatUsd(selectedCuota.cuotaUsd)}</strong>
              </Typography>
              <Typography variant="body2">
                Pagado: <strong>{formatUsd(selectedCuota.pagadoUsd)}</strong>
              </Typography>
              <Typography variant="body2">
                Pendiente:{" "}
                <strong>{formatUsd(selectedCuota.pendienteUsd)}</strong>
              </Typography>
            </Stack>
          )}
          {usdCents != null && usdCents > 0 && !excede && selectedCuota ? (
            <Alert severity="success" sx={{ mt: 2 }}>
              El pago de {formatUsd(usdFromCents(usdCents))} se aplicará a la
              cuota del local {selectedCuota.localNombre}.
            </Alert>
          ) : null}
        </CardContent>
      </Card>

      <Divider />

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "minmax(0, 1fr)",
            md: "repeat(2, minmax(0, 1fr))",
          },
          gap: 2,
        }}
      >
        <TextField
          id="referencia"
          name="referencia"
          label="Referencia"
          value={referencia}
          onChange={(event) => setReferencia(event.target.value)}
          fullWidth
          disabled={pending}
          required={requiereReferencia}
          error={Boolean(referenciaError)}
          helperText={
            referenciaError ??
            (requiereReferencia
              ? "Obligatoria para transferencias."
              : "Opcional para efectivo.")
          }
        />

        <TextField
          id="observacion"
          name="observacion"
          label="Observación"
          value={observacion}
          onChange={(event) => setObservacion(event.target.value)}
          multiline
          minRows={1}
          fullWidth
          disabled={pending}
          required={requiereConfirmacion}
          helperText={
            requiereConfirmacion
              ? "Obligatoria para pagos en efectivo."
              : "Opcional."
          }
        />
      </Box>

      {requiereConfirmacion ? (
        <Alert severity="warning">
          <Stack spacing={1}>
            <Typography variant="body2">
              Confirma que recibiste el efectivo y que el monto es correcto.
            </Typography>
            <FormControlLabel
              control={
                <Checkbox
                  name="confirmoManual"
                  value="si"
                  checked={confirmoManual}
                  onChange={(event) => setConfirmoManual(event.target.checked)}
                  disabled={pending}
                />
              }
              label="Confirmo la validación manual de este pago"
            />
          </Stack>
        </Alert>
      ) : null}

      <Stack spacing={1}>
        <Typography variant="subtitle2" component="h2">
          Comprobante de pago
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Opcional. PDF, JPG, PNG o WebP de hasta 5 MB.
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
            Adjuntar comprobante
            <input
              ref={fileInputRef}
              hidden
              type="file"
              name="comprobante"
              accept=".pdf,image/jpeg,image/png,image/webp"
              onChange={handleComprobanteChange}
            />
          </Button>
          {archivo ? (
            <Chip
              label={`${archivo.name} · ${fileSizeLabel(archivo.size)}`}
              onDelete={pending ? undefined : limpiarComprobante}
              variant="outlined"
              sx={{ maxWidth: "100%" }}
            />
          ) : (
            <Typography variant="body2" color="text.secondary">
              Ningún archivo seleccionado.
            </Typography>
          )}
        </Stack>
        {archivoError ? <Alert severity="error">{archivoError}</Alert> : null}
      </Stack>

      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={1.5}
        sx={{ justifyContent: "flex-end" }}
      >
        <Button
          component={NextLink}
          href="/panel/locales"
          variant="outlined"
          disabled={pending}
        >
          Cancelar
        </Button>
        <Button
          type="submit"
          variant="contained"
          size="large"
          disabled={!canSubmit}
        >
          {pending ? "Registrando pago..." : "Registrar pago"}
        </Button>
      </Stack>
    </Stack>
  );
}
