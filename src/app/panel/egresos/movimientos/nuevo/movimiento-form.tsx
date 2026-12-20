"use client";

import { useActionState, useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import MenuItem from "@mui/material/MenuItem";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";

import NextLink from "@/components/next-link";
import {
  parseMontoBsCents,
  parseTasaBcvUnits,
  parseUsdCents,
} from "@/lib/cobranza-pagos";
import {
  CUENTA_OPTIONS,
  type Cuenta,
  type PagoOpcion,
} from "@/lib/egresos";

import { registrarMovimientoBanco, type MovimientoFormState } from "../../actions";

const initialState: MovimientoFormState = {};

type Props = {
  periodoId: string;
  periodoLabel: string;
  pagos: PagoOpcion[];
  defaultPagoId: string;
  today: string;
  idempotencyKey: string;
};

export function MovimientoForm({
  periodoId,
  periodoLabel,
  pagos,
  defaultPagoId,
  today,
  idempotencyKey,
}: Props) {
  const [state, formAction, pending] = useActionState(
    registrarMovimientoBanco,
    initialState,
  );
  const [cuenta, setCuenta] = useState<Cuenta>("condominio");
  const [fecha, setFecha] = useState(today);
  const [descripcion, setDescripcion] = useState("");
  const [referencia, setReferencia] = useState("");
  const [montoBs, setMontoBs] = useState("");
  const [tasa, setTasa] = useState("");
  const [montoUsd, setMontoUsd] = useState("");
  const [saldoBanco, setSaldoBanco] = useState("");
  const [pagoId, setPagoId] = useState(defaultPagoId);

  const montoBsCents = parseMontoBsCents(montoBs);
  const montoBsError =
    montoBs.trim() !== "" && (montoBsCents == null || montoBsCents === 0);
  const montoUsdCents =
    montoUsd.trim() === "" ? null : parseUsdCents(montoUsd);
  const montoUsdError = montoUsd.trim() !== "" && montoUsdCents == null;
  const tasaUnits = tasa.trim() === "" ? null : parseTasaBcvUnits(tasa);
  const tasaError = tasa.trim() !== "" && (tasaUnits == null || tasaUnits <= 0);
  const saldoCents =
    saldoBanco.trim() === "" ? null : parseMontoBsCents(saldoBanco);
  const saldoError = saldoBanco.trim() !== "" && saldoCents == null;
  const fechaError = !fecha || fecha > today;

  const canSubmit = Boolean(
    !pending &&
      cuenta &&
      !fechaError &&
      montoBs.trim() !== "" &&
      !montoBsError &&
      montoBsCents != null &&
      montoBsCents !== 0 &&
      !montoUsdError &&
      !tasaError &&
      !saldoError,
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
      <input type="hidden" name="periodoId" value={periodoId} />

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
          label="Periodo"
          value={periodoLabel}
          fullWidth
          disabled
          slotProps={{ inputLabel: { shrink: true } }}
        />

        <TextField
          id="cuenta"
          name="cuenta"
          label="Cuenta"
          select
          value={cuenta}
          onChange={(event) => setCuenta(event.target.value as Cuenta)}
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
          id="fecha"
          name="fecha"
          label="Fecha del movimiento"
          type="date"
          value={fecha}
          onChange={(event) => setFecha(event.target.value)}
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
          id="pagoId"
          name="pagoId"
          label="Pago vinculado (opcional)"
          select
          value={pagoId}
          onChange={(event) => setPagoId(event.target.value)}
          fullWidth
          disabled={pending || pagos.length === 0}
          helperText={
            pagos.length === 0
              ? "Este periodo no tiene pagos para vincular."
              : "Si lo vinculas, el movimiento queda conciliado."
          }
        >
          <MenuItem value="">
            <em>Sin pago</em>
          </MenuItem>
          {pagos.map((pago) => (
            <MenuItem key={pago.id} value={pago.id}>
              {pago.label}
            </MenuItem>
          ))}
        </TextField>

        <TextField
          id="descripcion"
          name="descripcion"
          label="Descripción"
          value={descripcion}
          onChange={(event) => setDescripcion(event.target.value)}
          fullWidth
          disabled={pending}
          sx={{ gridColumn: { md: "1 / -1" } }}
        />

        <TextField
          id="referencia"
          name="referencia"
          label="Referencia"
          value={referencia}
          onChange={(event) => setReferencia(event.target.value)}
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
          required
          fullWidth
          disabled={pending}
          error={montoBsError}
          helperText={
            montoBsError
              ? "Monto inválido. Debe ser distinto de cero (usa signo negativo para débitos)."
              : "Usa signo negativo para débitos o salidas."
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
              : "Opcional."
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
              ? "Monto inválido."
              : "Opcional. Se calcula con la tasa si lo dejas vacío."
          }
          slotProps={{ htmlInput: { inputMode: "decimal" } }}
        />

        <TextField
          id="saldoBanco"
          name="saldoBanco"
          label="Saldo del estado de cuenta (Bs)"
          value={saldoBanco}
          onChange={(event) => setSaldoBanco(event.target.value)}
          placeholder="0,00"
          fullWidth
          disabled={pending}
          error={saldoError}
          helperText={
            saldoError
              ? "Saldo inválido. Usa hasta dos decimales."
              : "Opcional. Saldo real de la fila del banco (RF-45)."
          }
          slotProps={{ htmlInput: { inputMode: "decimal" } }}
        />
      </Box>

      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={1.5}
        sx={{ justifyContent: "flex-end" }}
      >
        <Button
          component={NextLink}
          href={`/panel/egresos?periodo=${encodeURIComponent(periodoId)}`}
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
          {pending ? "Registrando movimiento..." : "Registrar movimiento"}
        </Button>
      </Stack>
    </Stack>
  );
}
