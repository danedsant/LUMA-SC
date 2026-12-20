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
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";

import NextLink from "@/components/next-link";
import { formatPeriodo } from "@/lib/cobranza";
import {
  buildAutoAllocation,
  calcUsdCents,
  centsToInput,
  COMPROBANTE_MAX_BYTES,
  COMPROBANTE_MIME_EXTENSIONS,
  compareRecibosPorAntiguedad,
  METODOS_PAGO_CONDOMINIO,
  normalizeUsdCents,
  parseMontoBsCents,
  parseReferencias,
  parseTasaBcvUnits,
  parseUsdCents,
  usdFromCents,
  type AptoPagoOption,
  type MetodoPagoCondominio,
  type PeriodoPagoOption,
  type ReciboPendientePago,
} from "@/lib/cobranza-pagos";
import { formatUsd } from "@/lib/format";

import {
  registrarPagoCondominio,
  type RegistrarPagoState,
} from "../actions";

const initialState: RegistrarPagoState = {};

const numberCellSx = {
  whiteSpace: "nowrap",
  fontVariantNumeric: "tabular-nums",
} as const;

type Props = {
  aptos: AptoPagoOption[];
  periodos: PeriodoPagoOption[];
  recibos: ReciboPendientePago[];
  defaultAptoId: string;
  defaultPeriodoId: string;
  today: string;
  idempotencyKey: string;
};

function fileSizeLabel(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function PagoCondominioForm({
  aptos,
  periodos,
  recibos,
  defaultAptoId,
  defaultPeriodoId,
  today,
  idempotencyKey,
}: Props) {
  const [state, formAction, pending] = useActionState(
    registrarPagoCondominio,
    initialState,
  );
  const [aptoId, setAptoId] = useState(defaultAptoId);
  const [periodoId, setPeriodoId] = useState(defaultPeriodoId);
  const [fechaPago, setFechaPago] = useState(today);
  const [metodo, setMetodo] = useState<MetodoPagoCondominio>("transferencia");
  const [montoBs, setMontoBs] = useState("");
  const [tasaBcv, setTasaBcv] = useState("");
  const [referencias, setReferencias] = useState("");
  const [observacion, setObservacion] = useState("");
  const [confirmoManual, setConfirmoManual] = useState(false);
  const [manualAllocations, setManualAllocations] = useState<
    Record<string, string> | null
  >(null);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [archivoError, setArchivoError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const recibosApto = useMemo(
    () =>
      recibos
        .filter((recibo) => recibo.aptoId === aptoId)
        .sort(compareRecibosPorAntiguedad),
    [aptoId, recibos],
  );

  const montoBsCents = parseMontoBsCents(montoBs);
  const tasaBcvUnits = parseTasaBcvUnits(tasaBcv);
  const usdCents =
    montoBsCents != null && tasaBcvUnits != null
      ? calcUsdCents(montoBsCents, tasaBcvUnits)
      : null;

  const allocations =
    manualAllocations ?? buildAutoAllocation(recibosApto, usdCents);

  const allocationDetails = recibosApto.map((recibo) => {
    const raw = allocations[recibo.id] ?? "";
    const cents = raw.trim() === "" ? 0 : parseUsdCents(raw);
    const saldoCents = normalizeUsdCents(recibo.saldoActualUsd);
    const invalido = cents == null;
    const excede = cents != null && cents > saldoCents;
    return { recibo, cents, saldoCents, invalido, excede };
  });
  const allocationById = new Map(
    allocationDetails.map((detalle) => [detalle.recibo.id, detalle]),
  );
  const totalAllocatedCents = allocationDetails.reduce(
    (sum, detalle) => sum + (detalle.cents ?? 0),
    0,
  );
  const totalDeudaCents = recibosApto.reduce(
    (sum, recibo) => sum + normalizeUsdCents(recibo.saldoActualUsd),
    0,
  );
  const hayAsignacionInvalida = allocationDetails.some(
    (detalle) => detalle.invalido || detalle.excede,
  );
  const montoExcedeDeuda =
    usdCents != null && recibosApto.length > 0 && usdCents > totalDeudaCents;
  const diferenciaCents =
    usdCents == null ? 0 : usdCents - totalAllocatedCents;
  const sumMatches =
    usdCents != null &&
    usdCents > 0 &&
    !hayAsignacionInvalida &&
    totalAllocatedCents === usdCents;

  const referenciasParsed = parseReferencias(referencias);
  const requiereConfirmacionManual =
    metodo === "efectivo" || metodo === "cruce";
  const montoError =
    montoBs.trim() !== "" && (montoBsCents == null || montoBsCents <= 0);
  const tasaError =
    tasaBcv.trim() !== "" && (tasaBcvUnits == null || tasaBcvUnits <= 0);
  const fechaError = !fechaPago || fechaPago > today;
  const requiereReferencia =
    metodo === "transferencia" || metodo === "otro";
  const referenciaError =
    referenciasParsed.error ??
    (requiereReferencia && referenciasParsed.values.length === 0
      ? "Ingresa al menos una referencia."
      : undefined);

  const canSubmit = Boolean(
    !pending &&
      aptoId &&
      periodoId &&
      !fechaError &&
      !montoError &&
      montoBsCents != null &&
      montoBsCents > 0 &&
      !tasaError &&
      tasaBcvUnits != null &&
      tasaBcvUnits > 0 &&
      usdCents != null &&
      usdCents > 0 &&
      recibosApto.length > 0 &&
      !montoExcedeDeuda &&
      sumMatches &&
      !referenciaError &&
      (!requiereConfirmacionManual ||
        (confirmoManual && observacion.trim().length > 0)) &&
      !archivoError,
  );

  const aplicacionesJson = JSON.stringify(
    allocationDetails
      .filter(
        (detalle): detalle is typeof detalle & { cents: number } =>
          detalle.cents != null && detalle.cents > 0,
      )
      .map((detalle) => ({
        reciboId: detalle.recibo.id,
        montoUsd: centsToInput(detalle.cents),
      })),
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
      <input type="hidden" name="aplicaciones" value={aplicacionesJson} />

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
          id="aptoId"
          name="aptoId"
          label="Apartamento"
          select
          value={aptoId}
          onChange={(event) => {
            setAptoId(event.target.value);
            setManualAllocations(null);
          }}
          required
          fullWidth
          disabled={pending}
        >
          <MenuItem value="">
            <em>Selecciona un apartamento</em>
          </MenuItem>
          {aptos.map((apto) => (
            <MenuItem key={apto.id} value={apto.id}>
              Apto {apto.codigo}
            </MenuItem>
          ))}
        </TextField>

        <TextField
          id="periodoId"
          name="periodoId"
          label="Periodo del pago"
          select
          value={periodoId}
          onChange={(event) => setPeriodoId(event.target.value)}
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
            const next = event.target.value as MetodoPagoCondominio;
            setMetodo(next);
            if (next !== "efectivo" && next !== "cruce") {
              setConfirmoManual(false);
            }
          }}
          required
          fullWidth
          disabled={pending}
          helperText="Efectivo y cruce requieren confirmación manual."
        >
          {METODOS_PAGO_CONDOMINIO.map((opcion) => (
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
          onChange={(event) => {
            setMontoBs(event.target.value);
            setManualAllocations(null);
          }}
          placeholder="0,00"
          required
          fullWidth
          disabled={pending}
          error={montoError}
          helperText={
            montoError
              ? "Monto inválido. Usa hasta dos decimales."
              : "Puedes usar coma o punto decimal."
          }
          slotProps={{ htmlInput: { inputMode: "decimal" } }}
        />

        <TextField
          id="tasaBcv"
          name="tasaBcv"
          label="Tasa BCV (Bs/USD)"
          value={tasaBcv}
          onChange={(event) => {
            setTasaBcv(event.target.value);
            setManualAllocations(null);
          }}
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

      <Alert severity="info">
        El pago se guardará como validado y se aplicará a los recibos
        seleccionados. Verifica el abono antes de confirmar.
      </Alert>

      <Card variant="outlined">
        <CardContent sx={{ p: { xs: 2, sm: 2.5 } }}>
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={1.5}
            sx={{
              justifyContent: "space-between",
              alignItems: { xs: "stretch", sm: "center" },
            }}
          >
            <Box>
              <Typography variant="h6" component="h2">
                Distribución por recibos
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Se sugiere aplicar primero los recibos más antiguos. Puedes
                ajustar cada monto.
              </Typography>
            </Box>
            <Button
              type="button"
              variant="outlined"
              size="small"
              onClick={() => setManualAllocations(null)}
              disabled={
                pending || !aptoId || usdCents == null || usdCents <= 0
              }
            >
              Redistribuir automáticamente
            </Button>
          </Stack>

          {!aptoId ? (
            <Alert severity="info" sx={{ mt: 2 }}>
              Selecciona un apartamento para ver sus recibos pendientes.
            </Alert>
          ) : recibosApto.length === 0 ? (
            <Alert severity="warning" sx={{ mt: 2 }}>
              Este apartamento no tiene recibos de condominio con saldo
              pendiente.
            </Alert>
          ) : (
            <>
              <TableContainer
                sx={{
                  mt: 2,
                  border: 1,
                  borderColor: "divider",
                  borderRadius: 1.5,
                }}
              >
                <Table
                  size="small"
                  aria-label="Recibos pendientes del apartamento"
                  sx={{ minWidth: 520 }}
                >
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ whiteSpace: "nowrap" }}>Periodo</TableCell>
                      <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                        Saldo actual
                      </TableCell>
                      <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                        Aplicar USD
                      </TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {recibosApto.map((recibo) => {
                      const detalle = allocationById.get(recibo.id);
                      const invalido = detalle?.invalido ?? false;
                      const excede = detalle?.excede ?? false;
                      return (
                        <TableRow key={recibo.id}>
                          <TableCell>
                            <Stack spacing={0.25}>
                              <Typography variant="body2">
                                {formatPeriodo(recibo.anio, recibo.mes)}
                              </Typography>
                              {recibo.provisional ? (
                                <Typography
                                  variant="caption"
                                  color="text.secondary"
                                >
                                  Provisional
                                </Typography>
                              ) : null}
                            </Stack>
                          </TableCell>
                          <TableCell align="right" sx={numberCellSx}>
                            {formatUsd(recibo.saldoActualUsd)}
                          </TableCell>
                          <TableCell align="right">
                            <TextField
                              size="small"
                              value={allocations[recibo.id] ?? ""}
                              onChange={(event) => {
                                const nextValue = event.target.value;
                                setManualAllocations({
                                  ...allocations,
                                  [recibo.id]: nextValue,
                                });
                              }}
                              placeholder="0,00"
                              disabled={pending}
                              error={invalido || excede}
                              helperText={
                                invalido
                                  ? "Monto inválido"
                                  : excede
                                    ? "Excede el saldo"
                                    : undefined
                              }
                              sx={{ width: 140 }}
                              slotProps={{
                                htmlInput: {
                                  inputMode: "decimal",
                                  "aria-label": `Monto a aplicar al recibo de ${formatPeriodo(
                                    recibo.anio,
                                    recibo.mes,
                                  )}`,
                                },
                              }}
                            />
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>

              <Stack
                direction={{ xs: "column", sm: "row" }}
                spacing={1}
                sx={{
                  mt: 2,
                  justifyContent: "space-between",
                  alignItems: { xs: "flex-start", sm: "center" },
                }}
              >
                <Typography variant="body2">
                  Monto del pago:{" "}
                  <strong>
                    {usdCents == null ? "—" : formatUsd(usdFromCents(usdCents))}
                  </strong>
                </Typography>
                <Typography variant="body2">
                  Suma asignada:{" "}
                  <strong>
                    {formatUsd(usdFromCents(totalAllocatedCents))}
                  </strong>
                </Typography>
              </Stack>

              {montoExcedeDeuda ? (
                <Alert severity="warning" sx={{ mt: 2 }}>
                  El monto del pago supera la deuda pendiente del apartamento (
                  {formatUsd(usdFromCents(totalDeudaCents))}). Reduce el monto o
                  registra el excedente por separado.
                </Alert>
              ) : null}

              {!montoExcedeDeuda && usdCents != null && usdCents > 0 ? (
                diferenciaCents > 0 ? (
                  <Alert severity="warning" sx={{ mt: 2 }}>
                    Falta distribuir{" "}
                    {formatUsd(usdFromCents(diferenciaCents))}. Ajusta los
                    montos de los recibos.
                  </Alert>
                ) : diferenciaCents < 0 ? (
                  <Alert severity="error" sx={{ mt: 2 }}>
                    La distribución excede el pago por{" "}
                    {formatUsd(usdFromCents(Math.abs(diferenciaCents)))}.
                  </Alert>
                ) : (
                  <Alert severity="success" sx={{ mt: 2 }}>
                    La distribución coincide con el monto del pago.
                  </Alert>
                )
              ) : null}
            </>
          )}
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
          id="referencias"
          name="referencias"
          label="Referencia(s)"
          value={referencias}
          onChange={(event) => setReferencias(event.target.value)}
          multiline
          minRows={2}
          fullWidth
          disabled={pending}
          required={requiereReferencia}
          error={Boolean(referenciaError)}
          helperText={
            referenciaError ??
            "Una por línea, coma o punto y coma. Máximo cinco."
          }
        />

        <TextField
          id="observacion"
          name="observacion"
          label="Observación"
          value={observacion}
          onChange={(event) => setObservacion(event.target.value)}
          multiline
          minRows={2}
          fullWidth
          disabled={pending}
          required={requiereConfirmacionManual}
          helperText={
            requiereConfirmacionManual
              ? "Obligatoria para efectivo y cruce."
              : "Opcional."
          }
        />
      </Box>

      {requiereConfirmacionManual ? (
        <Alert severity="warning">
          <Stack spacing={1}>
            <Typography variant="body2">
              {metodo === "efectivo"
                ? "Confirma que recibiste el efectivo y que el monto es correcto."
                : "Confirma que el cruce de cuentas fue acordado y verificado."}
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
          href="/panel/cobranza"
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
