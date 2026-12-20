"use client";

import { useState } from "react";
import AddCircleOutlinedIcon from "@mui/icons-material/AddCircleOutlined";
import EditIcon from "@mui/icons-material/Edit";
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
  ESTADO_ANUNCIO_LABELS,
  type AnuncioConAdjunto,
  type EstadoAnuncio,
} from "@/lib/cartelera";
import { formatDateTime } from "@/lib/format";

import { archivarAnuncio, publicarAnuncio } from "./actions";
import { AnuncioFormDialog } from "./anuncio-form";

type ChipColor = "default" | "primary" | "success" | "warning" | "error";

function estadoColor(estado: EstadoAnuncio): ChipColor {
  if (estado === "publicado") return "success";
  if (estado === "borrador") return "warning";
  return "default";
}

type Props = {
  roleLabel: string;
  anuncios: AnuncioConAdjunto[];
  canManage: boolean;
  notice: {
    guardado: string | null;
    fallo: string | null;
  };
};

export function CarteleraAdmin({
  roleLabel,
  anuncios,
  canManage,
  notice,
}: Props) {
  const [dialog, setDialog] = useState<{ initial: AnuncioConAdjunto | null } | null>(
    null,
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
            Cartelera
          </Typography>
          <Typography color="text.secondary" sx={{ maxWidth: 680 }}>
            Crea anuncios y normativas, publícalos para la comunidad o
            archívalos. Los publicados se muestran a los vecinos y en la página
            principal.
          </Typography>
        </Stack>
        {canManage ? (
          <Button
            variant="contained"
            startIcon={<AddCircleOutlinedIcon />}
            onClick={() => setDialog({ initial: null })}
            sx={{ alignSelf: { xs: "stretch", md: "flex-start" } }}
          >
            Nuevo anuncio
          </Button>
        ) : null}
      </Stack>

      {notice.fallo === "permiso" ? (
        <Alert severity="error">
          Solo un administrador puede gestionar la cartelera.
        </Alert>
      ) : notice.fallo === "anuncio" ? (
        <Alert severity="error">
          No se pudo actualizar el anuncio. Inténtalo de nuevo.
        </Alert>
      ) : null}

      {notice.guardado === "creado" ? (
        <Alert severity="success">Anuncio creado.</Alert>
      ) : notice.guardado === "actualizado" ? (
        <Alert severity="success">Anuncio actualizado.</Alert>
      ) : notice.guardado === "publicado" ? (
        <Alert severity="success">Anuncio publicado.</Alert>
      ) : notice.guardado === "archivado" ? (
        <Alert severity="success">Anuncio archivado.</Alert>
      ) : null}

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
                Anuncios
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Todos los anuncios en cualquier estado.
              </Typography>
            </Box>
            <Chip
              size="small"
              variant="outlined"
              label={`${anuncios.length} anuncios`}
            />
          </Stack>

          {anuncios.length === 0 ? (
            <Alert severity="info" sx={{ mt: 2 }}>
              Aún no hay anuncios registrados.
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
                aria-label="Anuncios de la cartelera"
                sx={{ minWidth: 860 }}
              >
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>Título</TableCell>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>Estado</TableCell>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>
                      Publicado
                    </TableCell>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>
                      Actualizado
                    </TableCell>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>Adjunto</TableCell>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>Acciones</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {anuncios.map((anuncio) => (
                    <TableRow key={anuncio.id} hover>
                      <TableCell component="th" scope="row" sx={{ minWidth: 220 }}>
                        {anuncio.titulo}
                      </TableCell>
                      <TableCell>
                        <Chip
                          size="small"
                          variant="outlined"
                          color={estadoColor(anuncio.estado)}
                          label={
                            ESTADO_ANUNCIO_LABELS[anuncio.estado] ??
                            anuncio.estado
                          }
                        />
                      </TableCell>
                      <TableCell sx={{ whiteSpace: "nowrap" }}>
                        {formatDateTime(anuncio.fecha_publicacion)}
                      </TableCell>
                      <TableCell sx={{ whiteSpace: "nowrap" }}>
                        {formatDateTime(anuncio.updated_at)}
                      </TableCell>
                      <TableCell sx={{ whiteSpace: "nowrap" }}>
                        {anuncio.adjuntoUrl ? (
                          <Button
                            component="a"
                            href={anuncio.adjuntoUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            size="small"
                          >
                            Ver adjunto
                          </Button>
                        ) : (
                          "—"
                        )}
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
                              onClick={() => setDialog({ initial: anuncio })}
                            >
                              Editar
                            </Button>
                            {anuncio.estado !== "publicado" ? (
                              <form action={publicarAnuncio}>
                                <input type="hidden" name="id" value={anuncio.id} />
                                <Button size="small" type="submit">
                                  Publicar
                                </Button>
                              </form>
                            ) : null}
                            {anuncio.estado !== "archivado" ? (
                              <form action={archivarAnuncio}>
                                <input type="hidden" name="id" value={anuncio.id} />
                                <Button size="small" type="submit" color="warning">
                                  Archivar
                                </Button>
                              </form>
                            ) : null}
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
        <AnuncioFormDialog
          key={dialog.initial?.id ?? "nuevo"}
          open
          onClose={() => setDialog(null)}
          initial={dialog.initial}
        />
      ) : null}
    </Stack>
  );
}
