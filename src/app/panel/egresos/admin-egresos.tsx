import AddCircleOutlinedIcon from "@mui/icons-material/AddCircleOutlined";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Chip from "@mui/material/Chip";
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
import { formatBs, formatDate, formatUsd } from "@/lib/format";
import {
  CONCEPTO_PAGO_CUENTA,
  CUENTA_LABELS,
  IMPUTACION_EGRESO_LABELS,
  TIPO_EGRESO_LABELS,
  type ConciliacionRow,
  type EgresoRow,
  type FinanzasReporteRow,
  type LocalesSaldoRow,
  type MovimientoBancoRow,
  type OtroIngresoRow,
  type PagoConciliacion,
} from "@/lib/egresos";

import { conciliarMovimiento } from "./actions";
import { EgresosPeriodFilter } from "./period-filter";

type ChipColor =
  | "default"
  | "primary"
  | "secondary"
  | "error"
  | "info"
  | "success"
  | "warning";

const numberCellSx = {
  whiteSpace: "nowrap",
  fontVariantNumeric: "tabular-nums",
} as const;

type PeriodoItem = {
  id: string;
  anio: number;
  mes: number;
  estado: string;
};

type SaldoReal = {
  saldo_banco: number | null;
  fecha: string;
  cuenta: string;
} | null;

function num(value: number | string | null | undefined): number {
  if (value == null || value === "") return 0;
  return Number(value);
}

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function SummaryItem({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <Box
      sx={{ p: { xs: 2, sm: 2.5 }, bgcolor: "background.paper", minWidth: 0 }}
    >
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Typography
        variant="h5"
        component="p"
        sx={{
          mt: 0.75,
          fontWeight: 700,
          letterSpacing: "-0.02em",
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {value}
      </Typography>
      <Typography variant="caption" color="text.secondary">
        {detail}
      </Typography>
    </Box>
  );
}

function gastoNetoColor(value: number): ChipColor {
  if (value > 0) return "success";
  if (value < 0) return "error";
  return "default";
}

type Props = {
  roleLabel: string;
  periodos: PeriodoItem[];
  selectedPeriodo: PeriodoItem | null;
  egresos: EgresoRow[];
  otrosIngresos: OtroIngresoRow[];
  movimientos: MovimientoBancoRow[];
  finanzas: FinanzasReporteRow | null;
  localesSaldo: LocalesSaldoRow | null;
  conciliacion: ConciliacionRow | null;
  pagos: PagoConciliacion[];
  saldoReal: SaldoReal;
  canManage: boolean;
  notice: {
    guardado: string | null;
    reintento: boolean;
    fallo: string | null;
  };
};

export function EgresosAdmin({
  roleLabel,
  periodos,
  selectedPeriodo,
  egresos,
  otrosIngresos,
  movimientos,
  finanzas,
  localesSaldo,
  conciliacion,
  pagos,
  saldoReal,
  canManage,
  notice,
}: Props) {
  const periodoLabel = selectedPeriodo
    ? formatPeriodo(selectedPeriodo.anio, selectedPeriodo.mes)
    : "Sin periodo";
  const periodoQuery = selectedPeriodo
    ? `?periodo=${encodeURIComponent(selectedPeriodo.id)}`
    : "";

  const ingresosCondBs = num(finanzas?.ingresos_condominio_bs);
  const ingresosCondUsd = num(finanzas?.ingresos_condominio_usd);
  const ingresosGasBs = num(finanzas?.ingresos_gas_bs);
  const ingresosGasUsd = num(finanzas?.ingresos_gas_usd);
  const ingresosLocBs = num(finanzas?.ingresos_locales_bs);
  const ingresosLocUsd = num(finanzas?.ingresos_locales_usd);
  const otrosBs = num(finanzas?.otros_ingresos_bs);
  const otrosUsd = num(finanzas?.otros_ingresos_usd);
  const egresosCondBs = num(finanzas?.egresos_condominio_bs);
  const egresosCondUsd = num(finanzas?.egresos_condominio_usd);
  const egresosGasBs = num(finanzas?.egresos_gas_bs);
  const egresosGasUsd = num(finanzas?.egresos_gas_usd);
  const egresosLocBs = num(finanzas?.egresos_locales_bs);
  const egresosLocUsd = num(finanzas?.egresos_locales_usd);
  const egresosFijosBs = num(finanzas?.egresos_fijos_bs);
  const egresosVarBs = num(finanzas?.egresos_variables_bs);
  const egresosTotalBs = num(finanzas?.egresos_total_bs);
  const egresosTotalUsd = num(finanzas?.egresos_total_usd);

  const ingresosTotalBs = round2(
    ingresosCondBs + ingresosGasBs + ingresosLocBs + otrosBs,
  );
  const ingresosTotalUsd = round2(
    ingresosCondUsd + ingresosGasUsd + ingresosLocUsd + otrosUsd,
  );
  const resultadoBs = round2(ingresosTotalBs - egresosTotalBs);
  const resultadoUsd = round2(ingresosTotalUsd - egresosTotalUsd);

  const gasDiferenciaBs = round2(ingresosGasBs - egresosGasBs);

  const pagoById = new Map(pagos.map((pago) => [pago.id, pago]));

  function pagoLabel(pago: PagoConciliacion): string {
    const concepto = CONCEPTO_PAGO_CUENTA[pago.concepto] ?? pago.concepto;
    const ref = pago.referencia ? ` · ${pago.referencia}` : "";
    return `${formatDate(pago.fecha_pago)} · ${concepto} · ${formatBs(pago.monto_bs)}${ref}`;
  }

  const totalEgresos = egresos.reduce(
    (sum, row) => sum + num(row.monto_usd),
    0,
  );
  const totalOtros = otrosIngresos.reduce(
    (sum, row) => sum + num(row.monto_usd),
    0,
  );

  return (
    <Stack spacing={3}>
      <Stack
        direction={{ xs: "column", md: "row" }}
        spacing={2}
        sx={{
          justifyContent: "space-between",
          alignItems: { xs: "stretch", md: "flex-end" },
        }}
      >
        <Stack spacing={0.75}>
          <Typography
            variant="overline"
            color="primary.main"
            sx={{ letterSpacing: 1.5 }}
          >
            {roleLabel}
          </Typography>
          <Typography variant="h4" component="h1">
            Ingresos, egresos y conciliación
          </Typography>
          <Typography color="text.secondary" sx={{ maxWidth: 720 }}>
            Registra egresos por cuenta, otros ingresos y movimientos del estado
            de cuenta, y consulta el estado financiero mensual.
          </Typography>
        </Stack>
        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={1.5}
          sx={{
            alignItems: { xs: "stretch", sm: "center" },
            flexWrap: "wrap",
          }}
        >
          {canManage ? (
            <>
              <Button
                component={NextLink}
                href={`/panel/egresos/nuevo${periodoQuery}`}
                variant="contained"
                startIcon={<AddCircleOutlinedIcon />}
              >
                Registrar egreso
              </Button>
              <Button
                component={NextLink}
                href={`/panel/egresos/otros-ingresos/nuevo${periodoQuery}`}
                variant="outlined"
              >
                Otro ingreso
              </Button>
              <Button
                component={NextLink}
                href={`/panel/egresos/movimientos/nuevo${periodoQuery}`}
                variant="outlined"
              >
                Movimiento
              </Button>
            </>
          ) : null}
          {periodos.length > 0 && selectedPeriodo ? (
            <EgresosPeriodFilter
              periodos={periodos}
              selectedPeriodoId={selectedPeriodo.id}
            />
          ) : null}
        </Stack>
      </Stack>

      {notice.fallo === "permiso" ? (
        <Alert severity="error">
          Solo un administrador puede gestionar los egresos.
        </Alert>
      ) : notice.fallo === "conciliar" ? (
        <Alert severity="error">
          No se pudo actualizar la conciliación. Inténtalo de nuevo.
        </Alert>
      ) : null}

      {notice.guardado === "egreso" ? (
        <Alert severity="success">
          {notice.reintento
            ? "El egreso ya estaba registrado; no se duplicó."
            : "Egreso registrado."}
        </Alert>
      ) : notice.guardado === "ingreso" ? (
        <Alert severity="success">
          {notice.reintento
            ? "El ingreso ya estaba registrado; no se duplicó."
            : "Otro ingreso registrado."}
        </Alert>
      ) : notice.guardado === "movimiento" ? (
        <Alert severity="success">
          {notice.reintento
            ? "El movimiento ya estaba registrado; no se duplicó."
            : "Movimiento bancario registrado."}
        </Alert>
      ) : notice.guardado === "conciliacion" ? (
        <Alert severity="success">Conciliación actualizada.</Alert>
      ) : null}

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "repeat(2, minmax(0, 1fr))",
            lg: "repeat(4, minmax(0, 1fr))",
          },
          gap: "1px",
          border: 1,
          borderColor: "divider",
          borderRadius: 2,
          bgcolor: "divider",
          overflow: "hidden",
        }}
      >
        <SummaryItem
          label="Saldo real"
          value={saldoReal ? formatBs(saldoReal.saldo_banco) : "—"}
          detail={
            saldoReal
              ? `Última fila ${formatDate(saldoReal.fecha)} · ${CUENTA_LABELS[
                  saldoReal.cuenta as keyof typeof CUENTA_LABELS
                ] ?? saldoReal.cuenta}`
              : "Sin saldo de referencia"
          }
        />
        <SummaryItem
          label="Ingresos"
          value={formatBs(ingresosTotalBs)}
          detail={`Equivale a ${formatUsd(ingresosTotalUsd)}`}
        />
        <SummaryItem
          label="Egresos"
          value={formatBs(egresosTotalBs)}
          detail={`Equivale a ${formatUsd(egresosTotalUsd)}`}
        />
        <SummaryItem
          label="Resultado"
          value={formatBs(resultadoBs)}
          detail={`Equivale a ${formatUsd(resultadoUsd)}`}
        />
      </Box>

      {!selectedPeriodo ? (
        <Alert severity="info">No hay periodos registrados.</Alert>
      ) : (
        <>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "minmax(0, 1fr)",
                lg: "repeat(2, minmax(0, 1fr))",
              },
              gap: 3,
            }}
          >
            <Card>
              <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
                <Stack
                  direction="row"
                  spacing={1}
                  sx={{
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <Box>
                    <Typography variant="h6" component="h2">
                      Estado financiero
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Ingresos y egresos por cuenta · {periodoLabel}
                    </Typography>
                  </Box>
                  <Chip
                    size="small"
                    variant="outlined"
                    color={gastoNetoColor(resultadoBs)}
                    label={`Resultado ${formatBs(resultadoBs)}`}
                  />
                </Stack>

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
                    aria-label="Estado financiero mensual"
                    sx={{ minWidth: 460 }}
                  >
                    <TableHead>
                      <TableRow>
                        <TableCell>Cuenta</TableCell>
                        <TableCell align="right">Ingresos Bs</TableCell>
                        <TableCell align="right">Egresos Bs</TableCell>
                        <TableCell align="right">Neto Bs</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {[
                        {
                          label: "Condominio",
                          ing: ingresosCondBs,
                          egr: egresosCondBs,
                          ingUsd: ingresosCondUsd,
                          egrUsd: egresosCondUsd,
                        },
                        {
                          label: "Gas",
                          ing: ingresosGasBs,
                          egr: egresosGasBs,
                          ingUsd: ingresosGasUsd,
                          egrUsd: egresosGasUsd,
                        },
                        {
                          label: "Locales",
                          ing: ingresosLocBs,
                          egr: egresosLocBs,
                          ingUsd: ingresosLocUsd,
                          egrUsd: egresosLocUsd,
                        },
                        {
                          label: "Otros ingresos",
                          ing: otrosBs,
                          egr: 0,
                          ingUsd: otrosUsd,
                          egrUsd: 0,
                        },
                      ].map((fila) => (
                        <TableRow key={fila.label} hover>
                          <TableCell component="th" scope="row">
                            {fila.label}
                          </TableCell>
                          <TableCell align="right" sx={numberCellSx}>
                            {formatBs(fila.ing)}
                          </TableCell>
                          <TableCell align="right" sx={numberCellSx}>
                            {formatBs(fila.egr)}
                          </TableCell>
                          <TableCell align="right" sx={numberCellSx}>
                            {formatBs(round2(fila.ing - fila.egr))}
                          </TableCell>
                        </TableRow>
                      ))}
                      <TableRow>
                        <TableCell component="th" scope="row" sx={{ fontWeight: 700 }}>
                          Total
                        </TableCell>
                        <TableCell align="right" sx={{ ...numberCellSx, fontWeight: 700 }}>
                          {formatBs(ingresosTotalBs)}
                        </TableCell>
                        <TableCell align="right" sx={{ ...numberCellSx, fontWeight: 700 }}>
                          {formatBs(egresosTotalBs)}
                        </TableCell>
                        <TableCell align="right" sx={{ ...numberCellSx, fontWeight: 700 }}>
                          {formatBs(resultadoBs)}
                        </TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </TableContainer>
                <Stack
                  direction={{ xs: "column", sm: "row" }}
                  spacing={2}
                  sx={{ mt: 1.5, flexWrap: "wrap" }}
                >
                  <Typography variant="body2" color="text.secondary">
                    Egresos fijos: <strong>{formatBs(egresosFijosBs)}</strong>
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Egresos variables: <strong>{formatBs(egresosVarBs)}</strong>
                  </Typography>
                </Stack>
              </CardContent>
            </Card>

            <Stack spacing={3}>
              <Card>
                <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
                  <Typography variant="h6" component="h2">
                    Saldo de la cuenta de locales (RF-40)
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Saldo inicial, ingresos, egresos y saldo final del periodo.
                  </Typography>
                  {!localesSaldo ? (
                    <Alert severity="info" sx={{ mt: 2 }}>
                      Sin movimientos de locales para este periodo.
                    </Alert>
                  ) : (
                    <Box
                      sx={{
                        mt: 2,
                        display: "grid",
                        gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                        gap: 1.5,
                      }}
                    >
                      <Typography variant="body2">
                        Saldo inicial:{" "}
                        <strong>{formatBs(localesSaldo.saldo_inicial_bs)}</strong>
                      </Typography>
                      <Typography variant="body2">
                        Ingresos:{" "}
                        <strong>{formatBs(localesSaldo.ingresos_bs)}</strong>
                      </Typography>
                      <Typography variant="body2">
                        Egresos:{" "}
                        <strong>{formatBs(localesSaldo.egresos_bs)}</strong>
                      </Typography>
                      <Typography variant="body2">
                        Saldo final:{" "}
                        <strong>{formatBs(localesSaldo.saldo_final_bs)}</strong>
                      </Typography>
                    </Box>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
                  <Stack
                    direction="row"
                    spacing={1}
                    sx={{
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <Box>
                      <Typography variant="h6" component="h2">
                        Gas: proveedor vs recaudado (RF-34)
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        Lo pagado al proveedor frente a lo recaudado a los
                        apartamentos.
                      </Typography>
                    </Box>
                    <Chip
                      size="small"
                      variant="outlined"
                      color={gastoNetoColor(gasDiferenciaBs)}
                      label={`Diferencia ${formatBs(gasDiferenciaBs)}`}
                    />
                  </Stack>
                  <Stack
                    direction={{ xs: "column", sm: "row" }}
                    spacing={2}
                    sx={{ mt: 2, flexWrap: "wrap" }}
                  >
                    <Typography variant="body2">
                      Recaudado: <strong>{formatBs(ingresosGasBs)}</strong>
                    </Typography>
                    <Typography variant="body2">
                      Pagado al proveedor: <strong>{formatBs(egresosGasBs)}</strong>
                    </Typography>
                  </Stack>
                </CardContent>
              </Card>
            </Stack>
          </Box>

          <Card>
            <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
              <Stack
                direction={{ xs: "column", sm: "row" }}
                spacing={1}
                sx={{
                  justifyContent: "space-between",
                  alignItems: { xs: "flex-start", sm: "center" },
                }}
              >
                <Box>
                  <Typography variant="h6" component="h2">
                    Egresos del periodo
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Egresos registrados por cuenta e imputación.
                  </Typography>
                </Box>
                <Chip
                  size="small"
                  variant="outlined"
                  label={`${egresos.length} egresos · ${formatUsd(totalEgresos)}`}
                />
              </Stack>

              {egresos.length === 0 ? (
                <Alert severity="info" sx={{ mt: 2 }}>
                  No hay egresos registrados en este periodo.
                </Alert>
              ) : (
                <TableContainer
                  sx={{
                    mt: 2,
                    maxHeight: 560,
                    border: 1,
                    borderColor: "divider",
                    borderRadius: 1.5,
                  }}
                >
                  <Table
                    stickyHeader
                    size="small"
                    aria-label={`Egresos de ${periodoLabel}`}
                    sx={{ minWidth: 1080 }}
                  >
                    <TableHead>
                      <TableRow>
                        <TableCell sx={{ whiteSpace: "nowrap" }}>Fecha</TableCell>
                        <TableCell sx={{ whiteSpace: "nowrap" }}>
                          Descripción
                        </TableCell>
                        <TableCell sx={{ whiteSpace: "nowrap" }}>
                          Cuenta
                        </TableCell>
                        <TableCell sx={{ whiteSpace: "nowrap" }}>
                          Imputación
                        </TableCell>
                        <TableCell sx={{ whiteSpace: "nowrap" }}>Tipo</TableCell>
                        <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                          Monto Bs
                        </TableCell>
                        <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                          Monto USD
                        </TableCell>
                        <TableCell sx={{ whiteSpace: "nowrap" }}>
                          Proveedor
                        </TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {egresos.map((row) => (
                        <TableRow key={row.id} hover>
                          <TableCell sx={{ whiteSpace: "nowrap" }}>
                            {formatDate(row.fecha)}
                          </TableCell>
                          <TableCell sx={{ minWidth: 240 }}>
                            {row.descripcion}
                            {row.factura ? (
                              <Typography
                                variant="caption"
                                color="text.secondary"
                                sx={{ display: "block" }}
                              >
                                Ref. {row.factura}
                              </Typography>
                            ) : null}
                          </TableCell>
                          <TableCell sx={{ whiteSpace: "nowrap" }}>
                            {CUENTA_LABELS[row.cuenta_origen] ??
                              row.cuenta_origen}
                          </TableCell>
                          <TableCell sx={{ whiteSpace: "nowrap" }}>
                            {IMPUTACION_EGRESO_LABELS[row.imputado_a] ??
                              row.imputado_a}
                          </TableCell>
                          <TableCell sx={{ whiteSpace: "nowrap" }}>
                            {TIPO_EGRESO_LABELS[row.tipo] ?? row.tipo}
                          </TableCell>
                          <TableCell align="right" sx={numberCellSx}>
                            {formatBs(row.monto_bs)}
                          </TableCell>
                          <TableCell align="right" sx={numberCellSx}>
                            {formatUsd(row.monto_usd)}
                          </TableCell>
                          <TableCell>{row.proveedor ?? "—"}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
              <Stack
                direction={{ xs: "column", sm: "row" }}
                spacing={1}
                sx={{
                  justifyContent: "space-between",
                  alignItems: { xs: "flex-start", sm: "center" },
                }}
              >
                <Box>
                  <Typography variant="h6" component="h2">
                    Otros ingresos
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Ingresos no provenientes de cuotas (efectivo u otros).
                  </Typography>
                </Box>
                <Chip
                  size="small"
                  variant="outlined"
                  label={`${otrosIngresos.length} ingresos · ${formatUsd(totalOtros)}`}
                />
              </Stack>

              {otrosIngresos.length === 0 ? (
                <Alert severity="info" sx={{ mt: 2 }}>
                  No hay otros ingresos registrados en este periodo.
                </Alert>
              ) : (
                <TableContainer
                  sx={{
                    mt: 2,
                    maxHeight: 360,
                    border: 1,
                    borderColor: "divider",
                    borderRadius: 1.5,
                  }}
                >
                  <Table
                    stickyHeader
                    size="small"
                    aria-label={`Otros ingresos de ${periodoLabel}`}
                    sx={{ minWidth: 720 }}
                  >
                    <TableHead>
                      <TableRow>
                        <TableCell sx={{ whiteSpace: "nowrap" }}>Fecha</TableCell>
                        <TableCell sx={{ whiteSpace: "nowrap" }}>
                          Cuenta
                        </TableCell>
                        <TableCell sx={{ whiteSpace: "nowrap" }}>
                          Concepto
                        </TableCell>
                        <TableCell sx={{ whiteSpace: "nowrap" }}>
                          Referencia
                        </TableCell>
                        <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                          Monto Bs
                        </TableCell>
                        <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                          Monto USD
                        </TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {otrosIngresos.map((row) => (
                        <TableRow key={row.id} hover>
                          <TableCell sx={{ whiteSpace: "nowrap" }}>
                            {formatDate(row.fecha)}
                          </TableCell>
                          <TableCell sx={{ whiteSpace: "nowrap" }}>
                            {CUENTA_LABELS[row.cuenta] ?? row.cuenta}
                          </TableCell>
                          <TableCell>{row.concepto}</TableCell>
                          <TableCell>{row.referencia ?? "—"}</TableCell>
                          <TableCell align="right" sx={numberCellSx}>
                            {formatBs(row.monto_bs)}
                          </TableCell>
                          <TableCell align="right" sx={numberCellSx}>
                            {formatUsd(row.monto_usd)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
              <Stack
                direction={{ xs: "column", sm: "row" }}
                spacing={1}
                sx={{
                  justifyContent: "space-between",
                  alignItems: { xs: "flex-start", sm: "center" },
                }}
              >
                <Box>
                  <Typography variant="h6" component="h2">
                    Conciliación bancaria (manual)
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Movimientos del estado de cuenta y su vínculo con los pagos
                    registrados.
                  </Typography>
                </Box>
                <Stack
                  direction="row"
                  spacing={1}
                  sx={{ flexWrap: "wrap", gap: 1 }}
                >
                  <Chip
                    size="small"
                    variant="outlined"
                    color={
                      num(conciliacion?.movimientos_sin_pago) > 0
                        ? "warning"
                        : "default"
                    }
                    label={`Movimientos sin pago: ${num(
                      conciliacion?.movimientos_sin_pago,
                    )}`}
                  />
                  <Chip
                    size="small"
                    variant="outlined"
                    color={
                      num(conciliacion?.pagos_sin_movimiento) > 0
                        ? "warning"
                        : "default"
                    }
                    label={`Pagos sin movimiento: ${num(
                      conciliacion?.pagos_sin_movimiento,
                    )}`}
                  />
                  <Chip
                    size="small"
                    variant="outlined"
                    label={`Sin conciliar: ${formatBs(
                      conciliacion?.monto_sin_conciliar_bs,
                    )}`}
                  />
                </Stack>
              </Stack>

              {movimientos.length === 0 ? (
                <Alert severity="info" sx={{ mt: 2 }}>
                  No hay movimientos bancarios registrados en este periodo.
                </Alert>
              ) : (
                <TableContainer
                  sx={{
                    mt: 2,
                    maxHeight: 480,
                    border: 1,
                    borderColor: "divider",
                    borderRadius: 1.5,
                  }}
                >
                  <Table
                    stickyHeader
                    size="small"
                    aria-label="Movimientos bancarios"
                    sx={{ minWidth: 1080 }}
                  >
                    <TableHead>
                      <TableRow>
                        <TableCell sx={{ whiteSpace: "nowrap" }}>Fecha</TableCell>
                        <TableCell sx={{ whiteSpace: "nowrap" }}>
                          Cuenta
                        </TableCell>
                        <TableCell sx={{ whiteSpace: "nowrap" }}>
                          Descripción
                        </TableCell>
                        <TableCell sx={{ whiteSpace: "nowrap" }}>
                          Referencia
                        </TableCell>
                        <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                          Monto Bs
                        </TableCell>
                        <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                          Saldo Bs
                        </TableCell>
                        <TableCell sx={{ whiteSpace: "nowrap" }}>
                          Estado
                        </TableCell>
                        <TableCell sx={{ whiteSpace: "nowrap" }}>
                          Pago vinculado
                        </TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {movimientos.map((mov) => {
                        const pagoVinculado = mov.pago_id
                          ? pagoById.get(mov.pago_id)
                          : null;
                        return (
                          <TableRow key={mov.id} hover>
                            <TableCell sx={{ whiteSpace: "nowrap" }}>
                              {formatDate(mov.fecha)}
                            </TableCell>
                            <TableCell sx={{ whiteSpace: "nowrap" }}>
                              {CUENTA_LABELS[mov.cuenta] ?? mov.cuenta}
                            </TableCell>
                            <TableCell sx={{ minWidth: 200 }}>
                              {mov.descripcion ?? "—"}
                            </TableCell>
                            <TableCell>{mov.referencia ?? "—"}</TableCell>
                            <TableCell align="right" sx={numberCellSx}>
                              {formatBs(mov.monto_bs)}
                            </TableCell>
                            <TableCell align="right" sx={numberCellSx}>
                              {mov.saldo_banco != null
                                ? formatBs(mov.saldo_banco)
                                : "—"}
                            </TableCell>
                            <TableCell>
                              <Chip
                                size="small"
                                variant="outlined"
                                color={mov.conciliado ? "success" : "warning"}
                                label={
                                  mov.conciliado ? "Conciliado" : "Por conciliar"
                                }
                              />
                            </TableCell>
                            <TableCell>
                              {!canManage ? (
                                pagoVinculado ? pagoLabel(pagoVinculado) : "—"
                              ) : mov.pago_id && pagoVinculado ? (
                                <Stack spacing={1} sx={{ alignItems: "flex-start" }}>
                                  <Typography variant="body2">
                                    {pagoLabel(pagoVinculado)}
                                  </Typography>
                                  <form action={conciliarMovimiento}>
                                    <input
                                      type="hidden"
                                      name="periodoId"
                                      value={selectedPeriodo.id}
                                    />
                                    <input
                                      type="hidden"
                                      name="movimientoId"
                                      value={mov.id}
                                    />
                                    <input type="hidden" name="pagoId" value="" />
                                    <Button type="submit" size="small" variant="text">
                                      Desvincular
                                    </Button>
                                  </form>
                                </Stack>
                              ) : (
                                <form action={conciliarMovimiento}>
                                  <input
                                    type="hidden"
                                    name="periodoId"
                                    value={selectedPeriodo.id}
                                  />
                                  <input
                                    type="hidden"
                                    name="movimientoId"
                                    value={mov.id}
                                  />
                                  <Stack
                                    direction="row"
                                    spacing={1}
                                    sx={{ alignItems: "center" }}
                                  >
                                    <TextField
                                      select
                                      size="small"
                                      name="pagoId"
                                      defaultValue=""
                                      sx={{ minWidth: 220 }}
                                      slotProps={{
                                        select: {
                                          native: false,
                                        },
                                      }}
                                    >
                                      <MenuItem value="">
                                        <em>Sin pago</em>
                                      </MenuItem>
                                      {pagos.map((pago) => (
                                        <MenuItem key={pago.id} value={pago.id}>
                                          {pagoLabel(pago)}
                                        </MenuItem>
                                      ))}
                                    </TextField>
                                    <Button type="submit" size="small" variant="outlined">
                                      Vincular
                                    </Button>
                                  </Stack>
                                </form>
                              )}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </Stack>
  );
}
