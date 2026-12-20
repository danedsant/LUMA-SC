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
import type { CuotaGasReporteRow, PagoGasRow, PeriodoGasConfig } from "@/lib/gas";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

import { GasAdmin } from "./gas-admin";
import { GasVecino } from "./gas-vecino";

export const metadata: Metadata = {
  title: "Gas | LUMA",
};

export const dynamic = "force-dynamic";

const CUOTA_COLUMNS =
  "periodo_gas_id, periodo_id, anio, mes, apto_id, apto_codigo, cuota_gas_id, monto_usd, monto_bs, pagado_usd, pendiente_usd, clasificacion, estado, observacion";
const PAGO_COLUMNS =
  "id, apto_id, concepto, monto_bs, monto_usd, tasa_bcv, fecha_pago, metodo, referencia, clasificacion, estado";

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

function GasFrame({ children }: { children: ReactNode }) {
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

export default async function GasPage({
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
    .select(
      "rol, activo, debe_cambiar_password, seguridad_configurada, apto_id",
    )
    .eq("auth_uid", user.id)
    .maybeSingle();

  if (!perfil || !perfil.activo) {
    redirect("/login");
  }

  if (perfil.rol === "VECINO") {
    if (perfil.debe_cambiar_password || !perfil.seguridad_configurada) {
      redirect("/primer-ingreso");
    }

    const [cuotasResult, pagosResult] = await Promise.all([
      supabase
        .from("v_gas_reporte")
        .select(CUOTA_COLUMNS)
        .order("anio", { ascending: false })
        .order("mes", { ascending: false }),
      supabase
        .from("pagos")
        .select(PAGO_COLUMNS)
        .eq("concepto", "gas")
        .order("fecha_pago", { ascending: false })
        .order("created_at", { ascending: false }),
    ]);

    if (cuotasResult.error || pagosResult.error) {
      console.error(
        "No se pudo cargar el gas del vecino:",
        cuotasResult.error ?? pagosResult.error,
      );
      return (
        <GasFrame>
          <Alert severity="error">
            No se pudo cargar tu gas. Intenta recargar la página.
          </Alert>
        </GasFrame>
      );
    }

    let aptoCodigo =
      (cuotasResult.data ?? []).find((row) => row.apto_codigo)?.apto_codigo ??
      null;

    if (!aptoCodigo && perfil.apto_id) {
      const { data: apto } = await supabase
        .from("aptos")
        .select("codigo")
        .eq("id", perfil.apto_id)
        .maybeSingle();
      aptoCodigo = apto?.codigo ?? null;
    }

    return (
      <GasFrame>
        <GasVecino
          aptoCodigo={aptoCodigo}
          cuotas={(cuotasResult.data ?? []) as CuotaGasReporteRow[]}
          pagos={(pagosResult.data ?? []) as PagoGasRow[]}
        />
      </GasFrame>
    );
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
    config: guardadoParam === "config",
    cuotas: guardadoParam === "cuotas",
    pago:
      pagoParam === "registrado"
        ? reintentoParam === "1"
          ? ("idempotente" as const)
          : ("creado" as const)
        : null,
    fallo: falloParam,
  };

  const [periodosResult, periodosGasResult, aptosResult] = await Promise.all([
    supabase
      .from("periodos")
      .select("id, anio, mes, estado")
      .order("anio", { ascending: false })
      .order("mes", { ascending: false }),
    supabase
      .from("periodos_gas")
      .select(
        "id, periodo_id, modalidad, tarifa_litro_usd, litros, flete_bs, total_factura_bs, cuota_usd",
      ),
    supabase.from("aptos").select("id, codigo, servicio_gas"),
  ]);

  if (periodosResult.error || periodosGasResult.error || aptosResult.error) {
    console.error(
      "No se pudo cargar el encabezado de gas:",
      periodosResult.error ?? periodosGasResult.error ?? aptosResult.error,
    );
    return (
      <GasFrame>
        <Alert severity="error">
          No se pudo cargar el gas. Intenta recargar la página.
        </Alert>
      </GasFrame>
    );
  }

  const periodos = periodosResult.data ?? [];
  const periodosGas: PeriodoGasConfig[] = periodosGasResult.data ?? [];
  const configPorPeriodo = new Map(
    periodosGas.map((config) => [config.periodo_id, config]),
  );
  const aptos = aptosResult.data ?? [];
  const aptosPorId = Object.fromEntries(
    aptos.map((apto) => [apto.id, apto.codigo]),
  );
  const aptosConGas = aptos.filter((apto) => apto.servicio_gas).length;

  const selectedPeriodo =
    periodos.find((periodo) => periodo.id === requestedPeriodoId) ??
    periodos.find((periodo) => configPorPeriodo.has(periodo.id)) ??
    periodos[0] ??
    null;

  const selectedConfig = selectedPeriodo
    ? (configPorPeriodo.get(selectedPeriodo.id) ?? null)
    : null;

  let cuotas: CuotaGasReporteRow[] = [];
  let pagos: PagoGasRow[] = [];

  if (selectedPeriodo) {
    const [cuotasResult, pagosResult] = await Promise.all([
      supabase
        .from("v_gas_reporte")
        .select(CUOTA_COLUMNS)
        .eq("periodo_id", selectedPeriodo.id)
        .order("apto_codigo", { ascending: true }),
      supabase
        .from("pagos")
        .select(PAGO_COLUMNS)
        .eq("periodo_id", selectedPeriodo.id)
        .eq("concepto", "gas")
        .order("fecha_pago", { ascending: false })
        .order("created_at", { ascending: false }),
    ]);

    if (cuotasResult.error || pagosResult.error) {
      console.error(
        "No se pudo cargar el gas del periodo:",
        cuotasResult.error ?? pagosResult.error,
      );
      return (
        <GasFrame>
          <Alert severity="error">
            No se pudo cargar el gas del periodo. Intenta recargar la página.
          </Alert>
        </GasFrame>
      );
    }

    cuotas = (cuotasResult.data ?? []) as CuotaGasReporteRow[];
    pagos = (pagosResult.data ?? []) as PagoGasRow[];
  }

  return (
    <GasFrame>
      <GasAdmin
        roleLabel={ROLE_LABELS[perfil.rol] ?? perfil.rol}
        periodos={periodos}
        selectedPeriodo={selectedPeriodo}
        config={selectedConfig}
        cuotas={cuotas}
        pagos={pagos}
        aptosPorId={aptosPorId}
        aptosConGas={aptosConGas}
        canRegisterPayment={perfil.rol === "ADMIN"}
        notice={notice}
      />
    </GasFrame>
  );
}
