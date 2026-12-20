"use client";

import { useState } from "react";
import AddCircleOutlinedIcon from "@mui/icons-material/AddCircleOutlined";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlined";
import EditIcon from "@mui/icons-material/Edit";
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

import { formatPeriodo } from "@/lib/cobranza";
import { formatDateTime } from "@/lib/format";
import {
  etiquetaVisibilidadNota,
  filtrarNotas,
  type AptoNotaOpcion,
  type NotaConContexto,
  type PeriodoNotaOpcion,
} from "@/lib/notas";

import { eliminarNota } from "./actions";
import { NotaFormDialog } from "./nota-form";

type Props = {
  roleLabel: string;
  notas: NotaConContexto[];
  aptos: AptoNotaOpcion[];
  periodos: PeriodoNotaOpcion[];
  canManage: boolean;
  notice: {
    guardado: string | null;
    fallo: string | null;
  };
};

export function NotasAdmin({
  roleLabel,
  notas,
  aptos,
  periodos,
  canManage,
  notice,
}: Props) {
  const [aptoFiltro, setAptoFiltro] = useState("");
  const [periodoFiltro, setPeriodoFiltro] = useState("");
  const [dialog, setDialog] = useState<{
    initial: NotaConContexto | null;
  } | null>(null);

  const filtradas = filtrarNotas(notas, {
    aptoId: aptoFiltro || null,
    periodoId: periodoFiltro || null,
  });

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
            Mensajes y notas
          </Typography>
          <Typography color="text.secondary" sx={{ maxWidth: 680 }}>
            Gestiona notas internas y visibles por apartamento y periodo, y
            revisa los mensajes enviados por los vecinos.
          </Typography>
        </Stack>
        {canManage ? (
          <Button
            variant="contained"
            startIcon={<AddCircleOutlinedIcon />}
            onClick={() => setDialog({ initial: null })}
            sx={{ alignSelf: { xs: "stretch", md: "flex-start" } }}
          >
            Nueva nota
          </Button>
        ) : null}
      </Stack>

      {notice.fallo === "permiso" ? (
        <Alert severity="error">
          Solo un administrador puede gestionar las notas.
        </Alert>
      ) : notice.fallo === "nota" ? (
        <Alert severity="error">
          No se pudo actualizar la nota. Inténtalo de nuevo.
        </Alert>
      ) : null}

      {notice.guardado === "creado" ? (
        <Alert severity="success">Nota creada.</Alert>
      ) : notice.guardado === "actualizado" ? (
        <Alert severity="success">Nota actualizada.</Alert>
      ) : notice.guardado === "eliminado" ? (
        <Alert severity="success">Nota eliminada.</Alert>
      ) : null}

      <Card>
        <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
          <Stack
            direction={{ xs: "column", md: "row" }}
            spacing={1.5}
            sx={{
              justifyContent: "space-between",
              alignItems: { xs: "stretch", md: "center" },
            }}
          >
            <Box>
              <Typography variant="h6" component="h2">
                Notas
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Notas por apartamento y periodo. Las visibles se muestran al
                vecino correspondiente.
              </Typography>
            </Box>
            <Chip
              size="small"
              variant="outlined"
              label={`${filtradas.length} notas`}
              sx={{ alignSelf: { xs: "flex-start", md: "center" } }}
            />
          </Stack>

          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={1.5}
            sx={{ mt: 2 }}
          >
            <TextField
              select
              size="small"
              label="Apartamento"
              value={aptoFiltro}
              onChange={(event) => setAptoFiltro(event.target.value)}
              sx={{ minWidth: { xs: "100%", sm: 200 } }}
            >
              <MenuItem value="">Todos</MenuItem>
              {aptos.map((apto) => (
                <MenuItem key={apto.id} value={apto.id}>
                  {apto.codigo}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              size="small"
              label="Periodo"
              value={periodoFiltro}
              onChange={(event) => setPeriodoFiltro(event.target.value)}
              sx={{ minWidth: { xs: "100%", sm: 220 } }}
            >
              <MenuItem value="">Todos</MenuItem>
              {periodos.map((periodo) => (
                <MenuItem key={periodo.id} value={periodo.id}>
                  {formatPeriodo(periodo.anio, periodo.mes)}
                </MenuItem>
              ))}
            </TextField>
          </Stack>

          {notas.length === 0 ? (
            <Alert severity="info" sx={{ mt: 2 }}>
              Aún no hay notas registradas.
            </Alert>
          ) : filtradas.length === 0 ? (
            <Alert severity="info" sx={{ mt: 2 }}>
              No hay notas con esos filtros.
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
                aria-label="Notas por apartamento"
                sx={{ minWidth: 900 }}
              >
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>
                      Apartamento
                    </TableCell>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>Periodo</TableCell>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>Nota</TableCell>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>
                      Visibilidad
                    </TableCell>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>Fecha</TableCell>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>Acciones</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {filtradas.map((nota) => (
                    <TableRow key={nota.id} hover>
                      <TableCell component="th" scope="row">
                        {nota.aptoCodigo ?? "—"}
                      </TableCell>
                      <TableCell sx={{ whiteSpace: "nowrap" }}>
                        {nota.periodoLabel ?? "—"}
                      </TableCell>
                      <TableCell>
                        <Typography
                          variant="body2"
                          sx={{ whiteSpace: "pre-wrap", maxWidth: 440 }}
                        >
                          {nota.nota}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Chip
                          size="small"
                          variant="outlined"
                          color={nota.visible_vecino ? "success" : "default"}
                          label={etiquetaVisibilidadNota(nota.visible_vecino)}
                        />
                      </TableCell>
                      <TableCell sx={{ whiteSpace: "nowrap" }}>
                        {formatDateTime(nota.created_at)}
                      </TableCell>
                      <TableCell>
                        {canManage ? (
                          <Stack
                            direction="row"
                            spacing={1}
                            sx={{ alignItems: "center", flexWrap: "wrap" }}
                          >
                            <Button
                              size="small"
                              variant="outlined"
                              startIcon={<EditIcon />}
                              onClick={() => setDialog({ initial: nota })}
                            >
                              Editar
                            </Button>
                            <Box component="form" action={eliminarNota}>
                              <input
                                type="hidden"
                                name="id"
                                value={nota.id}
                              />
                              <Button
                                size="small"
                                type="submit"
                                color="error"
                                startIcon={<DeleteOutlineIcon />}
                              >
                                Eliminar
                              </Button>
                            </Box>
                          </Stack>
                        ) : (
                          <Typography variant="body2" color="text.secondary">
                            Solo lectura
                          </Typography>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </CardContent>
      </Card>

      {canManage && dialog ? (
        <NotaFormDialog
          key={dialog.initial?.id ?? "nueva"}
          open
          onClose={() => setDialog(null)}
          initial={dialog.initial}
          aptos={aptos}
          periodos={periodos}
        />
      ) : null}
    </Stack>
  );
}
