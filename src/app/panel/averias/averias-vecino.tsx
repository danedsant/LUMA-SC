"use client";

import { useState } from "react";
import AddCircleOutlinedIcon from "@mui/icons-material/AddCircleOutlined";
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

import { IncidenciaFormDialog } from "./incidencia-form";

type ChipColor = "default" | "primary" | "success" | "warning" | "info" | "error";

function estadoColor(estado: EstadoIncidencia | null): ChipColor {
  if (estado === "pendiente") return "warning";
  if (estado === "en_proceso") return "info";
  if (estado === "resuelto") return "success";
  return "default";
}

type Props = {
  roleLabel: string;
  incidencias: IncidenciaConFoto[];
  eventosPorIncidencia: Record<string, IncidenciaEventoRow[]>;
  notice: {
    guardado: string | null;
    fallo: string | null;
  };
};

export function AveriasVecino({
  roleLabel,
  incidencias,
  eventosPorIncidencia,
  notice,
}: Props) {
  const [dialogOpen, setDialogOpen] = useState(false);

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
            Averías
          </Typography>
          <Typography color="text.secondary" sx={{ maxWidth: 680 }}>
            Reporta una avería con foto y sigue el estado de tus incidencias
            hasta su cierre.
          </Typography>
        </Stack>
        <Button
          variant="contained"
          startIcon={<AddCircleOutlinedIcon />}
          onClick={() => setDialogOpen(true)}
          sx={{ alignSelf: { xs: "stretch", md: "flex-start" } }}
        >
          Reportar avería
        </Button>
      </Stack>

      {notice.fallo === "permiso" ? (
        <Alert severity="error">
          No tienes permiso para realizar esa acción.
        </Alert>
      ) : null}
      {notice.guardado === "reportada" ? (
        <Alert severity="success">Avería reportada.</Alert>
      ) : null}

      {incidencias.length === 0 ? (
        <Alert severity="info">
          Aún no has reportado averías. Usa el botón «Reportar avería» para
          registrar una.
        </Alert>
      ) : (
        <Stack spacing={2}>
          {incidencias.map((incidencia) => {
            const eventos = eventosPorIncidencia[incidencia.id] ?? [];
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
                    <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap", gap: 1 }}>
                      <Typography variant="h6" component="h2">
                        {CATEGORIA_INCIDENCIA_LABELS[incidencia.categoria ?? ""] ??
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
                      {incidencia.es_anonimo ? (
                        <Chip
                          size="small"
                          variant="outlined"
                          label="Anónima"
                        />
                      ) : null}
                    </Stack>
                    <Typography variant="caption" color="text.secondary">
                      {formatDateTime(incidencia.created_at)}
                    </Typography>
                  </Stack>

                  {incidencia.ubicacion ? (
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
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

                  {incidencia.fotoUrl ? (
                    <Box sx={{ mt: 1.5 }}>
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
                    </Box>
                  ) : null}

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
                            sx={{ alignItems: { xs: "flex-start", sm: "center" } }}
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

      {dialogOpen ? (
        <IncidenciaFormDialog open onClose={() => setDialogOpen(false)} />
      ) : null}
    </Stack>
  );
}
