import type { Metadata } from "next";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { redirect } from "next/navigation";

import NextLink from "@/components/next-link";
import { isSupabaseConfigured } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

import { UpdateSecurityForm } from "./update-security-form";

export const metadata: Metadata = {
  title: "Seguridad | LUMA",
};

export const dynamic = "force-dynamic";

export default async function SeguridadPage() {
  if (!isSupabaseConfigured) {
    redirect("/login");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const admin = createAdminClient();
  const { data: perfil } = await admin
    .from("perfiles")
    .select(
      "usuario, rol, activo, debe_cambiar_password, seguridad_configurada",
    )
    .eq("auth_uid", user.id)
    .maybeSingle();

  if (!perfil || !perfil.activo) {
    redirect("/login");
  }
  if (perfil.rol !== "VECINO") {
    redirect("/panel");
  }
  if (perfil.debe_cambiar_password || !perfil.seguridad_configurada) {
    redirect("/primer-ingreso");
  }

  const { data: seguridad } = await admin
    .from("perfil_seguridad")
    .select("pregunta_1_id, pregunta_2_id")
    .eq("auth_uid", user.id)
    .maybeSingle();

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
      <Container maxWidth="sm" disableGutters>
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
                  Mis preguntas de seguridad
                </Typography>
                <Typography color="text.secondary">
                  Cámbialas si crees que alguien más las conoce.
                </Typography>
              </Stack>

              <UpdateSecurityForm
                usuario={perfil.usuario ?? ""}
                defaultQuestion1={seguridad?.pregunta_1_id ?? 0}
                defaultQuestion2={seguridad?.pregunta_2_id ?? 0}
              />

              <Button
                component={NextLink}
                href="/panel"
                variant="text"
                startIcon={<ArrowBackIcon />}
                sx={{ alignSelf: "flex-start" }}
              >
                Volver al panel
              </Button>
            </Stack>
          </CardContent>
        </Card>
      </Container>
    </Box>
  );
}
