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
  ESTADO_PAGO_LABELS,
  METODO_PAGO_LABELS,
  formatPeriodo,
  formatTasa,
} from "@/lib/cobranza";
import { formatBs, formatDate, formatUsd } from "@/lib/format";
import {
  CLASIFICACION_GAS_LABELS,
  ESTADO_CUOTA_LABELS,
  resumenGas,
  type CuotaGasReporteRow,
  type PagoGasRow,
} from "@/lib/gas";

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

function periodoLabel(row: CuotaGasReporteRow): string {
  if (row.anio == null || row.mes == null) return "—";
  return formatPeriodo(row.anio, row.mes);
}

type Props = {
  aptoCodigo: string | null;
  cuotas: CuotaGasReporteRow[];
  pagos: PagoGasRow[];
};

export function GasVecino({ aptoCodigo, cuotas, pagos }: Props) {
  const resumen = resumenGas(cuotas);
  const totalPagos = pagos.reduce(
    (sum, pago) => sum + Number(pago.monto_usd ?? 0),
    0,
  );
  const codigoVisible =
    cuotas.find((row) => row.apto_codigo)?.apto_codigo ?? aptoCodigo;

  return (
    <Stack spacing={3}>
      <Stack spacing={0.75}>
        <Typography
          variant="overline"
          color="primary.main"
          sx={{ letterSpacing: 1.5 }}
        >
          Propietario
        </Typography>
        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={1}
          sx={{ alignItems: { xs: "flex-start", sm: "center" } }}
        >
          <Typography variant="h4" component="h1">
            Mi gas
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
          Consulta tus cuotas de gas y los pagos registrados.
        </Typography>
      </Stack>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "repeat(2, minmax(0, 1fr))",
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
          label="Total cuota"
          value={formatUsd(resumen.totalUsd)}
          detail={`${resumen.cuotas} cuotas`}
        />
        <SummaryItem
          label="Pagado"
          value={formatUsd(resumen.pagadoUsd)}
          detail={`Banco ${formatUsd(resumen.bancoUsd)} · Efectivo ${formatUsd(resumen.efectivoUsd)}`}
        />
        <SummaryItem
          label="Pendiente"
          value={formatUsd(resumen.pendienteUsd)}
          detail={
            resumen.pendienteUsd > 0 ? "Saldo por pagar" : "Sin pendientes"
          }
        />
      </Box>

      <Card>
        <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
          <Typography variant="h6" component="h2">
            Mis cuotas de gas
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Historial de cuotas, pagos aplicados y pendiente por periodo.
          </Typography>

          {cuotas.length === 0 ? (
            <Alert severity="info" sx={{ mt: 2 }}>
              Tu apartamento no tiene servicio de gas registrado o aún no hay
              cuotas generadas.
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
                aria-label="Mis cuotas de gas"
                sx={{ minWidth: 720 }}
              >
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>Periodo</TableCell>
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
                    <TableCell sx={{ whiteSpace: "nowrap" }}>Estado</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {cuotas.map((row) => (
                    <TableRow
                      key={row.cuota_gas_id ?? `${row.anio}-${row.mes}`}
                      hover
                    >
                      <TableCell component="th" scope="row">
                        {periodoLabel(row)}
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
                        {row.clasificacion
                          ? (CLASIFICACION_GAS_LABELS[row.clasificacion] ??
                            row.clasificacion)
                          : "—"}
                      </TableCell>
                      <TableCell>
                        <Chip
                          size="small"
                          label={
                            row.estado
                              ? (ESTADO_CUOTA_LABELS[row.estado] ?? row.estado)
                              : "—"
                          }
                          color={estadoCuotaColor(row.estado ?? null)}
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
                Mis pagos de gas
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Pagos de gas registrados a tu apartamento.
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
              Aún no hay pagos de gas registrados para tu apartamento.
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
                aria-label="Mis pagos de gas"
                sx={{ minWidth: 880 }}
              >
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>Fecha</TableCell>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>Método</TableCell>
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
