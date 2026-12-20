import AddCircleOutlinedIcon from "@mui/icons-material/AddCircleOutlined";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Chip from "@mui/material/Chip";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";

import NextLink from "@/components/next-link";
import {
  CLASIFICACION_PAGO_LABELS,
  ESTADO_PAGO_LABELS,
  METODO_PAGO_LABELS,
  formatPeriodo,
  formatTasa,
} from "@/lib/cobranza";
import { formatBs, formatDate, formatUsd } from "@/lib/format";
import {
  CLASIFICACION_GAS_LABELS,
  ESTADO_CUOTA_LABELS,
  MODALIDAD_GAS_LABELS,
  resumenGas,
  type CuotaGasReporteRow,
  type PagoGasRow,
  type PeriodoGasConfig,
} from "@/lib/gas";

import { generarCuotasGas } from "./actions";
import { ConfigPeriodoForm } from "./config-periodo-form";
import { GasPeriodFilter } from "./gas-period-filter";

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

function estadoCuotaColor(estado: string | null): ChipColor {
  if (estado === "pagada") return "success";
  if (estado === "parcial") return "info";
  if (estado === "pendiente") return "warning";
  if (estado === "cuenta_por_cobrar") return "error";
  return "default";
}

function clasificacionColor(clasificacion: string | null): ChipColor {
  if (clasificacion === "banco") return "primary";
  if (clasificacion === "efectivo") return "success";
  if (clasificacion === "cuenta_por_cobrar") return "error";
  return "default";
}

function pagoEstadoColor(estado: string): ChipColor {
  if (estado === "validado") return "success";
  if (estado === "rechazado" || estado === "devuelto") return "error";
  if (estado === "pendiente") return "warning";
  return "default";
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

type PeriodoItem = {
  id: string;
  anio: number;
  mes: number;
  estado: string;
};

type Props = {
  roleLabel: string;
  periodos: PeriodoItem[];
  selectedPeriodo: PeriodoItem | null;
  config: PeriodoGasConfig | null;
  cuotas: CuotaGasReporteRow[];
  pagos: PagoGasRow[];
  aptosPorId: Record<string, string>;
  aptosConGas: number;
  canRegisterPayment: boolean;
  notice: {
    config: boolean;
    cuotas: boolean;
    pago: "creado" | "idempotente" | null;
    fallo: string | null;
  };
};

export function GasAdmin({
  roleLabel,
  periodos,
  selectedPeriodo,
  config,
  cuotas,
  pagos,
  aptosPorId,
  aptosConGas,
  canRegisterPayment,
  notice,
}: Props) {
  const resumen = resumenGas(cuotas);
  const totalPagos = pagos.reduce(
    (sum, pago) => sum + Number(pago.monto_usd ?? 0),
    0,
  );
  const pagoHref = config
    ? `/panel/gas/pagos/nuevo?periodo_gas=${encodeURIComponent(config.id)}`
    : "/panel/gas/pagos/nuevo";
  const periodoLabel = selectedPeriodo
    ? formatPeriodo(selectedPeriodo.anio, selectedPeriodo.mes)
    : "Sin periodo";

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
            Cuota de gas
          </Typography>
          <Typography color="text.secondary" sx={{ maxWidth: 680 }}>
            Configura el periodo de gas, genera las cuotas por apartamento y
            registra los pagos recibidos.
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
          {canRegisterPayment ? (
            <Button
              component={NextLink}
              href={pagoHref}
              variant="contained"
              startIcon={<AddCircleOutlinedIcon />}
            >
              Registrar pago de gas
            </Button>
          ) : null}
          {periodos.length > 0 && selectedPeriodo ? (
            <GasPeriodFilter
              periodos={periodos}
              selectedPeriodoId={selectedPeriodo.id}
            />
          ) : null}
        </Stack>
      </Stack>

      {notice.fallo === "permiso" ? (
        <Alert severity="error">
          Solo un administrador puede gestionar el gas.
        </Alert>
      ) : notice.fallo === "cuotas" ? (
        <Alert severity="error">
          No se pudieron generar las cuotas de gas. Inténtalo de nuevo.
        </Alert>
      ) : null}

      {notice.config ? (
        <Alert severity="success">Configuración de gas guardada.</Alert>
      ) : null}

      {notice.cuotas ? (
        <Alert severity="success">
          Cuotas de gas generadas para los apartamentos con servicio.
        </Alert>
      ) : null}

      {notice.pago ? (
        <Alert severity="success">
          {notice.pago === "idempotente"
            ? "El pago ya estaba registrado con esos datos; no se duplicó ni se volvió a aplicar."
            : "Pago de gas registrado y aplicado a la cuota."}
        </Alert>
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
          label="Cuotas"
          value={String(resumen.cuotas)}
          detail={periodoLabel}
        />
        <SummaryItem
          label="Total cuota"
          value={formatUsd(resumen.totalUsd)}
          detail={`Facturado ${formatBs(resumen.totalBs)}`}
        />
        <SummaryItem
          label="Recaudado"
          value={formatUsd(resumen.pagadoUsd)}
          detail={`Banco ${formatBs(resumen.bancoBs)} · Efectivo ${formatBs(resumen.efectivoBs)}`}
        />
        <SummaryItem
          label="Pendiente"
          value={formatUsd(resumen.pendienteUsd)}
          detail={`Cuenta por cobrar ${formatBs(resumen.cuentaPorCobrarBs)}`}
        />
      </Box>

      {!selectedPeriodo ? (
        <Alert severity="info">No hay periodos registrados.</Alert>
      ) : (
        <>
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
                    Configuración del periodo de gas
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {aptosConGas} apartamentos tienen servicio de gas.
                  </Typography>
                </Box>
                <Chip
                  size="small"
                  variant="outlined"
                  label={
                    config
                      ? (MODALIDAD_GAS_LABELS[config.modalidad] ??
                        config.modalidad)
                      : "Sin configurar"
                  }
                />
              </Stack>

              <Box sx={{ mt: 2.5 }}>
                {canRegisterPayment ? (
                  <ConfigPeriodoForm
                    periodoId={selectedPeriodo.id}
                    config={config}
                  />
                ) : (
                  <Typography variant="body2" color="text.secondary">
                    Solo un administrador puede modificar la configuración.
                  </Typography>
                )}
              </Box>

              {config && canRegisterPayment ? (
                <Stack
                  direction={{ xs: "column", sm: "row" }}
                  spacing={1.5}
                  sx={{
                    mt: 2.5,
                    alignItems: { xs: "stretch", sm: "center" },
                  }}
                >
                  <form action={generarCuotasGas}>
                    <input
                      type="hidden"
                      name="periodoGasId"
                      value={config.id}
                    />
                    <input
                      type="hidden"
                      name="periodoId"
                      value={selectedPeriodo.id}
                    />
                    <Button type="submit" variant="outlined">
                      Generar cuotas de gas
                    </Button>
                  </form>
                  <Typography variant="body2" color="text.secondary">
                    Crea una cuota por cada apartamento con servicio. No duplica
                    las cuotas ya existentes.
                  </Typography>
                </Stack>
              ) : null}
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
                    Cuotas de gas del periodo
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Monto, pagado y pendiente por apartamento.
                  </Typography>
                </Box>
                <Chip
                  size="small"
                  variant="outlined"
                  label={`${resumen.cuotas} cuotas · ${formatUsd(resumen.totalUsd)}`}
                />
              </Stack>

              {cuotas.length === 0 ? (
                <Alert severity="info" sx={{ mt: 2 }}>
                  {config
                    ? "Aún no se han generado cuotas para este periodo."
                    : "Configura el periodo de gas y genera las cuotas."}
                </Alert>
              ) : (
                <TableContainer
                  sx={{
                    mt: 2,
                    maxHeight: 600,
                    border: 1,
                    borderColor: "divider",
                    borderRadius: 1.5,
                  }}
                >
                  <Table
                    stickyHeader
                    size="small"
                    aria-label={`Cuotas de gas de ${periodoLabel}`}
                    sx={{ minWidth: 820 }}
                  >
                    <TableHead>
                      <TableRow>
                        <TableCell sx={{ whiteSpace: "nowrap" }}>
                          Apto
                        </TableCell>
                        <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                          Cuota USD
                        </TableCell>
                        <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                          Pagado USD
                        </TableCell>
                        <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                          Pendiente USD
                        </TableCell>
                        <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                          Monto Bs
                        </TableCell>
                        <TableCell sx={{ whiteSpace: "nowrap" }}>
                          Clasificación
                        </TableCell>
                        <TableCell sx={{ whiteSpace: "nowrap" }}>
                          Estado
                        </TableCell>
                        <TableCell sx={{ whiteSpace: "nowrap" }}>
                          Observación
                        </TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {cuotas.map((row) => (
                        <TableRow
                          key={row.cuota_gas_id ?? `${row.apto_codigo}`}
                          hover
                        >
                          <TableCell component="th" scope="row">
                            {row.apto_codigo ?? "—"}
                          </TableCell>
                          <TableCell align="right" sx={numberCellSx}>
                            {formatUsd(row.monto_usd)}
                          </TableCell>
                          <TableCell align="right" sx={numberCellSx}>
                            {formatUsd(row.pagado_usd)}
                          </TableCell>
                          <TableCell
                            align="right"
                            sx={{ ...numberCellSx, fontWeight: 600 }}
                          >
                            {formatUsd(row.pendiente_usd)}
                          </TableCell>
                          <TableCell align="right" sx={numberCellSx}>
                            {formatBs(row.monto_bs)}
                          </TableCell>
                          <TableCell>
                            {row.clasificacion ? (
                              <Chip
                                size="small"
                                label={
                                  CLASIFICACION_GAS_LABELS[row.clasificacion] ??
                                  row.clasificacion
                                }
                                color={clasificacionColor(row.clasificacion)}
                                variant="outlined"
                              />
                            ) : (
                              "—"
                            )}
                          </TableCell>
                          <TableCell>
                            <Chip
                              size="small"
                              label={
                                row.estado
                                  ? (ESTADO_CUOTA_LABELS[row.estado] ??
                                    row.estado)
                                  : "—"
                              }
                              color={estadoCuotaColor(row.estado ?? null)}
                              variant="outlined"
                            />
                          </TableCell>
                          <TableCell sx={{ maxWidth: 220 }}>
                            {row.observacion ?? "—"}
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
                    Pagos de gas registrados
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Movimientos de gas del periodo seleccionado.
                  </Typography>
                </Box>
                <Chip
                  size="small"
                  variant="outlined"
                  label={`${pagos.length} pagos · ${formatUsd(totalPagos)}`}
                />
              </Stack>

              {pagos.length === 0 ? (
                <Alert severity="info" sx={{ mt: 2 }}>
                  No hay pagos de gas registrados para este periodo.
                </Alert>
              ) : (
                <TableContainer
                  sx={{
                    mt: 2,
                    maxHeight: 440,
                    border: 1,
                    borderColor: "divider",
                    borderRadius: 1.5,
                  }}
                >
                  <Table
                    stickyHeader
                    size="small"
                    aria-label="Pagos de gas registrados"
                    sx={{ minWidth: 1040 }}
                  >
                    <TableHead>
                      <TableRow>
                        <TableCell sx={{ whiteSpace: "nowrap" }}>
                          Fecha
                        </TableCell>
                        <TableCell sx={{ whiteSpace: "nowrap" }}>
                          Apartamento
                        </TableCell>
                        <TableCell sx={{ whiteSpace: "nowrap" }}>
                          Método
                        </TableCell>
                        <TableCell sx={{ whiteSpace: "nowrap" }}>
                          Referencia
                        </TableCell>
                        <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                          Monto USD
                        </TableCell>
                        <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                          Monto Bs
                        </TableCell>
                        <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                          Tasa
                        </TableCell>
                        <TableCell sx={{ whiteSpace: "nowrap" }}>
                          Clasificación
                        </TableCell>
                        <TableCell sx={{ whiteSpace: "nowrap" }}>
                          Estado
                        </TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {pagos.map((pago) => (
                        <TableRow key={pago.id} hover>
                          <TableCell sx={{ whiteSpace: "nowrap" }}>
                            {formatDate(pago.fecha_pago)}
                          </TableCell>
                          <TableCell>
                            {pago.apto_id
                              ? (aptosPorId[pago.apto_id] ?? "—")
                              : "—"}
                          </TableCell>
                          <TableCell sx={{ whiteSpace: "nowrap" }}>
                            {METODO_PAGO_LABELS[pago.metodo] ?? pago.metodo}
                          </TableCell>
                          <TableCell>{pago.referencia ?? "—"}</TableCell>
                          <TableCell align="right" sx={numberCellSx}>
                            {formatUsd(pago.monto_usd)}
                          </TableCell>
                          <TableCell align="right" sx={numberCellSx}>
                            {formatBs(pago.monto_bs)}
                          </TableCell>
                          <TableCell align="right" sx={numberCellSx}>
                            {formatTasa(pago.tasa_bcv)}
                          </TableCell>
                          <TableCell sx={{ whiteSpace: "nowrap" }}>
                            {pago.clasificacion
                              ? (CLASIFICACION_PAGO_LABELS[
                                  pago.clasificacion
                                ] ?? pago.clasificacion)
                              : "—"}
                          </TableCell>
                          <TableCell>
                            <Chip
                              size="small"
                              label={
                                ESTADO_PAGO_LABELS[pago.estado] ?? pago.estado
                              }
                              color={pagoEstadoColor(pago.estado)}
                              variant="outlined"
                            />
                          </TableCell>
                        </TableRow>
                      ))}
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
