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

import {
  CLASIFICACION_PAGO_LABELS,
  CONCEPTO_PAGO_LABELS,
  ESTADO_PAGO_LABELS,
  METODO_PAGO_LABELS,
  formatPeriodo,
  formatTasa,
  type PagoCobranzaRow,
  type RelacionCobranzaRow,
} from "@/lib/cobranza";
import type { FinanzasReporteRow } from "@/lib/egresos";
import { formatBs, formatDate, formatUsd } from "@/lib/format";
import {
  cierresCobranza,
  resumenFinanzas,
  resumenRelacion,
} from "@/lib/reportes";

import { ReportesFiltros } from "./filtros";

type PeriodoItem = {
  id: string;
  anio: number;
  mes: number;
  estado: string;
};
type AptoItem = { id: string; codigo: string };

const numberCellSx = {
  whiteSpace: "nowrap",
  fontVariantNumeric: "tabular-nums",
} as const;

function ExportButtons({ base }: { base: string }) {
  return (
    <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", gap: 1 }}>
      <Button
        component="a"
        href={`${base}&formato=xlsx`}
        variant="outlined"
        size="small"
      >
        Excel
      </Button>
      <Button
        component="a"
        href={`${base}&formato=pdf`}
        variant="outlined"
        size="small"
      >
        PDF
      </Button>
    </Stack>
  );
}

function RelatedTable({
  relacion,
  showPeriodo,
}: {
  relacion: RelacionCobranzaRow[];
  showPeriodo: boolean;
}) {
  if (relacion.length === 0) {
    return (
      <Alert severity="info" sx={{ mt: 2 }}>
        No hay recibos registrados.
      </Alert>
    );
  }
  return (
    <TableContainer
      sx={{
        mt: 2,
        maxHeight: 520,
        border: 1,
        borderColor: "divider",
        borderRadius: 1.5,
      }}
    >
      <Table size="small" stickyHeader sx={{ minWidth: 820 }}>
        <TableHead>
          <TableRow>
            {showPeriodo ? (
              <TableCell sx={{ whiteSpace: "nowrap" }}>Periodo</TableCell>
            ) : (
              <TableCell sx={{ whiteSpace: "nowrap" }}>Apto</TableCell>
            )}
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
            <TableCell sx={{ whiteSpace: "nowrap" }}>Provisional</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {relacion.map((row) => (
            <TableRow
              key={
                showPeriodo
                  ? `${row.anio}-${row.mes}`
                  : `${row.apto_codigo}`
              }
              hover
            >
              <TableCell component="th" scope="row">
                {showPeriodo
                  ? formatPeriodo(row.anio ?? 0, row.mes ?? 0)
                  : row.apto_codigo ?? "—"}
              </TableCell>
              <TableCell align="right" sx={numberCellSx}>
                {formatUsd(row.saldo_anterior_usd)}
              </TableCell>
              <TableCell align="right" sx={numberCellSx}>
                {formatUsd(row.cuota_usd)}
              </TableCell>
              <TableCell align="right" sx={numberCellSx}>
                {formatUsd(row.monto_ajustado_usd)}
              </TableCell>
              <TableCell align="right" sx={numberCellSx}>
                {formatUsd(row.pagos_usd)}
              </TableCell>
              <TableCell align="right" sx={{ ...numberCellSx, fontWeight: 600 }}>
                {formatUsd(row.saldo_actual_usd)}
              </TableCell>
              <TableCell>
                {row.provisional ? (
                  <Chip size="small" variant="outlined" label="Sí" />
                ) : (
                  "—"
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

type Props = {
  roleLabel: string;
  periodos: PeriodoItem[];
  selectedPeriodo: PeriodoItem | null;
  aptos: AptoItem[];
  selectedApto: AptoItem | null;
  relacion: RelacionCobranzaRow[];
  pagos: PagoCobranzaRow[];
  finanzas: FinanzasReporteRow | null;
  aptoRelacion: RelacionCobranzaRow[];
  aptoPagos: PagoCobranzaRow[];
};

export function AdminReportes({
  roleLabel,
  periodos,
  selectedPeriodo,
  aptos,
  selectedApto,
  relacion,
  pagos,
  finanzas,
  aptoRelacion,
  aptoPagos,
}: Props) {
  const total = resumenRelacion(relacion);
  const cierres = cierresCobranza(pagos);
  const fin = resumenFinanzas(finanzas);
  const periodoLabel = selectedPeriodo
    ? formatPeriodo(selectedPeriodo.anio, selectedPeriodo.mes)
    : "Sin periodo";

  return (
    <Stack spacing={3}>
      <Stack spacing={0.75}>
        <Typography
          variant="overline"
          color="primary.main"
          sx={{ letterSpacing: 1.5 }}
        >
          {roleLabel}
        </Typography>
        <Typography variant="h4" component="h1">
          Reportes y exportación
        </Typography>
        <Typography color="text.secondary" sx={{ maxWidth: 720 }}>
          Relación de cobranza, estado de cuenta por apartamento e ingresos y
          egresos por cuenta, con exportación a Excel y PDF.
        </Typography>
      </Stack>

      <ReportesFiltros
        periodos={periodos}
        selectedPeriodoId={selectedPeriodo?.id ?? ""}
        aptos={aptos}
        selectedAptoId={selectedApto?.id ?? ""}
      />

      {!selectedPeriodo ? (
        <Alert severity="info">No hay periodos registrados.</Alert>
      ) : (
        <>
          <Card>
            <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
              <Stack
                direction={{ xs: "column", sm: "row" }}
                spacing={1.5}
                sx={{
                  justifyContent: "space-between",
                  alignItems: { xs: "flex-start", sm: "center" },
                }}
              >
                <Box>
                  <Typography variant="h6" component="h2">
                    Relación de cobranza (RF-48)
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {periodoLabel} · {total.filas} apartamentos
                  </Typography>
                </Box>
                <ExportButtons
                  base={`/api/reportes/cobranza?periodo=${encodeURIComponent(selectedPeriodo.id)}`}
                />
              </Stack>

              <Stack
                direction={{ xs: "column", sm: "row" }}
                spacing={2}
                sx={{ mt: 2, flexWrap: "wrap" }}
              >
                <Typography variant="body2">
                  Cuota total: <strong>{formatUsd(total.cuota)}</strong>
                </Typography>
                <Typography variant="body2">
                  Pagos: <strong>{formatUsd(total.pagos)}</strong>
                </Typography>
                <Typography variant="body2">
                  Saldo actual: <strong>{formatUsd(total.saldoActual)}</strong>
                </Typography>
                <Typography variant="body2">
                  Provisional: <strong>{total.provisionales}</strong>
                </Typography>
              </Stack>

              <RelatedTable relacion={relacion} showPeriodo={false} />

              <Typography variant="subtitle2" component="h3" sx={{ mt: 3 }}>
                Cierres del periodo (Bs)
              </Typography>
              <Box
                sx={{
                  mt: 1,
                  display: "grid",
                  gridTemplateColumns: {
                    xs: "repeat(2, minmax(0, 1fr))",
                    md: "repeat(3, minmax(0, 1fr))",
                  },
                  gap: 1.5,
                }}
              >
                <Typography variant="body2">
                  Banco: <strong>{formatBs(cierres.banco)}</strong>
                </Typography>
                <Typography variant="body2">
                  Efectivo: <strong>{formatBs(cierres.efectivo)}</strong>
                </Typography>
                <Typography variant="body2">
                  Cruce de cuentas: <strong>{formatBs(cierres.cruce)}</strong>
                </Typography>
                <Typography variant="body2">
                  Extemporáneo: <strong>{formatBs(cierres.extemporaneo)}</strong>
                </Typography>
                <Typography variant="body2">
                  Cuenta por cobrar:{" "}
                  <strong>{formatBs(cierres.cuentaPorCobrar)}</strong>
                </Typography>
                <Typography variant="body2">
                  Total condominio: <strong>{formatBs(cierres.total)}</strong>
                </Typography>
              </Box>
            </CardContent>
          </Card>

          <Card>
            <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
              <Stack
                direction={{ xs: "column", sm: "row" }}
                spacing={1.5}
                sx={{
                  justifyContent: "space-between",
                  alignItems: { xs: "flex-start", sm: "center" },
                }}
              >
                <Box>
                  <Typography variant="h6" component="h2">
                    Ingresos y egresos por cuenta (RF-50)
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {periodoLabel}
                  </Typography>
                </Box>
                <ExportButtons
                  base={`/api/reportes/finanzas?periodo=${encodeURIComponent(selectedPeriodo.id)}`}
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
                <Table size="small" sx={{ minWidth: 620 }}>
                  <TableHead>
                    <TableRow>
                      <TableCell>Cuenta</TableCell>
                      <TableCell align="right">Ingresos Bs</TableCell>
                      <TableCell align="right">Ingresos USD</TableCell>
                      <TableCell align="right">Egresos Bs</TableCell>
                      <TableCell align="right">Egresos USD</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {fin.filas.map((fila) => (
                      <TableRow key={fila.concepto} hover>
                        <TableCell component="th" scope="row">
                          {fila.concepto}
                        </TableCell>
                        <TableCell align="right" sx={numberCellSx}>
                          {formatBs(fila.ingBs)}
                        </TableCell>
                        <TableCell align="right" sx={numberCellSx}>
                          {formatUsd(fila.ingUsd)}
                        </TableCell>
                        <TableCell align="right" sx={numberCellSx}>
                          {formatBs(fila.egrBs)}
                        </TableCell>
                        <TableCell align="right" sx={numberCellSx}>
                          {formatUsd(fila.egrUsd)}
                        </TableCell>
                      </TableRow>
                    ))}
                    <TableRow>
                      <TableCell component="th" scope="row" sx={{ fontWeight: 700 }}>
                        Total
                      </TableCell>
                      <TableCell align="right" sx={{ ...numberCellSx, fontWeight: 700 }}>
                        {formatBs(fin.totalIngBs)}
                      </TableCell>
                      <TableCell align="right" sx={{ ...numberCellSx, fontWeight: 700 }}>
                        {formatUsd(fin.totalIngUsd)}
                      </TableCell>
                      <TableCell align="right" sx={{ ...numberCellSx, fontWeight: 700 }}>
                        {formatBs(fin.totalEgrBs)}
                      </TableCell>
                      <TableCell align="right" sx={{ ...numberCellSx, fontWeight: 700 }}>
                        {formatUsd(fin.totalEgrUsd)}
                      </TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell component="th" scope="row" sx={{ fontWeight: 700 }}>
                        Resultado
                      </TableCell>
                      <TableCell align="right" sx={numberCellSx}>
                        {formatBs(fin.resultadoBs)}
                      </TableCell>
                      <TableCell align="right" sx={numberCellSx}>
                        {formatUsd(fin.resultadoUsd)}
                      </TableCell>
                      <TableCell colSpan={2} />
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
                  Egresos fijos: <strong>{formatBs(fin.fijosBs)}</strong>
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Egresos variables: <strong>{formatBs(fin.variablesBs)}</strong>
                </Typography>
              </Stack>
            </CardContent>
          </Card>
        </>
      )}

      <Card>
        <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={1.5}
            sx={{
              justifyContent: "space-between",
              alignItems: { xs: "flex-start", sm: "center" },
            }}
          >
            <Box>
              <Typography variant="h6" component="h2">
                Estado de cuenta por apartamento (RF-49)
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Histórico de recibos y movimientos del apartamento seleccionado.
              </Typography>
            </Box>
            {selectedApto ? (
              <ExportButtons
                base={`/api/reportes/apto?apto=${encodeURIComponent(selectedApto.id)}`}
              />
            ) : null}
          </Stack>

          {!selectedApto ? (
            <Alert severity="info" sx={{ mt: 2 }}>
              Selecciona un apartamento en el filtro para consultar su saldo e
              histórico.
            </Alert>
          ) : (
            <>
              <Typography variant="subtitle1" component="h3" sx={{ mt: 2 }}>
                Apto {selectedApto.codigo}
              </Typography>
              <RelatedTable relacion={aptoRelacion} showPeriodo />

              <Typography variant="subtitle2" component="h3" sx={{ mt: 3 }}>
                Movimientos
              </Typography>
              {aptoPagos.length === 0 ? (
                <Alert severity="info" sx={{ mt: 1 }}>
                  Este apartamento no tiene movimientos registrados.
                </Alert>
              ) : (
                <TableContainer
                  sx={{
                    mt: 1.5,
                    maxHeight: 440,
                    border: 1,
                    borderColor: "divider",
                    borderRadius: 1.5,
                  }}
                >
                  <Table size="small" stickyHeader sx={{ minWidth: 900 }}>
                    <TableHead>
                      <TableRow>
                        <TableCell sx={{ whiteSpace: "nowrap" }}>Fecha</TableCell>
                        <TableCell sx={{ whiteSpace: "nowrap" }}>Concepto</TableCell>
                        <TableCell sx={{ whiteSpace: "nowrap" }}>Método</TableCell>
                        <TableCell sx={{ whiteSpace: "nowrap" }}>
                          Clasificación
                        </TableCell>
                        <TableCell sx={{ whiteSpace: "nowrap" }}>
                          Referencia
                        </TableCell>
                        <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                          Monto Bs
                        </TableCell>
                        <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                          Tasa
                        </TableCell>
                        <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                          Monto USD
                        </TableCell>
                        <TableCell sx={{ whiteSpace: "nowrap" }}>Estado</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {aptoPagos.map((pago) => (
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
                          <TableCell sx={{ whiteSpace: "nowrap" }}>
                            {pago.clasificacion
                              ? (CLASIFICACION_PAGO_LABELS[pago.clasificacion] ??
                                pago.clasificacion)
                              : "—"}
                          </TableCell>
                          <TableCell>{pago.referencia ?? "—"}</TableCell>
                          <TableCell align="right" sx={numberCellSx}>
                            {formatBs(pago.monto_bs)}
                          </TableCell>
                          <TableCell align="right" sx={numberCellSx}>
                            {formatTasa(pago.tasa_bcv)}
                          </TableCell>
                          <TableCell align="right" sx={numberCellSx}>
                            {formatUsd(pago.monto_usd)}
                          </TableCell>
                          <TableCell sx={{ whiteSpace: "nowrap" }}>
                            {ESTADO_PAGO_LABELS[pago.estado] ?? pago.estado}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </Stack>
  );
}
