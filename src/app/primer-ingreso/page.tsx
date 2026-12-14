import type { Metadata } from "next";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { redirect } from "next/navigation";

import { isSupabaseConfigured } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

import { FirstLoginForm } from "./first-login-form";

export const metadata: Metadata = {
  title: "Primer ingreso | LUMA",
};

export const dynamic = "force-dynamic";

export default async function PrimerIngresoPage() {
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
      "usuario, rol, activo, apto_id, debe_cambiar_password, seguridad_configurada",
    )
    .eq("auth_uid", user.id)
    .maybeSingle();

  if (!perfil || !perfil.activo) {
    redirect("/login");
  }

  if (perfil.rol !== "VECINO") {
    redirect("/panel");
  }

  if (!perfil.debe_cambiar_password && perfil.seguridad_configurada) {
    redirect("/panel");
  }

  let aptoCodigo: string | null = null;
  if (perfil.apto_id) {
    const { data } = await admin
      .from("aptos")
      .select("codigo")
      .eq("id", perfil.apto_id)
      .maybeSingle();
    aptoCodigo = data?.codigo ?? null;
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
                  Primer ingreso
                </Typography>
                <Typography color="text.secondary">
                  Antes de usar el panel, protege tu cuenta.
                </Typography>
              </Stack>

              {!perfil.usuario ? (
                <Alert severity="error">
                  Tu cuenta no tiene un usuario asignado. Contacta a la Junta.
                </Alert>
              ) : (
                <FirstLoginForm
                  usuario={perfil.usuario}
                  aptoCodigo={aptoCodigo}
                />
              )}
            </Stack>
          </CardContent>
        </Card>
      </Container>
    </Box>
  );
}
