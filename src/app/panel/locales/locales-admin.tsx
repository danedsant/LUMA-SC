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
  ESTADO_CONTRATO_LABELS,
  ESTADO_CUOTA_LABELS,
  estadoContrato,
  pagoVencido,
  resumenLocales,
  type EstadoContrato,
  type LocalReporteRow,
  type PagoLocalRow,
  type PeriodoLocalOption,
} from "@/lib/locales";

import { generarCuotasLocales } from "./actions";
import { LocalesPeriodFilter } from "./locales-period-filter";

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

function estadoContratoColor(estado: EstadoContrato): ChipColor {
  if (estado === "vigente") return "success";
  if (estado === "por_vencer") return "warning";
  if (estado === "vencido") return "error";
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

type Props = {
  roleLabel: string;
  periodos: PeriodoLocalOption[];
  selectedPeriodo: PeriodoLocalOption | null;
  cuotas: LocalReporteRow[];
  pagos: PagoLocalRow[];
  localesPorId: Record<string, string>;
  localesActivos: number;
  canManage: boolean;
  today: string;
  notice: {
    cuotas: boolean;
    pago: "creado" | "idempotente" | null;
    fallo: string | null;
  };
};

export function LocalesAdmin({
  roleLabel,
  periodos,
  selectedPeriodo,
  cuotas,
  pagos,
  localesPorId,
  localesActivos,
  canManage,
  today,
  notice,
}: Props) {
  const resumen = resumenLocales(cuotas);
  const totalPagos = pagos.reduce(
    (sum, pago) => sum + Number(pago.monto_usd ?? 0),
    0,
  );
  const pagoHref = selectedPeriodo
    ? `/panel/locales/pagos/nuevo?periodo=${encodeURIComponent(selectedPeriodo.id)}`
    : "/panel/locales/pagos/nuevo";
  const periodoLabel = selectedPeriodo
    ? formatPeriodo(selectedPeriodo.anio, selectedPeriodo.mes)
    : "Sin periodo";

  const contratosAlerta = new Map<
    string,
    { nombre: string; fin: string | null; estado: EstadoContrato }
  >();
  for (const row of cuotas) {
    if (!row.local_id) continue;
    const estado = estadoContrato(row.contrato_fin ?? null, today);
    if (estado !== "vencido" && estado !== "por_vencer") continue;
    if (contratosAlerta.has(row.local_id)) continue;
    contratosAlerta.set(row.local_id, {
      nombre: row.local_nombre ?? "—",
      fin: row.contrato_fin ?? null,
      estado,
    });
  }
  const contratos = [...contratosAlerta.values()];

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
            Locales comerciales
          </Typography>
          <Typography color="text.secondary" sx={{ maxWidth: 680 }}>
            Genera las cuotas de los locales, controla contratos y registra los
            pagos de alquiler en su cuenta propia.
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
            <Button
              component={NextLink}
              href={pagoHref}
              variant="contained"
              startIcon={<AddCircleOutlinedIcon />}
            >
              Registrar pago de local
            </Button>
          ) : null}
          {periodos.length > 0 && selectedPeriodo ? (
            <LocalesPeriodFilter
              periodos={periodos}
              selectedPeriodoId={selectedPeriodo.id}
            />
          ) : null}
        </Stack>
      </Stack>

      {notice.fallo === "permiso" ? (
        <Alert severity="error">
          Solo un administrador puede gestionar los locales.
        </Alert>
      ) : notice.fallo === "cuotas" ? (
        <Alert severity="error">
          No se pudieron generar las cuotas de locales. Inténtalo de nuevo.
        </Alert>
      ) : null}

      {notice.cuotas ? (
        <Alert severity="success">
          Cuotas de locales generadas para los locales activos.
        </Alert>
      ) : null}

      {notice.pago ? (
        <Alert severity="success">
          {notice.pago === "idempotente"
            ? "El pago ya estaba registrado con esos datos; no se duplicó ni se volvió a aplicar."
            : "Pago de local registrado y aplicado a la cuota."}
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
          detail={`${localesActivos} locales activos · ${periodoLabel}`}
        />
        <SummaryItem
          label="Total cuota"
          value={formatUsd(resumen.totalUsd)}
          detail={`Recibido ${formatBs(resumen.totalBs)}`}
        />
        <SummaryItem
          label="Recaudado"
          value={formatUsd(resumen.pagadoUsd)}
          detail={`Banco ${formatBs(resumen.bancoBs)} · Efectivo ${formatBs(resumen.efectivoBs)}`}
        />
        <SummaryItem
          label="Pendiente"
          value={formatUsd(resumen.pendienteUsd)}
          detail={`${resumen.pendientes} cuotas por cobrar`}
        />
      </Box>

      {contratos.length > 0 ? (
        <Alert severity="warning">
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            Contratos por vencer o vencidos (RF-39)
          </Typography>
          <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
            {contratos.map((contrato) => (
              <Typography component="li" variant="body2" key={contrato.nombre}>
                {contrato.nombre}:{" "}
                {ESTADO_CONTRATO_LABELS[contrato.estado].toLowerCase()}
                {contrato.fin ? ` (${formatDate(contrato.fin)})` : ""}
              </Typography>
            ))}
          </Box>
        </Alert>
      ) : null}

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
                    Cuotas de locales del periodo
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Cuota, pagado, pendiente y vencimiento por local.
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
                  Aún no hay cuotas de locales para este periodo.
                  {canManage && selectedPeriodo.estado === "abierto"
                    ? " Genera las cuotas para crear una por cada local activo."
                    : ""}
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
                    aria-label={`Cuotas de locales de ${periodoLabel}`}
                    sx={{ minWidth: 980 }}
                  >
                    <TableHead>
                      <TableRow>
                        <TableCell sx={{ whiteSpace: "nowrap" }}>
                          Local
                        </TableCell>
                        <TableCell sx={{ whiteSpace: "nowrap" }}>
                          Encargado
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
                          Estado
                        </TableCell>
                        <TableCell sx={{ whiteSpace: "nowrap" }}>
                          Contrato
                        </TableCell>
                        <TableCell sx={{ whiteSpace: "nowrap" }}>
                          Límite de pago
                        </TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {cuotas.map((row) => {
                        const contratoEstado = estadoContrato(
                          row.contrato_fin ?? null,
                          today,
                        );
                        const vencida = pagoVencido(
                          row.estado ?? null,
                          row.fecha_limite_pago ?? null,
                          today,
                        );
                        return (
                          <TableRow
                            key={
                              row.cuota_local_id ??
                              `${row.local_id}-${row.periodo_id}`
                            }
                            hover
                          >
                            <TableCell component="th" scope="row">
                              {row.local_nombre ?? "—"}
                            </TableCell>
                            <TableCell>{row.encargado ?? "—"}</TableCell>
                            <TableCell align="right" sx={numberCellSx}>
                              {formatUsd(row.cuota_usd)}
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
                            <TableCell>
                              <Stack spacing={0.5} sx={{ alignItems: "flex-start" }}>
                                <Chip
                                  size="small"
                                  label={ESTADO_CONTRATO_LABELS[contratoEstado]}
                                  color={estadoContratoColor(contratoEstado)}
                                  variant="outlined"
                                />
                                {row.contrato_fin ? (
                                  <Typography
                                    variant="caption"
                                    color="text.secondary"
                                  >
                                    {formatDate(row.contrato_fin)}
                                  </Typography>
                                ) : null}
                              </Stack>
                            </TableCell>
                            <TableCell>
                              <Stack spacing={0.5} sx={{ alignItems: "flex-start" }}>
                                <Typography variant="body2" sx={{ whiteSpace: "nowrap" }}>
                                  {formatDate(row.fecha_limite_pago)}
                                </Typography>
                                {vencida ? (
                                  <Chip
                                    size="small"
                                    label="Vencida"
                                    color="error"
                                    variant="outlined"
                                  />
                                ) : null}
                              </Stack>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}

              {canManage && selectedPeriodo.estado === "abierto" ? (
                <Stack
                  direction={{ xs: "column", sm: "row" }}
                  spacing={1.5}
                  sx={{
                    mt: 2.5,
                    alignItems: { xs: "stretch", sm: "center" },
                  }}
                >
                  <form action={generarCuotasLocales}>
                    <input
                      type="hidden"
                      name="periodoId"
                      value={selectedPeriodo.id}
                    />
                    <Button type="submit" variant="outlined">
                      Generar cuotas de locales
                    </Button>
                  </form>
                  <Typography variant="body2" color="text.secondary">
                    Crea una cuota por cada local activo. No duplica las cuotas
                    ya existentes.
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
                    Pagos de locales registrados
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Movimientos de locales del periodo seleccionado.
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
                  No hay pagos de locales registrados para este periodo.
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
                    aria-label="Pagos de locales registrados"
                    sx={{ minWidth: 1040 }}
                  >
                    <TableHead>
                      <TableRow>
                        <TableCell sx={{ whiteSpace: "nowrap" }}>
                          Fecha
                        </TableCell>
                        <TableCell sx={{ whiteSpace: "nowrap" }}>
                          Local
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
                            {pago.local_id
                              ? (localesPorId[pago.local_id] ?? "—")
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
