import AddCircleOutlinedIcon from "@mui/icons-material/AddCircleOutlined";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Chip from "@mui/material/Chip";
import Divider from "@mui/material/Divider";
import Grid from "@mui/material/Grid";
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
  CONCEPTO_PAGO_LABELS,
  ESTADO_PAGO_LABELS,
  METODO_PAGO_LABELS,
  formatPeriodo,
  formatTasa,
  sumNullable,
  type MorosoRow,
  type PagoCobranzaRow,
  type PeriodoCobranza,
  type RelacionCobranzaRow,
} from "@/lib/cobranza";
import { formatBs, formatDate, formatUsd } from "@/lib/format";

import { ObservacionForm } from "./observacion-form";
import { PeriodFilter } from "./period-filter";

type Props = {
  roleLabel: string;
  periodos: PeriodoCobranza[];
  selectedPeriodo: PeriodoCobranza | null;
  relacion: RelacionCobranzaRow[];
  pagos: PagoCobranzaRow[];
  aptosPorId: Record<string, string>;
  morosos: MorosoRow[];
  canRegisterPayment: boolean;
  paymentNotice: "creado" | "idempotente" | null;
  canEditObservacion: boolean;
  observacionNotice: boolean;
};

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

function saldoEstado(saldo: number | null): { label: string; color: ChipColor } {
  const value = saldo ?? 0;
  if (value > 0) return { label: "Pendiente", color: "warning" };
  if (value < 0) return { label: "A favor", color: "success" };
  return { label: "Al día", color: "success" };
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
    <Box sx={{ p: { xs: 2, sm: 2.5 }, bgcolor: "background.paper", minWidth: 0 }}>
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

export function AdminCobranza({
  roleLabel,
  periodos,
  selectedPeriodo,
  relacion,
  pagos,
  aptosPorId,
  morosos,
  canRegisterPayment,
  paymentNotice,
  canEditObservacion,
  observacionNotice,
}: Props) {
  const totalPagos = sumNullable(relacion.map((row) => row.pagos_usd));
  const totalSaldo = sumNullable(relacion.map((row) => row.saldo_actual_usd));
  const pagosPendientes = relacion.filter(
    (row) => (row.saldo_actual_usd ?? 0) > 0,
  ).length;
  const provisionales = relacion.filter((row) => row.provisional).length;
  const confirmados = relacion.length - provisionales;
  const deudaAcumulada = sumNullable(
    morosos.map((row) => row.deuda_condominio_usd),
  );
  const totalPagosRegistrados = sumNullable(
    pagos.map((pago) => pago.monto_usd),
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
          <Typography variant="overline" color="primary.main" sx={{ letterSpacing: 1.5 }}>
            {roleLabel}
          </Typography>
          <Typography variant="h4" component="h1">
            Cobranza de condominio
          </Typography>
          <Typography color="text.secondary" sx={{ maxWidth: 680 }}>
            Consulta la relación del periodo, pagos registrados, saldos y deuda
            acumulada por apartamento.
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
              href={
                selectedPeriodo
                  ? `/panel/cobranza/pagos/nuevo?periodo=${encodeURIComponent(selectedPeriodo.id)}`
                  : "/panel/cobranza/pagos/nuevo"
              }
              variant="contained"
              startIcon={<AddCircleOutlinedIcon />}
            >
              Registrar pago
            </Button>
          ) : null}
          {periodos.length > 0 && selectedPeriodo ? (
            <PeriodFilter
              periodos={periodos}
              selectedPeriodoId={selectedPeriodo.id}
            />
          ) : null}
        </Stack>
      </Stack>

      {paymentNotice ? (
        <Alert severity="success">
          {paymentNotice === "idempotente"
            ? "El pago ya estaba registrado con esos datos; no se duplicó ni se volvió a aplicar."
            : "Pago registrado y aplicado a los recibos seleccionados."}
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
          label="Recibos"
          value={String(relacion.length)}
          detail={
            selectedPeriodo
              ? formatPeriodo(selectedPeriodo.anio, selectedPeriodo.mes)
              : "Sin periodo"
          }
        />
        <SummaryItem
          label="Pagos aplicados"
          value={formatUsd(totalPagos)}
          detail="Abonos aplicados a los recibos"
        />
        <SummaryItem
          label="Saldo actual"
          value={formatUsd(totalSaldo)}
          detail={`${pagosPendientes} recibos con saldo pendiente`}
        />
        <SummaryItem
          label="Provisionales"
          value={String(provisionales)}
          detail={
            confirmados > 0
              ? `${confirmados} confirmados`
              : "Pendientes de confirmar"
          }
        />
      </Box>

      {provisionales > 0 ? (
        <Alert severity="warning" variant="outlined">
          {provisionales} de {relacion.length} recibos del periodo tienen cifras
          provisionales. Provienen de la carga inicial y pueden cambiar cuando
          la contadora confirme el corte banco/extemporáneo (V-01) y la fila
          pendiente del apto 67 (V-02).
        </Alert>
      ) : null}

      {selectedPeriodo ? (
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
                  Observación general del periodo (RF-54)
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Exhortos de pago, datos de cuenta y tasa visibles en el
                  recibo/estado de cuenta.
                </Typography>
              </Box>
              <Chip
                size="small"
                variant="outlined"
                label={formatPeriodo(selectedPeriodo.anio, selectedPeriodo.mes)}
              />
            </Stack>

            {observacionNotice ? (
              <Alert severity="success" sx={{ mt: 2 }}>
                Observación general guardada.
              </Alert>
            ) : null}

            <Box sx={{ mt: 2 }}>
              {canEditObservacion ? (
                <ObservacionForm
                  key={selectedPeriodo.id}
                  periodoId={selectedPeriodo.id}
                  observacion={selectedPeriodo.observacion}
                />
              ) : selectedPeriodo.observacion?.trim() ? (
                <Typography
                  variant="body2"
                  sx={{ whiteSpace: "pre-wrap", color: "text.primary" }}
                >
                  {selectedPeriodo.observacion}
                </Typography>
              ) : (
                <Alert severity="info">
                  Sin observación general para este periodo.
                </Alert>
              )}
            </Box>
          </CardContent>
        </Card>
      ) : null}

      {!selectedPeriodo ? (
        <Alert severity="info">No hay periodos registrados.</Alert>
      ) : (
        <Grid container spacing={3}>
          <Grid size={{ xs: 12, lg: 8 }}>
            <Card sx={{ height: "100%" }}>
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
                      Relación de cobranza
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Saldo anterior, cuota, ajustes, pagos y saldo por
                      apartamento.
                    </Typography>
                  </Box>
                  <Chip
                    size="small"
                    variant="outlined"
                    label={formatPeriodo(
                      selectedPeriodo.anio,
                      selectedPeriodo.mes,
                    )}
                  />
                </Stack>

                {relacion.length === 0 ? (
                  <Alert severity="info" sx={{ mt: 2 }}>
                    Este periodo no tiene recibos de condominio registrados.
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
                      aria-label={`Relación de cobranza de ${formatPeriodo(
                        selectedPeriodo.anio,
                        selectedPeriodo.mes,
                      )}`}
                      sx={{ minWidth: 820 }}
                    >
                      <TableHead>
                        <TableRow>
                          <TableCell sx={{ whiteSpace: "nowrap" }}>
                            Apto
                          </TableCell>
                          <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                            Saldo anterior
                          </TableCell>
                          <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                            Cuota
                          </TableCell>
                          <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                            Ajuste
                          </TableCell>
                          <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                            Pagos
                          </TableCell>
                          <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                            Saldo actual
                          </TableCell>
                          <TableCell sx={{ whiteSpace: "nowrap" }}>
                            Estado
                          </TableCell>
                          <TableCell sx={{ whiteSpace: "nowrap" }}>
                            Dato
                          </TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {relacion.map((row) => {
                          const estado = saldoEstado(row.saldo_actual_usd);
                          return (
                            <TableRow
                              key={row.apto_codigo ?? `${row.anio}-${row.mes}`}
                              hover
                            >
                              <TableCell component="th" scope="row">
                                {row.apto_codigo ?? "—"}
                              </TableCell>
                              <TableCell align="right" sx={numberCellSx}>
                                {formatUsd(row.saldo_anterior_usd)}
                              </TableCell>
                              <TableCell align="right" sx={numberCellSx}>
                                {formatUsd(row.cuota_usd)}
                              </TableCell>
                              <TableCell align="right" sx={numberCellSx}>
                                {row.monto_ajustado_usd == null
                                  ? "—"
                                  : formatUsd(row.monto_ajustado_usd)}
                              </TableCell>
                              <TableCell align="right" sx={numberCellSx}>
                                {formatUsd(row.pagos_usd)}
                              </TableCell>
                              <TableCell
                                align="right"
                                sx={{ ...numberCellSx, fontWeight: 600 }}
                              >
                                {formatUsd(row.saldo_actual_usd)}
                              </TableCell>
                              <TableCell>
                                <Chip
                                  size="small"
                                  label={estado.label}
                                  color={estado.color}
                                  variant="outlined"
                                />
                              </TableCell>
                              <TableCell>
                                <Chip
                                  size="small"
                                  label={row.provisional ? "Provisional" : "Confirmado"}
                                  color={row.provisional ? "default" : "success"}
                                  variant="outlined"
                                />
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
          </Grid>

          <Grid size={{ xs: 12, lg: 4 }}>
            <Card sx={{ height: "100%" }}>
              <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
                <Stack
                  direction="row"
                  spacing={1}
                  sx={{ justifyContent: "space-between", alignItems: "center" }}
                >
                  <Typography variant="h6" component="h2">
                    Deuda acumulada
                  </Typography>
                  <Chip
                    size="small"
                    label={`${morosos.length} aptos`}
                    variant="outlined"
                  />
                </Stack>
                <Typography
                  variant="h5"
                  component="p"
                  sx={{
                    mt: 1.5,
                    fontWeight: 700,
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {formatUsd(deudaAcumulada)}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Saldo pendiente de todos los periodos registrados.
                </Typography>

                {morosos.length === 0 ? (
                  <Alert severity="success" sx={{ mt: 2 }}>
                    No hay apartamentos con deuda pendiente.
                  </Alert>
                ) : (
                  <Stack
                    divider={<Divider flexItem />}
                    sx={{ mt: 2, maxHeight: 460, overflowY: "auto", pr: 1 }}
                  >
                    {morosos.map((moroso) => (
                      <Stack
                        key={moroso.apto_id ?? moroso.codigo}
                        direction="row"
                        spacing={2}
                        sx={{
                          py: 1.25,
                          justifyContent: "space-between",
                          alignItems: "center",
                        }}
                      >
                        <Typography variant="body2">
                          Apto {moroso.codigo ?? "—"}
                        </Typography>
                        <Typography
                          variant="body2"
                          sx={{
                            fontWeight: 600,
                            whiteSpace: "nowrap",
                            fontVariantNumeric: "tabular-nums",
                          }}
                        >
                          {formatUsd(moroso.deuda_condominio_usd)}
                        </Typography>
                      </Stack>
                    ))}
                  </Stack>
                )}
              </CardContent>
            </Card>
          </Grid>

          <Grid size={12}>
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
                      Pagos registrados
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Movimientos con el periodo seleccionado.
                    </Typography>
                  </Box>
                  <Chip
                    size="small"
                    variant="outlined"
                    label={`${pagos.length} pagos · ${formatUsd(totalPagosRegistrados)}`}
                  />
                </Stack>

                {pagos.length === 0 ? (
                  <Alert severity="info" sx={{ mt: 2 }}>
                    No hay pagos registrados para este periodo.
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
                      aria-label="Pagos registrados del periodo"
                      sx={{ minWidth: 1080 }}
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
                            Concepto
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
                              {CONCEPTO_PAGO_LABELS[pago.concepto] ??
                                pago.concepto}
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
                                ? (CLASIFICACION_PAGO_LABELS[pago.clasificacion] ??
                                  pago.clasificacion)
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
          </Grid>
        </Grid>
      )}
    </Stack>
  );
}
