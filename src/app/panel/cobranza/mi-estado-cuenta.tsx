import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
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

import {
  CLASIFICACION_PAGO_LABELS,
  CONCEPTO_PAGO_LABELS,
  ESTADO_PAGO_LABELS,
  METODO_PAGO_LABELS,
  formatPeriodo,
  formatTasa,
  sumNullable,
  type MiEstadoCuentaRow,
  type PagoCobranzaRow,
} from "@/lib/cobranza";
import { formatBs, formatDate, formatUsd } from "@/lib/format";

type Props = {
  aptoCodigo: string | null;
  recibos: MiEstadoCuentaRow[];
  pagos: PagoCobranzaRow[];
  observacionesPorPeriodo: Record<string, string | null>;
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

function periodoLabel(row: MiEstadoCuentaRow): string {
  if (row.anio == null || row.mes == null) return "—";
  return formatPeriodo(row.anio, row.mes);
}

export function MiEstadoCuenta({
  aptoCodigo,
  recibos,
  pagos,
  observacionesPorPeriodo,
}: Props) {
  const saldoTotal = sumNullable(recibos.map((row) => row.saldo_actual_usd));
  const ultimoRecibo = recibos[0] ?? null;
  const totalPagos = sumNullable(pagos.map((pago) => pago.monto_usd));
  const tieneProvisionales = recibos.some((row) => row.provisional);
  const codigoVisible =
    recibos.find((row) => row.apto_codigo)?.apto_codigo ?? aptoCodigo;
  const reciboConObservacion = recibos.find((row) =>
    row.periodo_id
      ? (observacionesPorPeriodo[row.periodo_id] ?? "").trim() !== ""
      : false,
  );
  const observacionTexto = reciboConObservacion?.periodo_id
    ? (observacionesPorPeriodo[reciboConObservacion.periodo_id] ?? null)
    : null;

  return (
    <Stack spacing={3}>
      <Stack spacing={0.75}>
        <Typography variant="overline" color="primary.main" sx={{ letterSpacing: 1.5 }}>
          Propietario
        </Typography>
        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={1}
          sx={{ alignItems: { xs: "flex-start", sm: "center" } }}
        >
          <Typography variant="h4" component="h1">
            Mi estado de cuenta
          </Typography>
          {codigoVisible ? (
            <Chip
              size="small"
              label={`Apto ${codigoVisible}`}
              color="primary"
              variant="outlined"
            />
          ) : null}
        </Stack>
        <Typography color="text.secondary" sx={{ maxWidth: 680 }}>
          Revisa los recibos de condominio y los pagos registrados de tu
          apartamento.
        </Typography>
      </Stack>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "1fr",
            sm: "repeat(3, minmax(0, 1fr))",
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
          label="Saldo total"
          value={formatUsd(saldoTotal)}
          detail={
            saldoTotal < 0
              ? "Tienes saldo a favor"
              : "Suma de los recibos registrados"
          }
        />
        <SummaryItem
          label="Último recibo"
          value={ultimoRecibo ? periodoLabel(ultimoRecibo) : "—"}
          detail={
            ultimoRecibo
              ? `Saldo actual ${formatUsd(ultimoRecibo.saldo_actual_usd)}`
              : "Sin recibos"
          }
        />
        <SummaryItem
          label="Pagos registrados"
          value={String(pagos.length)}
          detail={`Total ${formatUsd(totalPagos)}`}
        />
      </Box>

      {tieneProvisionales ? (
        <Alert severity="warning" variant="outlined">
          Tu estado de cuenta incluye cifras provisionales de la carga inicial.
          Los montos pueden ajustarse cuando la Junta confirme el corte
          banco/extemporáneo (V-01).
        </Alert>
      ) : null}

      {observacionTexto ? (
        <Card>
          <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
            <Typography variant="h6" component="h2">
              Observación general
              {reciboConObservacion
                ? ` — ${periodoLabel(reciboConObservacion)}`
                : ""}
            </Typography>
            <Typography
              variant="body2"
              sx={{ mt: 1.5, whiteSpace: "pre-wrap" }}
            >
              {observacionTexto}
            </Typography>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
          <Typography variant="h6" component="h2">
            Recibos de condominio
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Historial de cuotas, pagos aplicados y saldo por periodo.
          </Typography>

          {recibos.length === 0 ? (
            <Alert severity="info" sx={{ mt: 2 }}>
              Todavía no hay recibos registrados para tu apartamento.
            </Alert>
          ) : (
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
                aria-label="Recibos de condominio"
                sx={{ minWidth: 820 }}
              >
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>Periodo</TableCell>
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
                    <TableCell sx={{ whiteSpace: "nowrap" }}>Estado</TableCell>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>Dato</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {recibos.map((row) => {
                    const estado = saldoEstado(row.saldo_actual_usd);
                    return (
                      <TableRow key={row.recibo_id ?? `${row.periodo_id}`} hover>
                        <TableCell component="th" scope="row">
                          <Stack spacing={0.25}>
                            <Typography variant="body2" sx={{ fontWeight: 600 }}>
                              {periodoLabel(row)}
                            </Typography>
                            {row.fecha_limite ? (
                              <Typography variant="caption" color="text.secondary">
                                Límite {formatDate(row.fecha_limite)}
                              </Typography>
                            ) : null}
                          </Stack>
                        </TableCell>
                        <TableCell align="right" sx={numberCellSx}>
                          {formatUsd(row.saldo_anterior_usd)}
                        </TableCell>
                        <TableCell align="right" sx={numberCellSx}>
                          {formatUsd(row.cuota_usd)}
                        </TableCell>
                        <TableCell align="right" sx={numberCellSx}>
                          {row.monto_ajustado_usd == null ? (
                            "—"
                          ) : (
                            <Stack spacing={0.25} sx={{ alignItems: "flex-end" }}>
                              <Box component="span">
                                {formatUsd(row.monto_ajustado_usd)}
                              </Box>
                              {row.motivo_ajuste ? (
                                <Typography
                                  variant="caption"
                                  color="text.secondary"
                                  sx={{ whiteSpace: "normal", maxWidth: 180 }}
                                >
                                  {row.motivo_ajuste}
                                </Typography>
                              ) : null}
                            </Stack>
                          )}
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
                Mis pagos
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Pagos registrados a tu apartamento.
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
              Aún no hay pagos registrados para tu apartamento.
            </Alert>
          ) : (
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
                aria-label="Pagos registrados"
                sx={{ minWidth: 960 }}
              >
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>Fecha</TableCell>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>Concepto</TableCell>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>Método</TableCell>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>Referencia</TableCell>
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
                    <TableCell sx={{ whiteSpace: "nowrap" }}>Estado</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {pagos.map((pago) => (
                    <TableRow key={pago.id} hover>
                      <TableCell sx={{ whiteSpace: "nowrap" }}>
                        {formatDate(pago.fecha_pago)}
                      </TableCell>
                      <TableCell sx={{ whiteSpace: "nowrap" }}>
                        {CONCEPTO_PAGO_LABELS[pago.concepto] ?? pago.concepto}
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
                          label={ESTADO_PAGO_LABELS[pago.estado] ?? pago.estado}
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
    </Stack>
  );
}
