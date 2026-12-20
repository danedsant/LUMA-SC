import type { Metadata } from "next";
import AccountBalanceWalletOutlinedIcon from "@mui/icons-material/AccountBalanceWalletOutlined";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import CampaignOutlinedIcon from "@mui/icons-material/CampaignOutlined";
import VerifiedUserOutlinedIcon from "@mui/icons-material/VerifiedUserOutlined";
import BuildOutlinedIcon from "@mui/icons-material/BuildOutlined";
import AppBar from "@mui/material/AppBar";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Chip from "@mui/material/Chip";
import Container from "@mui/material/Container";
import Grid from "@mui/material/Grid";
import Stack from "@mui/material/Stack";
import Toolbar from "@mui/material/Toolbar";
import Typography from "@mui/material/Typography";

import NextLink from "@/components/next-link";
import { SkipLink } from "@/components/skip-link";
import type { AnuncioRow } from "@/lib/cartelera";
import type { IncidenciaPublicaRow } from "@/lib/incidencias";
import {
  CATEGORIA_INCIDENCIA_LABELS,
  ESTADO_INCIDENCIA_LABELS,
  type EstadoIncidencia,
} from "@/lib/incidencias";
import { isSupabaseConfigured } from "@/lib/env";
import { formatDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "LUMA — Torre 4, La Churuata",
  description:
    "Sistema de gestión comunicacional, incidencias y cobranza de la Torre 4 del Conjunto Residencial La Churuata.",
};

export const dynamic = "force-dynamic";

const modules = [
  {
    icon: CampaignOutlinedIcon,
    title: "Cartelera digital",
    description:
      "Anuncios, normativas y recibos en un solo lugar, siempre actualizados.",
  },
  {
    icon: BuildOutlinedIcon,
    title: "Reporte de averías",
    description:
      "Reporta con foto y sigue el estado de cada incidencia hasta su cierre.",
  },
  {
    icon: AccountBalanceWalletOutlinedIcon,
    title: "Cobranza y gas",
    description:
      "Consulta tu recibo, registra pagos y revisa tu saldo e histórico.",
  },
  {
    icon: VerifiedUserOutlinedIcon,
    title: "Transparencia",
    description:
      "Ingresos, egresos y conciliación con el estado de cuenta del condominio.",
  },
];

function estadoIncidenciaColor(
  estado: EstadoIncidencia | null,
): "default" | "warning" | "info" | "success" {
  if (estado === "pendiente") return "warning";
  if (estado === "en_proceso") return "info";
  if (estado === "resuelto") return "success";
  return "default";
}

export default async function Home() {
  let anuncios: Pick<
    AnuncioRow,
    "id" | "titulo" | "cuerpo" | "fecha_publicacion"
  >[] = [];
  let incidencias: Pick<
    IncidenciaPublicaRow,
    "id" | "categoria" | "ubicacion" | "descripcion" | "estado" | "updated_at"
  >[] = [];
  if (isSupabaseConfigured) {
    try {
      const supabase = await createClient();
      const [anunciosRes, incidenciasRes] = await Promise.all([
        supabase
          .from("anuncios")
          .select("id, titulo, cuerpo, fecha_publicacion")
          .eq("estado", "publicado")
          .order("fecha_publicacion", { ascending: false, nullsFirst: false })
          .limit(5),
        supabase
          .from("v_incidencias_publicas")
          .select("id, categoria, ubicacion, descripcion, estado, updated_at")
          .order("updated_at", { ascending: false })
          .limit(5),
      ]);
      if (!anunciosRes.error && anunciosRes.data) {
        anuncios = anunciosRes.data;
      }
      if (!incidenciasRes.error && incidenciasRes.data) {
        incidencias = incidenciasRes.data;
      }
    } catch (error) {
      console.error("No se pudo cargar el contenido público:", error);
    }
  }

  return (
    <Box sx={{ display: "flex", flexDirection: "column", minHeight: "100dvh" }}>
      <SkipLink />
      <AppBar
        position="static"
        sx={{ borderBottom: 1, borderColor: "divider", bgcolor: "background.paper" }}
      >
        <Container maxWidth="lg">
          <Toolbar disableGutters sx={{ gap: 2 }}>
            <Typography variant="h6" component="p" sx={{ flexGrow: 1 }}>
              LUMA
            </Typography>
            <Button component={NextLink} href="/login" variant="outlined">
              Acceder
            </Button>
          </Toolbar>
        </Container>
      </AppBar>

      <Box component="main" id="contenido" tabIndex={-1}>
      <Box
        component="section"
        sx={{
          background:
            "radial-gradient(1200px 500px at 20% 0%, #e6f2ec 0%, transparent 60%), #f6f8f6",
          borderBottom: 1,
          borderColor: "divider",
        }}
      >
        <Container maxWidth="lg" sx={{ py: { xs: 8, md: 12 } }}>
          <Stack spacing={3} sx={{ maxWidth: 760 }}>
            <Typography
              variant="overline"
              color="text.secondary"
              sx={{ letterSpacing: 1.5 }}
            >
              Conjunto Residencial La Churuata · Torre 4
            </Typography>
            <Typography variant="h2" component="h1" sx={{ fontSize: { xs: 38, md: 56 } }}>
              LUMA, la administración de tu torre en un solo lugar.
            </Typography>
            <Typography variant="h6" component="p" color="text.secondary" sx={{ fontWeight: 400 }}>
              Comunicación clara, averías con seguimiento y cobranza
              transparente. Diseñado para usarse desde el celular.
            </Typography>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
              <Button
                component={NextLink}
                href="/login"
                variant="contained"
                size="large"
                endIcon={<ArrowForwardIcon />}
              >
                Entrar a mi cuenta
              </Button>
              <Button component={NextLink} href="#modulos" variant="outlined" size="large">
                Conocer los módulos
              </Button>
            </Stack>
          </Stack>
        </Container>
      </Box>

      <Container component="section" id="modulos" maxWidth="lg" sx={{ py: 10 }}>
        <Stack spacing={1} sx={{ mb: 5 }}>
          <Typography variant="h3" component="h2">
            Todo lo que la torre necesita
          </Typography>
          <Typography color="text.secondary">
            Cuatro módulos pensados para la junta, los vecinos y la contadora.
          </Typography>
        </Stack>

        <Grid container spacing={3}>
          {modules.map(({ icon: Icon, title, description }) => (
            <Grid key={title} size={{ xs: 12, sm: 6 }}>
              <Card sx={{ height: "100%" }}>
                <CardContent sx={{ p: 3 }}>
                  <Box
                    sx={{
                      width: 44,
                      height: 44,
                      borderRadius: 2.5,
                      display: "grid",
                      placeItems: "center",
                      bgcolor: "primary.main",
                      color: "primary.contrastText",
                      mb: 2.5,
                    }}
                  >
                    <Icon fontSize="small" />
                  </Box>
                  <Typography variant="h6" component="h3" gutterBottom>
                    {title}
                  </Typography>
                  <Typography color="text.secondary">{description}</Typography>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      </Container>

      {anuncios.length > 0 ? (
        <Box
          component="section"
          id="cartelera"
          sx={{ borderTop: 1, borderColor: "divider", bgcolor: "background.paper" }}
        >
          <Container maxWidth="lg" sx={{ py: 10 }}>
            <Stack spacing={1} sx={{ mb: 5 }}>
              <Typography variant="h3" component="h2">
                Cartelera
              </Typography>
              <Typography color="text.secondary">
                Últimos anuncios publicados por la junta.
              </Typography>
            </Stack>
            <Stack spacing={2}>
              {anuncios.map((anuncio) => (
                <Card key={anuncio.id}>
                  <CardContent sx={{ p: 3 }}>
                    <Stack
                      direction={{ xs: "column", sm: "row" }}
                      spacing={1}
                      sx={{
                        justifyContent: "space-between",
                        alignItems: { xs: "flex-start", sm: "center" },
                        mb: 1,
                      }}
                    >
                      <Typography variant="h6" component="h3">
                        {anuncio.titulo}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {formatDateTime(anuncio.fecha_publicacion)}
                      </Typography>
                    </Stack>
                    <Typography color="text.secondary" sx={{ whiteSpace: "pre-wrap" }}>
                      {anuncio.cuerpo}
                    </Typography>
                  </CardContent>
                </Card>
              ))}
            </Stack>
          </Container>
        </Box>
      ) : null}

      {incidencias.length > 0 ? (
        <Box
          component="section"
          id="averias"
          sx={{ borderTop: 1, borderColor: "divider" }}
        >
          <Container maxWidth="lg" sx={{ py: 10 }}>
            <Stack spacing={1} sx={{ mb: 5 }}>
              <Typography variant="h3" component="h2">
                Estado de las incidencias
              </Typography>
              <Typography color="text.secondary">
                Consulta pública de las averías reportadas (sin datos del
                reportante).
              </Typography>
            </Stack>
            <Stack spacing={2}>
              {incidencias.map((incidencia) => (
                <Card key={incidencia.id}>
                  <CardContent sx={{ p: 3 }}>
                    <Stack
                      direction={{ xs: "column", sm: "row" }}
                      spacing={1}
                      sx={{
                        justifyContent: "space-between",
                        alignItems: { xs: "flex-start", sm: "center" },
                        mb: 1,
                      }}
                    >
                      <Stack
                        direction="row"
                        spacing={1}
                        sx={{ alignItems: "center", flexWrap: "wrap", gap: 1 }}
                      >
                        <Typography variant="h6" component="h3">
                          {CATEGORIA_INCIDENCIA_LABELS[
                            incidencia.categoria ?? ""
                          ] ??
                            incidencia.categoria ??
                            "Avería"}
                        </Typography>
                        <Chip
                          size="small"
                          variant="outlined"
                          color={estadoIncidenciaColor(incidencia.estado)}
                          label={
                            incidencia.estado
                              ? (ESTADO_INCIDENCIA_LABELS[incidencia.estado] ??
                                incidencia.estado)
                              : "—"
                          }
                        />
                      </Stack>
                      <Typography variant="caption" color="text.secondary">
                        {formatDateTime(incidencia.updated_at)}
                      </Typography>
                    </Stack>
                    {incidencia.ubicacion ? (
                      <Typography
                        variant="body2"
                        color="text.secondary"
                        sx={{ mb: 0.5 }}
                      >
                        Ubicación: {incidencia.ubicacion}
                      </Typography>
                    ) : null}
                    <Typography color="text.secondary" sx={{ whiteSpace: "pre-wrap" }}>
                      {incidencia.descripcion}
                    </Typography>
                  </CardContent>
                </Card>
              ))}
            </Stack>
          </Container>
        </Box>
      ) : null}
      </Box>

      <Box component="footer" sx={{ mt: "auto", borderTop: 1, borderColor: "divider", bgcolor: "background.paper" }}>
        <Container maxWidth="lg" sx={{ py: 4 }}>
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={1}
            sx={{ justifyContent: "space-between" }}
          >
            <Typography variant="body2" color="text.secondary">
              Proyecto de Servicio Comunitario UNEG · Ingeniería Informática
            </Typography>
            <Typography variant="body2" color="text.secondary">
              RIF J-31119491-6 · admn.churuatatorre4@gmail.com
            </Typography>
          </Stack>
        </Container>
      </Box>
    </Box>
  );
}
