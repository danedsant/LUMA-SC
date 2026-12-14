import type { Metadata } from "next";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { redirect } from "next/navigation";

import NextLink from "@/components/next-link";
import { isSupabaseConfigured } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

import { AdminResetPanel } from "./admin-reset-panel";

export const metadata: Metadata = {
  title: "Claves | LUMA",
};

export const dynamic = "force-dynamic";

export default async function ClavesPage() {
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

  const { data: actor } = await supabase
    .from("perfiles")
    .select("rol, activo")
    .eq("auth_uid", user.id)
    .maybeSingle();

  if (!actor || actor.rol !== "ADMIN" || !actor.activo) {
    redirect("/panel");
  }

  const admin = createAdminClient();
  const [requestsResult, vecinosResult, aptosResult] = await Promise.all([
    admin
      .from("solicitudes_reset")
      .select("id, auth_uid, usuario, apto_id, origen, nota, created_at")
      .eq("estado", "pendiente")
      .order("created_at", { ascending: true }),
    admin
      .from("perfiles")
      .select(
        "auth_uid, usuario, apto_id, debe_cambiar_password, seguridad_configurada, activo",
      )
      .eq("rol", "VECINO")
      .order("usuario", { ascending: true }),
    admin.from("aptos").select("id, codigo"),
  ]);

  const aptosPorId = Object.fromEntries(
    (aptosResult.data ?? []).map((apto) => [apto.id, apto.codigo]),
  );

  return (
    <Box sx={{ minHeight: "100dvh", bgcolor: "background.default" }}>
      <Container maxWidth="md" sx={{ py: { xs: 4, md: 6 } }}>
        <Stack spacing={3}>
          <Stack spacing={0.75}>
            <Typography variant="overline" color="primary.main">
              Junta / Administración
            </Typography>
            <Typography variant="h4" component="h1">
              Claves y recuperación
            </Typography>
            <Typography color="text.secondary">
              Atiende solicitudes y genera claves temporales para vecinos.
            </Typography>
          </Stack>

          <Button
            component={NextLink}
            href="/panel"
            variant="text"
            startIcon={<ArrowBackIcon />}
            sx={{ alignSelf: "flex-start" }}
          >
            Volver al panel
          </Button>

          <AdminResetPanel
            requests={requestsResult.data ?? []}
            vecinos={vecinosResult.data ?? []}
            aptosPorId={aptosPorId}
          />
        </Stack>
      </Container>
    </Box>
  );
}
