"use client";

import { useActionState, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";

import NextLink from "@/components/next-link";
import { formatPeriodo } from "@/lib/cobranza";
import {
  parseMontoBsCents,
  parseTasaBcvUnits,
  parseUsdCents,
} from "@/lib/cobranza-pagos";
import {
  CUENTA_OPTIONS,
  IMPUTACION_EGRESO_OPTIONS,
  TIPO_EGRESO_OPTIONS,
  type Cuenta,
  type ImputacionEgreso,
  type PeriodoEgresoOption,
} from "@/lib/egresos";

import { registrarEgreso, type EgresoFormState } from "../actions";

const initialState: EgresoFormState = {};

type Props = {
  periodos: PeriodoEgresoOption[];
  defaultPeriodoId: string;
  today: string;
  idempotencyKey: string;
};

export function EgresoForm({
  periodos,
  defaultPeriodoId,
  today,
  idempotencyKey,
}: Props) {
  const [state, formAction, pending] = useActionState(
    registrarEgreso,
    initialState,
  );
  const [periodoId, setPeriodoId] = useState(defaultPeriodoId);
  const [cuentaOrigen, setCuentaOrigen] = useState<Cuenta>("condominio");
  const [imputadoA, setImputadoA] =
    useState<ImputacionEgreso>("recibo_condominio");
  const [tipo, setTipo] = useState("servicio");
  const [descripcion, setDescripcion] = useState("");
  const [factura, setFactura] = useState("");
  const [fecha, setFecha] = useState(today);
  const [montoBs, setMontoBs] = useState("");
  const [tasa, setTasa] = useState("");
  const [montoUsd, setMontoUsd] = useState("");
  const [proveedor, setProveedor] = useState("");
  const [observacion, setObservacion] = useState("");

  const montoBsCents = montoBs.trim() === "" ? 0 : parseMontoBsCents(montoBs);
  const montoBsError = montoBs.trim() !== "" && (montoBsCents == null || montoBsCents < 0);
  const montoUsdCents =
    montoUsd.trim() === "" ? null : parseUsdCents(montoUsd);
  const montoUsdError =
    montoUsd.trim() !== "" && (montoUsdCents == null || montoUsdCents < 0);
  const tasaUnits = tasa.trim() === "" ? null : parseTasaBcvUnits(tasa);
  const tasaError =
    tasa.trim() !== "" && (tasaUnits == null || tasaUnits <= 0);
  const fechaError = fecha !== "" && fecha > today;
  const montoValido =
    (montoBsCents != null && montoBsCents > 0) ||
    (montoUsdCents != null && montoUsdCents > 0);
  const montoVacio =
    !montoValido && !montoBsError && !montoUsdError;

  const canSubmit = Boolean(
    !pending &&
      periodoId &&
      descripcion.trim() !== "" &&
      tipo &&
      !montoBsError &&
      !montoUsdError &&
      !tasaError &&
      !fechaError &&
      montoValido,
  );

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
          id="fecha"
          name="fecha"
          label="Fecha del egreso"
          type="date"
          value={fecha}
          onChange={(event) => setFecha(event.target.value)}
          fullWidth
          disabled={pending}
          error={fechaError}
          helperText={
            fechaError
              ? "La fecha no puede estar en el futuro."
              : "Opcional. Puede quedar sin fecha si la fuente no la tiene."
          }
          slotProps={{
            inputLabel: { shrink: true },
            htmlInput: { max: today },
          }}
        />

        <TextField
          id="cuentaOrigen"
          name="cuentaOrigen"
          label="Cuenta de origen"
          select
          value={cuentaOrigen}
          onChange={(event) =>
            setCuentaOrigen(event.target.value as Cuenta)
          }
          required
          fullWidth
          disabled={pending}
        >
          {CUENTA_OPTIONS.map((opcion) => (
            <MenuItem key={opcion.value} value={opcion.value}>
              {opcion.label}
            </MenuItem>
          ))}
        </TextField>

        <TextField
          id="imputadoA"
          name="imputadoA"
          label="Imputación"
          select
          value={imputadoA}
          onChange={(event) =>
            setImputadoA(event.target.value as ImputacionEgreso)
          }
          required
          fullWidth
          disabled={pending}
          helperText="A qué cuenta o recibo se imputa el egreso."
        >
          {IMPUTACION_EGRESO_OPTIONS.map((opcion) => (
            <MenuItem key={opcion.value} value={opcion.value}>
              {opcion.label}
            </MenuItem>
          ))}
        </TextField>

        <TextField
          id="tipo"
          name="tipo"
          label="Tipo"
          select
          value={tipo}
          onChange={(event) => setTipo(event.target.value)}
          required
          fullWidth
          disabled={pending}
        >
          {TIPO_EGRESO_OPTIONS.map((opcion) => (
            <MenuItem key={opcion.value} value={opcion.value}>
              {opcion.label}
            </MenuItem>
          ))}
        </TextField>

        <TextField
          id="proveedor"
          name="proveedor"
          label="Proveedor"
          value={proveedor}
          onChange={(event) => setProveedor(event.target.value)}
          fullWidth
          disabled={pending}
        />

        <TextField
          id="descripcion"
          name="descripcion"
          label="Descripción"
          value={descripcion}
          onChange={(event) => setDescripcion(event.target.value)}
          required
          fullWidth
          disabled={pending}
          sx={{ gridColumn: { md: "1 / -1" } }}
        />

        <TextField
          id="factura"
          name="factura"
          label="Factura / referencia"
          value={factura}
          onChange={(event) => setFactura(event.target.value)}
          fullWidth
          disabled={pending}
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
        />

        <TextField
          id="montoBs"
          name="montoBs"
          label="Monto (Bs)"
          value={montoBs}
          onChange={(event) => setMontoBs(event.target.value)}
          placeholder="0,00"
          fullWidth
          disabled={pending}
          error={montoBsError}
          helperText={
            montoBsError
              ? "Monto inválido. Usa hasta dos decimales."
              : "Puedes usar coma o punto decimal."
          }
          slotProps={{ htmlInput: { inputMode: "decimal" } }}
        />

        <TextField
          id="tasa"
          name="tasa"
          label="Tasa (Bs/USD)"
          value={tasa}
          onChange={(event) => setTasa(event.target.value)}
          placeholder="0,0000"
          fullWidth
          disabled={pending}
          error={tasaError}
          helperText={
            tasaError
              ? "Tasa inválida. Usa hasta cuatro decimales."
              : "Opcional. Se usa para calcular el monto en dólares."
          }
          slotProps={{ htmlInput: { inputMode: "decimal" } }}
        />

        <TextField
          id="montoUsd"
          name="montoUsd"
          label="Monto (USD)"
          value={montoUsd}
          onChange={(event) => setMontoUsd(event.target.value)}
          placeholder="0,00"
          fullWidth
          disabled={pending}
          error={montoUsdError}
          helperText={
            montoUsdError
              ? "Monto inválido. Usa hasta dos decimales."
              : "Si lo dejas vacío y hay tasa, se calcula automáticamente."
          }
          slotProps={{ htmlInput: { inputMode: "decimal" } }}
        />
      </Box>

      {montoVacio ? (
        <Alert severity="info">
          Indica un monto en bolívares o en dólares mayor que cero.
        </Alert>
      ) : null}

      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={1.5}
        sx={{ justifyContent: "flex-end" }}
      >
        <Button
          component={NextLink}
          href={
            periodoId
              ? `/panel/egresos?periodo=${encodeURIComponent(periodoId)}`
              : "/panel/egresos"
          }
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
          {pending ? "Registrando egreso..." : "Registrar egreso"}
        </Button>
      </Stack>
    </Stack>
  );
}
