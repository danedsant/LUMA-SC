import type { Metadata } from "next";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";

import NextLink from "@/components/next-link";
import { normalizeUsuario } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/env";

import { RequestResetForm } from "./request-reset-form";

export const metadata: Metadata = {
  title: "Solicitar clave temporal | LUMA",
};

export const dynamic = "force-dynamic";

type Props = {
  searchParams: Promise<{ usuario?: string | string[] }>;
};

export default async function SolicitarResetPage({ searchParams }: Props) {
  const params = await searchParams;
  const rawUsuario = Array.isArray(params.usuario)
    ? params.usuario[0]
    : params.usuario;
  const usuario = normalizeUsuario(rawUsuario ?? "");

  return (
    <Box
      component="main"
      sx={{
        minHeight: "100dvh",
        display: "grid",
        placeItems: "center",
        bgcolor: "background.default",
        px: 2,
        py: 6,
      }}
    >
      <Container maxWidth="xs" disableGutters>
        <Card>
          <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
            <Stack spacing={3}>
              <Stack spacing={0.75}>
                <Typography
                  variant="overline"
                  color="primary.main"
                  sx={{ letterSpacing: 1.5 }}
                >
                  LUMA · Torre 4
                </Typography>
                <Typography variant="h5" component="h1">
                  Solicitar clave temporal
                </Typography>
                <Typography color="text.secondary">
                  Usa esta opción si olvidaste tus respuestas de seguridad, no
                  las configuraste o tu cuenta quedó bloqueada.
                </Typography>
              </Stack>

              {isSupabaseConfigured ? (
                <RequestResetForm usuarioInicial={usuario} />
              ) : (
                <Alert severity="info">Supabase aún no está configurado.</Alert>
              )}

              <Button
                component={NextLink}
                href="/olvide-clave"
                variant="text"
                startIcon={<ArrowBackIcon />}
                sx={{ alignSelf: "flex-start" }}
              >
                Volver a preguntas de seguridad
              </Button>
            </Stack>
          </CardContent>
        </Card>
      </Container>
    </Box>
  );
}
