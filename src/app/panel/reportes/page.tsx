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
import type { PagoCobranzaRow, RelacionCobranzaRow } from "@/lib/cobranza";
import type { FinanzasReporteRow } from "@/lib/egresos";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

import { AdminReportes } from "./admin-reportes";

export const metadata: Metadata = {
  title: "Reportes | LUMA",
};

export const dynamic = "force-dynamic";

type PeriodoItem = {
  id: string;
  anio: number;
  mes: number;
  estado: string;
};
type AptoItem = { id: string; codigo: string };

type SearchParams = Promise<{
  periodo?: string | string[] | undefined;
  apto?: string | string[] | undefined;
}>;

function paramValue(value: string | string[] | undefined): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function ReportesFrame({ children }: { children: ReactNode }) {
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

export default async function ReportesPage({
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

  if (perfil.rol !== "ADMIN" && perfil.rol !== "CONTADOR") {
    redirect("/panel");
  }

  const params = await searchParams;
  const requestedPeriodoId = paramValue(params.periodo);
  const requestedAptoId = paramValue(params.apto);

  const [periodosResult, periodosConRecibosResult, aptosResult] =
    await Promise.all([
      supabase
        .from("periodos")
        .select("id, anio, mes, estado")
        .order("anio", { ascending: false })
        .order("mes", { ascending: false }),
      supabase.from("v_relacion_cobranza").select("anio, mes"),
      supabase
        .from("aptos")
        .select("id, codigo")
        .order("codigo", { ascending: true }),
    ]);

  if (
    periodosResult.error ||
    periodosConRecibosResult.error ||
    aptosResult.error
  ) {
    console.error(
      "No se pudo cargar el encabezado de reportes:",
      periodosResult.error ??
        periodosConRecibosResult.error ??
        aptosResult.error,
    );
    return (
      <ReportesFrame>
        <Alert severity="error">
          No se pudo cargar reportes. Intenta recargar la página.
        </Alert>
      </ReportesFrame>
    );
  }

  const periodos: PeriodoItem[] = periodosResult.data ?? [];
  const aptos: AptoItem[] = aptosResult.data ?? [];
  const periodosConRecibos = new Set(
    (periodosConRecibosResult.data ?? []).map(
      (periodo) => `${periodo.anio}-${periodo.mes}`,
    ),
  );
  const selectedPeriodo =
    periodos.find((periodo) => periodo.id === requestedPeriodoId) ??
    periodos.find((periodo) =>
      periodosConRecibos.has(`${periodo.anio}-${periodo.mes}`),
    ) ??
    periodos[0] ??
    null;
  const selectedApto =
    aptos.find((apto) => apto.id === requestedAptoId) ?? null;

  let relacion: RelacionCobranzaRow[] = [];
  let pagos: PagoCobranzaRow[] = [];
  let finanzas: FinanzasReporteRow | null = null;
  let aptoRelacion: RelacionCobranzaRow[] = [];
  let aptoPagos: PagoCobranzaRow[] = [];

  const periodoPromise = selectedPeriodo
    ? Promise.all([
        supabase
          .from("v_relacion_cobranza")
          .select(
            "anio, mes, apto_codigo, saldo_anterior_usd, cuota_usd, monto_ajustado_usd, pagos_usd, saldo_actual_usd, provisional",
          )
          .eq("anio", selectedPeriodo.anio)
          .eq("mes", selectedPeriodo.mes)
          .order("apto_codigo", { ascending: true }),
        supabase
          .from("pagos")
          .select(
            "id, apto_id, concepto, monto_bs, monto_usd, tasa_bcv, fecha_pago, metodo, referencia, clasificacion, estado",
          )
          .eq("periodo_id", selectedPeriodo.id)
          .order("fecha_pago", { ascending: false })
          .order("created_at", { ascending: false }),
        supabase
          .from("v_finanzas_reporte")
          .select("*")
          .eq("periodo_id", selectedPeriodo.id)
          .maybeSingle(),
      ])
    : Promise.resolve(null);

  const aptoPromise = selectedApto
    ? Promise.all([
        supabase
          .from("v_relacion_cobranza")
          .select(
            "anio, mes, apto_codigo, saldo_anterior_usd, cuota_usd, monto_ajustado_usd, pagos_usd, saldo_actual_usd, provisional",
          )
          .eq("apto_codigo", selectedApto.codigo)
          .order("anio", { ascending: true })
          .order("mes", { ascending: true }),
        supabase
          .from("pagos")
          .select(
            "id, apto_id, concepto, monto_bs, monto_usd, tasa_bcv, fecha_pago, metodo, referencia, clasificacion, estado",
          )
          .eq("apto_id", selectedApto.id)
          .order("fecha_pago", { ascending: false })
          .order("created_at", { ascending: false }),
      ])
    : Promise.resolve(null);

  const [periodoData, aptoData] = await Promise.all([
    periodoPromise,
    aptoPromise,
  ]);

  if (periodoData) {
    const [relacionResult, pagosResult, finanzasResult] = periodoData;
    if (relacionResult.error || pagosResult.error || finanzasResult.error) {
      console.error(
        "No se pudo cargar el periodo de reportes:",
        relacionResult.error ?? pagosResult.error ?? finanzasResult.error,
      );
      return (
        <ReportesFrame>
          <Alert severity="error">
            No se pudo cargar el periodo de reportes. Intenta recargar la
            página.
          </Alert>
        </ReportesFrame>
      );
    }
    relacion = (relacionResult.data ?? []) as RelacionCobranzaRow[];
    pagos = (pagosResult.data ?? []) as PagoCobranzaRow[];
    finanzas = (finanzasResult.data ?? null) as FinanzasReporteRow | null;
  }

  if (aptoData) {
    const [relacionResult, pagosResult] = aptoData;
    if (relacionResult.error || pagosResult.error) {
      console.error(
        "No se pudo cargar el apartamento de reportes:",
        relacionResult.error ?? pagosResult.error,
      );
      return (
        <ReportesFrame>
          <Alert severity="error">
            No se pudo cargar el estado de cuenta del apartamento. Intenta
            recargar la página.
          </Alert>
        </ReportesFrame>
      );
    }
    aptoRelacion = (relacionResult.data ?? []) as RelacionCobranzaRow[];
    aptoPagos = (pagosResult.data ?? []) as PagoCobranzaRow[];
  }

  return (
    <ReportesFrame>
      <AdminReportes
        roleLabel={ROLE_LABELS[perfil.rol] ?? perfil.rol}
        periodos={periodos}
        selectedPeriodo={selectedPeriodo}
        aptos={aptos}
        selectedApto={selectedApto}
        relacion={relacion}
        pagos={pagos}
        finanzas={finanzas}
        aptoRelacion={aptoRelacion}
        aptoPagos={aptoPagos}
      />
    </ReportesFrame>
  );
}
