import type { Metadata } from "next";
import { randomUUID } from "node:crypto";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { redirect } from "next/navigation";

import NextLink from "@/components/next-link";
import { fechaHoyCaracas } from "@/lib/cobranza-pagos";
import type { PeriodoEgresoOption } from "@/lib/egresos";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

import { OtroIngresoForm } from "./otro-ingreso-form";

export const metadata: Metadata = {
  title: "Registrar otro ingreso | LUMA",
};

export const dynamic = "force-dynamic";

type SearchParams = Promise<{ periodo?: string | string[] | undefined }>;

function paramValue(value: string | string[] | undefined): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

export default async function NuevoOtroIngresoPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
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

  const { data: perfil } = await supabase
    .from("perfiles")
    .select("rol, activo, debe_cambiar_password, seguridad_configurada")
    .eq("auth_uid", user.id)
    .maybeSingle();

  if (!perfil || !perfil.activo) {
    redirect("/login");
  }

  if (perfil.rol !== "ADMIN") {
    if (perfil.rol === "CONTADOR") {
      redirect("/panel/egresos");
    }
    if (perfil.debe_cambiar_password || !perfil.seguridad_configurada) {
      redirect("/primer-ingreso");
    }
    redirect("/panel");
  }

  const params = await searchParams;
  const requestedPeriodoId = paramValue(params.periodo);

  const { data, error } = await supabase
    .from("periodos")
    .select("id, anio, mes, estado")
    .order("anio", { ascending: false })
    .order("mes", { ascending: false });

  const periodos: PeriodoEgresoOption[] = data ?? [];
  const defaultPeriodoId =
    (requestedPeriodoId &&
    periodos.some(
      (periodo) =>
        periodo.id === requestedPeriodoId && periodo.estado === "abierto",
    )
      ? requestedPeriodoId
      : null) ??
    periodos.find((periodo) => periodo.estado === "abierto")?.id ??
    "";

  const backHref = defaultPeriodoId
    ? `/panel/egresos?periodo=${encodeURIComponent(defaultPeriodoId)}`
    : "/panel/egresos";

  return (
    <Box sx={{ minHeight: "100dvh", bgcolor: "background.default" }}>
      <Container maxWidth="lg" sx={{ py: { xs: 3, md: 6 } }}>
        <Stack spacing={3}>
          <Button
            component={NextLink}
            href={backHref}
            variant="text"
            startIcon={<ArrowBackIcon />}
            sx={{ alignSelf: "flex-start", ml: -1.5 }}
          >
            Volver a egresos
          </Button>

          <Stack spacing={0.75}>
            <Typography
              variant="overline"
              color="primary.main"
              sx={{ letterSpacing: 1.5 }}
            >
              Administración
            </Typography>
            <Typography variant="h4" component="h1">
              Registrar otro ingreso
            </Typography>
            <Typography color="text.secondary" sx={{ maxWidth: 720 }}>
              Registra ingresos que no provienen de las cuotas (por ejemplo,
              efectivo u otros conceptos).
            </Typography>
          </Stack>

          {error ? (
            <Alert severity="error">
              No se pudo cargar el formulario de ingreso. Intenta recargar la
              página.
            </Alert>
          ) : periodos.length === 0 || !defaultPeriodoId ? (
            <Alert severity="warning">
              No hay periodos abiertos para registrar ingresos.
            </Alert>
          ) : (
            <Card>
              <CardContent sx={{ p: { xs: 2.5, sm: 4 } }}>
                <OtroIngresoForm
                  periodos={periodos}
                  defaultPeriodoId={defaultPeriodoId}
                  today={fechaHoyCaracas()}
                  idempotencyKey={randomUUID()}
                />
              </CardContent>
            </Card>
          )}
        </Stack>
      </Container>
    </Box>
  );
}
