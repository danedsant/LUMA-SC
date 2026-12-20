import type { Metadata } from "next";
import type { ReactNode } from "react";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import { redirect } from "next/navigation";

import NextLink from "@/components/next-link";
import { ROLE_LABELS } from "@/lib/auth";
import { fechaHoyCaracas } from "@/lib/cobranza-pagos";
import type {
  LocalReporteRow,
  PagoLocalRow,
  PeriodoLocalOption,
} from "@/lib/locales";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

import { LocalesAdmin } from "./locales-admin";

export const metadata: Metadata = {
  title: "Locales | LUMA",
};

export const dynamic = "force-dynamic";

const CUOTA_COLUMNS =
  "cuota_local_id, periodo_id, anio, mes, local_id, local_nombre, encargado, telefono, contrato_inicio, contrato_fin, cuota_usd, monto_bs, pagado_usd, pendiente_usd, estado, fecha_limite_pago, pagado_banco_bs, pagado_efectivo_bs";
const PAGO_COLUMNS =
  "id, local_id, concepto, monto_bs, monto_usd, tasa_bcv, fecha_pago, metodo, referencia, clasificacion, estado";

type SearchParams = Promise<{
  periodo?: string | string[] | undefined;
  guardado?: string | string[] | undefined;
  pago?: string | string[] | undefined;
  reintento?: string | string[] | undefined;
  fallo?: string | string[] | undefined;
}>;

function paramValue(value: string | string[] | undefined): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function LocalesFrame({ children }: { children: ReactNode }) {
  return (
    <Box sx={{ minHeight: "100dvh", bgcolor: "background.default" }}>
      <Container maxWidth="xl" sx={{ py: { xs: 3, md: 6 } }}>
        <Stack spacing={3}>
          <Button
            component={NextLink}
            href="/panel"
            variant="text"
            startIcon={<ArrowBackIcon />}
            sx={{ alignSelf: "flex-start", ml: -1.5 }}
          >
            Volver al panel
          </Button>
          {children}
        </Stack>
      </Container>
    </Box>
  );
}

export default async function LocalesPage({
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

  if (perfil.rol === "VECINO") {
    if (perfil.debe_cambiar_password || !perfil.seguridad_configurada) {
      redirect("/primer-ingreso");
    }
    redirect("/panel");
  }

  if (perfil.rol !== "ADMIN" && perfil.rol !== "CONTADOR") {
    redirect("/panel");
  }

  const params = await searchParams;
  const requestedPeriodoId = paramValue(params.periodo);
  const guardadoParam = paramValue(params.guardado);
  const pagoParam = paramValue(params.pago);
  const reintentoParam = paramValue(params.reintento);
  const falloParam = paramValue(params.fallo);

  const notice = {
    cuotas: guardadoParam === "cuotas",
    pago:
      pagoParam === "registrado"
        ? reintentoParam === "1"
          ? ("idempotente" as const)
          : ("creado" as const)
        : null,
    fallo: falloParam,
  };

  const [periodosResult, localesResult, cuotasPeriodosResult] =
    await Promise.all([
      supabase
        .from("periodos")
        .select("id, anio, mes, estado")
        .order("anio", { ascending: false })
        .order("mes", { ascending: false }),
      supabase.from("locales").select("id, nombre, activo"),
      supabase.from("cuotas_locales").select("periodo_id"),
    ]);

  if (
    periodosResult.error ||
    localesResult.error ||
    cuotasPeriodosResult.error
  ) {
    console.error(
      "No se pudo cargar el encabezado de locales:",
      periodosResult.error ??
        localesResult.error ??
        cuotasPeriodosResult.error,
    );
    return (
      <LocalesFrame>
        <Alert severity="error">
          No se pudo cargar locales. Intenta recargar la página.
        </Alert>
      </LocalesFrame>
    );
  }

  const periodos: PeriodoLocalOption[] = periodosResult.data ?? [];
  const locales = localesResult.data ?? [];
  const localesPorId = Object.fromEntries(
    locales.map((local) => [local.id, local.nombre]),
  );
  const localesActivos = locales.filter((local) => local.activo).length;
  const periodosConCuotas = new Set(
    (cuotasPeriodosResult.data ?? []).map((row) => row.periodo_id),
  );

  const selectedPeriodo =
    periodos.find((periodo) => periodo.id === requestedPeriodoId) ??
    periodos.find((periodo) => periodosConCuotas.has(periodo.id)) ??
    periodos[0] ??
    null;

  let cuotas: LocalReporteRow[] = [];
  let pagos: PagoLocalRow[] = [];

  if (selectedPeriodo) {
    const [cuotasResult, pagosResult] = await Promise.all([
      supabase
        .from("v_locales_reporte")
        .select(CUOTA_COLUMNS)
        .eq("periodo_id", selectedPeriodo.id)
        .order("local_nombre", { ascending: true }),
      supabase
        .from("pagos")
        .select(PAGO_COLUMNS)
        .eq("periodo_id", selectedPeriodo.id)
        .eq("concepto", "local")
        .order("fecha_pago", { ascending: false })
        .order("created_at", { ascending: false }),
    ]);

    if (cuotasResult.error || pagosResult.error) {
      console.error(
        "No se pudo cargar locales del periodo:",
        cuotasResult.error ?? pagosResult.error,
      );
      return (
        <LocalesFrame>
          <Alert severity="error">
            No se pudo cargar locales del periodo. Intenta recargar la página.
          </Alert>
        </LocalesFrame>
      );
    }

    cuotas = (cuotasResult.data ?? []) as LocalReporteRow[];
    pagos = (pagosResult.data ?? []) as PagoLocalRow[];
  }

  return (
    <LocalesFrame>
      <LocalesAdmin
        roleLabel={ROLE_LABELS[perfil.rol] ?? perfil.rol}
        periodos={periodos}
        selectedPeriodo={selectedPeriodo}
        cuotas={cuotas}
        pagos={pagos}
        localesPorId={localesPorId}
        localesActivos={localesActivos}
        canManage={perfil.rol === "ADMIN"}
        today={fechaHoyCaracas()}
        notice={notice}
      />
    </LocalesFrame>
  );
}
