"use client";

import { useState } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Chip from "@mui/material/Chip";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";

import {
  CATEGORIA_INCIDENCIA_LABELS,
  ESTADO_INCIDENCIA_LABELS,
  type EstadoIncidencia,
  type IncidenciaConFoto,
  type IncidenciaEventoRow,
} from "@/lib/incidencias";
import { formatDateTime } from "@/lib/format";

import { CambiarEstadoFormDialog } from "./cambiar-estado-form";

type ChipColor = "default" | "primary" | "success" | "warning" | "info" | "error";

function estadoColor(estado: EstadoIncidencia | null): ChipColor {
  if (estado === "pendiente") return "warning";
  if (estado === "en_proceso") return "info";
  if (estado === "resuelto") return "success";
  return "default";
}

function SummaryItem({ label, value }: { label: string; value: number }) {
  return (
    <Box
      sx={{
        p: { xs: 2, sm: 2.5 },
        bgcolor: "background.paper",
        minWidth: 0,
      }}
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
    </Box>
  );
}

type Props = {
  roleLabel: string;
  incidencias: IncidenciaConFoto[];
  eventosPorIncidencia: Record<string, IncidenciaEventoRow[]>;
  aptosPorId: Record<string, string>;
  canManage: boolean;
  notice: {
    guardado: string | null;
    fallo: string | null;
  };
};

export function AveriasAdmin({
  roleLabel,
  incidencias,
  eventosPorIncidencia,
  aptosPorId,
  canManage,
  notice,
}: Props) {
  const [dialog, setDialog] = useState<{ incidencia: IncidenciaConFoto } | null>(
    null,
  );

  const conteo = {
    pendiente: incidencias.filter((i) => i.estado === "pendiente").length,
    en_proceso: incidencias.filter((i) => i.estado === "en_proceso").length,
    resuelto: incidencias.filter((i) => i.estado === "resuelto").length,
    cerrado: incidencias.filter((i) => i.estado === "cerrado").length,
  };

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
          Averías
        </Typography>
        <Typography color="text.secondary" sx={{ maxWidth: 680 }}>
          Gestiona las averías reportadas: cambia su estado, asigna un
          responsable y consulta el historial.
        </Typography>
      </Stack>

      {notice.fallo === "permiso" ? (
        <Alert severity="error">
          Solo un administrador puede gestionar las averías.
        </Alert>
      ) : notice.fallo === "estado" ? (
        <Alert severity="error">
          No se pudo actualizar la avería. Inténtalo de nuevo.
        </Alert>
      ) : null}
      {notice.guardado === "cambiado" ? (
        <Alert severity="success">Estado de la avería actualizado.</Alert>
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
        <SummaryItem label="Pendiente" value={conteo.pendiente} />
        <SummaryItem label="En proceso" value={conteo.en_proceso} />
        <SummaryItem label="Resuelto" value={conteo.resuelto} />
        <SummaryItem label="Cerrado" value={conteo.cerrado} />
      </Box>

      {incidencias.length === 0 ? (
        <Alert severity="info">No hay averías reportadas.</Alert>
      ) : (
        <Stack spacing={2}>
          {incidencias.map((incidencia) => {
            const eventos = eventosPorIncidencia[incidencia.id] ?? [];
            const aptoCodigo = incidencia.apto_id
              ? (aptosPorId[incidencia.apto_id] ?? "—")
              : "—";
            return (
              <Card key={incidencia.id}>
                <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
                  <Stack
                    direction={{ xs: "column", sm: "row" }}
                    spacing={1}
                    sx={{
                      justifyContent: "space-between",
                      alignItems: { xs: "flex-start", sm: "center" },
                      mb: 1.5,
                    }}
                  >
                    <Stack
                      direction="row"
                      spacing={1}
                      sx={{ alignItems: "center", flexWrap: "wrap", gap: 1 }}
                    >
                      <Typography variant="h6" component="h2">
                        {CATEGORIA_INCIDENCIA_LABELS[
                          incidencia.categoria ?? ""
                        ] ??
                          incidencia.categoria ??
                          "Avería"}
                      </Typography>
                      <Chip
                        size="small"
                        variant="outlined"
                        color={estadoColor(incidencia.estado)}
                        label={
                          ESTADO_INCIDENCIA_LABELS[incidencia.estado] ??
                          incidencia.estado
                        }
                      />
                      <Chip
                        size="small"
                        variant="outlined"
                        label={`Apto ${aptoCodigo}`}
                      />
                      {incidencia.es_anonimo ? (
                        <Chip size="small" variant="outlined" label="Anónima" />
                      ) : null}
                    </Stack>
                    <Typography variant="caption" color="text.secondary">
                      {formatDateTime(incidencia.created_at)}
                    </Typography>
                  </Stack>

                  {incidencia.ubicacion ? (
                    <Typography
                      variant="body2"
                      color="text.secondary"
                      sx={{ mb: 1 }}
                    >
                      Ubicación: {incidencia.ubicacion}
                    </Typography>
                  ) : null}
                  <Typography variant="body2" sx={{ whiteSpace: "pre-wrap" }}>
                    {incidencia.descripcion}
                  </Typography>

                  {incidencia.asignado_a ? (
                    <Typography variant="body2" sx={{ mt: 1.5 }}>
                      Responsable: <strong>{incidencia.asignado_a}</strong>
                    </Typography>
                  ) : null}

                  <Stack
                    direction={{ xs: "column", sm: "row" }}
                    spacing={1.5}
                    sx={{ mt: 2, alignItems: { xs: "flex-start", sm: "center" } }}
                  >
                    {incidencia.fotoUrl ? (
                      <Button
                        component="a"
                        href={incidencia.fotoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        variant="outlined"
                        size="small"
                      >
                        Ver foto
                      </Button>
                    ) : null}
                    {canManage ? (
                      <Button
                        variant="contained"
                        size="small"
                        onClick={() => setDialog({ incidencia })}
                      >
                        Cambiar estado
                      </Button>
                    ) : (
                      <Typography variant="body2" color="text.secondary">
                        Solo lectura
                      </Typography>
                    )}
                  </Stack>

                  {eventos.length > 0 ? (
                    <Box sx={{ mt: 2 }}>
                      <Typography variant="subtitle2" component="h3" gutterBottom>
                        Historial
                      </Typography>
                      <Stack spacing={1}>
                        {eventos.map((evento) => (
                          <Stack
                            key={evento.id}
                            direction={{ xs: "column", sm: "row" }}
                            spacing={1}
                            sx={{
                              alignItems: { xs: "flex-start", sm: "center" },
                            }}
                          >
                            <Typography
                              variant="caption"
                              color="text.secondary"
                              sx={{ whiteSpace: "nowrap" }}
                            >
                              {formatDateTime(evento.created_at)}
                            </Typography>
                            {evento.estado ? (
                              <Chip
                                size="small"
                                variant="outlined"
                                color={estadoColor(evento.estado)}
                                label={
                                  ESTADO_INCIDENCIA_LABELS[evento.estado] ??
                                  evento.estado
                                }
                              />
                            ) : null}
                            {evento.observacion ? (
                              <Typography variant="body2">
                                {evento.observacion}
                              </Typography>
                            ) : null}
                          </Stack>
                        ))}
                      </Stack>
                    </Box>
                  ) : null}
                </CardContent>
              </Card>
            );
          })}
        </Stack>
      )}

      {canManage && dialog ? (
        <CambiarEstadoFormDialog
          key={dialog.incidencia.id}
          open
          onClose={() => setDialog(null)}
          incidencia={dialog.incidencia}
        />
      ) : null}
    </Stack>
  );
}
