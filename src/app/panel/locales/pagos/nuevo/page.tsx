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
import type { CuotaLocalPendiente, PeriodoLocalOption } from "@/lib/locales";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

import { PagoLocalForm } from "./pago-local-form";

export const metadata: Metadata = {
  title: "Registrar pago de local | LUMA",
};

export const dynamic = "force-dynamic";

type SearchParams = Promise<{
  periodo?: string | string[];
  local?: string | string[];
}>;

function paramValue(value: string | string[] | undefined): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

export default async function NuevoPagoLocalPage({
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
      redirect("/panel/locales");
    }
    if (perfil.debe_cambiar_password || !perfil.seguridad_configurada) {
      redirect("/primer-ingreso");
    }
    redirect("/panel");
  }

  const params = await searchParams;
  const requestedPeriodoId = paramValue(params.periodo);
  const requestedLocalId = paramValue(params.local);

  const [periodosResult, cuotasResult] = await Promise.all([
    supabase
      .from("periodos")
      .select("id, anio, mes, estado")
      .order("anio", { ascending: false })
      .order("mes", { ascending: false }),
    supabase
      .from("v_locales_reporte")
      .select(
        "cuota_local_id, local_id, local_nombre, periodo_id, cuota_usd, pagado_usd, pendiente_usd",
      )
      .gt("pendiente_usd", 0),
  ]);

  if (periodosResult.error || cuotasResult.error) {
    console.error(
      "No se pudo cargar el registro de pagos de locales:",
      periodosResult.error ?? cuotasResult.error,
    );
    return (
      <Box sx={{ minHeight: "100dvh", bgcolor: "background.default" }}>
        <Container maxWidth="lg" sx={{ py: { xs: 3, md: 6 } }}>
          <Stack spacing={3}>
            <Button
              component={NextLink}
              href="/panel/locales"
              variant="text"
              startIcon={<ArrowBackIcon />}
              sx={{ alignSelf: "flex-start", ml: -1.5 }}
            >
              Volver a locales
            </Button>
            <Alert severity="error">
              No se pudo cargar el formulario de pago de locales. Intenta
              recargar la página.
            </Alert>
          </Stack>
        </Container>
      </Box>
    );
  }

  const periodos: PeriodoLocalOption[] = periodosResult.data ?? [];

  const cuotas: CuotaLocalPendiente[] = (cuotasResult.data ?? [])
    .flatMap((row) => {
      if (!row.cuota_local_id || !row.local_id || !row.periodo_id) return [];
      return [
        {
          cuotaLocalId: row.cuota_local_id,
          localId: row.local_id,
          localNombre: row.local_nombre ?? "—",
          periodoId: row.periodo_id,
          cuotaUsd: Number(row.cuota_usd ?? 0),
          pagadoUsd: Number(row.pagado_usd ?? 0),
          pendienteUsd: Number(row.pendiente_usd ?? 0),
        },
      ];
    })
    .sort((a, b) => a.localNombre.localeCompare(b.localNombre));

  const periodosConCuotas = new Set(cuotas.map((c) => c.periodoId));
  const defaultPeriodoId =
    (requestedPeriodoId &&
    periodos.some(
      (periodo) =>
        periodo.id === requestedPeriodoId && periodo.estado === "abierto",
    )
      ? requestedPeriodoId
      : null) ??
    periodos.find(
      (periodo) =>
        periodo.estado === "abierto" && periodosConCuotas.has(periodo.id),
    )?.id ??
    periodos.find((periodo) => periodo.estado === "abierto")?.id ??
    null;

  const defaultLocalId =
    requestedLocalId &&
    cuotas.some(
      (cuota) =>
        cuota.localId === requestedLocalId &&
        cuota.periodoId === defaultPeriodoId,
    )
      ? requestedLocalId
      : "";

  const backHref = defaultPeriodoId
    ? `/panel/locales?periodo=${encodeURIComponent(defaultPeriodoId)}`
    : "/panel/locales";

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
            Volver a locales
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
              Registrar pago de local
            </Typography>
            <Typography color="text.secondary" sx={{ maxWidth: 720 }}>
              Registra el pago del alquiler de un local y adjunta el comprobante
              si está disponible.
            </Typography>
          </Stack>

          {periodos.length === 0 ||
          cuotas.length === 0 ||
          !defaultPeriodoId ? (
            <Alert severity="warning">
              {periodos.length === 0
                ? "No hay periodos registrados."
                : cuotas.length === 0
                  ? "No hay cuotas de locales con saldo pendiente."
                  : "No hay periodos abiertos para registrar pagos."}
            </Alert>
          ) : (
            <Card>
              <CardContent sx={{ p: { xs: 2.5, sm: 4 } }}>
                <PagoLocalForm
                  periodos={periodos}
                  cuotas={cuotas}
                  defaultPeriodoId={defaultPeriodoId}
                  defaultLocalId={defaultLocalId}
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
