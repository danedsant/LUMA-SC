import type { Metadata } from "next";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";

import NextLink from "@/components/next-link";
import { isValidUsuario, normalizeUsuario } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/env";
import {
  findProfileByUsuario,
  getSecurityQuestionIds,
} from "@/lib/security/reset";

import { ForgotPasswordForm } from "./forgot-password-form";

export const metadata: Metadata = {
  title: "Recuperar acceso | LUMA",
};

export const dynamic = "force-dynamic";

type Props = {
  searchParams: Promise<{ usuario?: string | string[] }>;
};

export default async function OlvideClavePage({ searchParams }: Props) {
  if (!isSupabaseConfigured) {
    return (
      <Box sx={{ p: 4 }}>
        <Alert severity="info">Supabase aún no está configurado.</Alert>
      </Box>
    );
  }

  const params = await searchParams;
  const rawUsuario = Array.isArray(params.usuario)
    ? params.usuario[0]
    : params.usuario;
  const usuario = normalizeUsuario(rawUsuario ?? "");

  let questions: { question1: number; question2: number } | null = null;

  if (isValidUsuario(usuario)) {
    const profile = await findProfileByUsuario(usuario);
    if (profile?.activo && profile.seguridad_configurada) {
      questions = await getSecurityQuestionIds(profile.auth_uid);
    }
  }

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
                  Recuperar acceso
                </Typography>
                <Typography color="text.secondary">
                  Ingresa tu usuario de apartamento para responder tus preguntas
                  de seguridad.
                </Typography>
              </Stack>

              {!usuario || !isValidUsuario(usuario) ? (
                <Stack
                  component="form"
                  action="/olvide-clave"
                  method="get"
                  spacing={2}
                >
                  <TextField
                    id="usuario"
                    name="usuario"
                    label="Usuario"
                    placeholder="apto11"
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    required
                    fullWidth
                  />
                  <Button type="submit" variant="contained" size="large" fullWidth>
                    Continuar
                  </Button>
                </Stack>
              ) : questions ? (
                <ForgotPasswordForm
                  usuario={usuario}
                  question1={questions.question1}
                  question2={questions.question2}
                />
              ) : (
                <Stack spacing={2}>
                  <Alert severity="warning">
                    No encontramos preguntas de seguridad para{" "}
                    <strong>{usuario}</strong>. Verifica el usuario o solicita
                    una clave temporal a la Junta.
                  </Alert>
                  <Button
                    component={NextLink}
                    href={`/solicitar-reset?usuario=${encodeURIComponent(usuario)}`}
                    variant="contained"
                  >
                    Solicitar clave temporal
                  </Button>
                </Stack>
              )}

              <Button
                component={NextLink}
                href="/login"
                variant="text"
                startIcon={<ArrowBackIcon />}
                sx={{ alignSelf: "flex-start" }}
              >
                Volver al acceso
              </Button>
            </Stack>
          </CardContent>
        </Card>
      </Container>
    </Box>
  );
}
