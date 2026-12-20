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
import type {
  ConciliacionRow,
  EgresoRow,
  FinanzasReporteRow,
  LocalesSaldoRow,
  MovimientoBancoRow,
  OtroIngresoRow,
  PagoConciliacion,
} from "@/lib/egresos";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

import { EgresosAdmin } from "./admin-egresos";

export const metadata: Metadata = {
  title: "Ingresos, egresos y conciliación | LUMA",
};

export const dynamic = "force-dynamic";

type PeriodoItem = {
  id: string;
  anio: number;
  mes: number;
  estado: string;
};

type SaldoReal = {
  saldo_banco: number | null;
  fecha: string;
  cuenta: string;
} | null;

const EGRESO_COLUMNS =
  "id, periodo_id, cuenta_origen, fecha, descripcion, factura, monto_bs, tasa, monto_usd, tipo, imputado_a, proveedor, observacion";
const OTRO_INGRESO_COLUMNS =
  "id, periodo_id, cuenta, concepto, monto_bs, tasa, monto_usd, fecha, referencia";
const MOVIMIENTO_COLUMNS =
  "id, cuenta, fecha, descripcion, referencia, monto_bs, tasa, monto_usd, conciliado, pago_id, saldo_banco, origen";

type SearchParams = Promise<{
  periodo?: string | string[] | undefined;
  guardado?: string | string[] | undefined;
  reintento?: string | string[] | undefined;
  fallo?: string | string[] | undefined;
}>;

function paramValue(value: string | string[] | undefined): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function EgresosFrame({ children }: { children: ReactNode }) {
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

export default async function EgresosPage({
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
  const reintentoParam = paramValue(params.reintento);
  const falloParam = paramValue(params.fallo);

  const notice = {
    guardado: guardadoParam,
    reintento: reintentoParam === "1",
    fallo: falloParam,
  };

  const [periodosResult, saldoRealResult] = await Promise.all([
    supabase
      .from("periodos")
      .select("id, anio, mes, estado")
      .order("anio", { ascending: false })
      .order("mes", { ascending: false }),
    supabase
      .from("movimientos_banco")
      .select("saldo_banco, fecha, cuenta")
      .not("saldo_banco", "is", null)
      .order("fecha", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  if (periodosResult.error || saldoRealResult.error) {
    console.error(
      "No se pudo cargar el encabezado de egresos:",
      periodosResult.error ?? saldoRealResult.error,
    );
    return (
      <EgresosFrame>
        <Alert severity="error">
          No se pudo cargar ingresos y egresos. Intenta recargar la página.
        </Alert>
      </EgresosFrame>
    );
  }

  const periodos: PeriodoItem[] = periodosResult.data ?? [];
  const saldoReal: SaldoReal = saldoRealResult.data ?? null;
  const selectedPeriodo =
    periodos.find((periodo) => periodo.id === requestedPeriodoId) ??
    periodos[0] ??
    null;

  let egresos: EgresoRow[] = [];
  let otrosIngresos: OtroIngresoRow[] = [];
  let movimientos: MovimientoBancoRow[] = [];
  let finanzas: FinanzasReporteRow | null = null;
  let localesSaldo: LocalesSaldoRow | null = null;
  let conciliacion: ConciliacionRow | null = null;
  let pagos: PagoConciliacion[] = [];

  if (selectedPeriodo) {
    const mes = String(selectedPeriodo.mes).padStart(2, "0");
    const primerDia = `${selectedPeriodo.anio}-${mes}-01`;
    const ultimoDiaNum = new Date(
      Date.UTC(selectedPeriodo.anio, selectedPeriodo.mes, 0),
    ).getUTCDate();
    const ultimoDia = `${selectedPeriodo.anio}-${mes}-${String(ultimoDiaNum).padStart(2, "0")}`;

    const [
      egresosResult,
      otrosResult,
      movimientosResult,
      finanzasResult,
      localesSaldoResult,
      conciliacionResult,
      pagosResult,
    ] = await Promise.all([
      supabase
        .from("egresos")
        .select(EGRESO_COLUMNS)
        .eq("periodo_id", selectedPeriodo.id)
        .order("fecha", { ascending: false, nullsFirst: false })
        .order("created_at", { ascending: false }),
      supabase
        .from("otros_ingresos")
        .select(OTRO_INGRESO_COLUMNS)
        .eq("periodo_id", selectedPeriodo.id)
        .order("fecha", { ascending: false }),
      supabase
        .from("movimientos_banco")
        .select(MOVIMIENTO_COLUMNS)
        .gte("fecha", primerDia)
        .lte("fecha", ultimoDia)
        .order("fecha", { ascending: false })
        .order("created_at", { ascending: false }),
      supabase
        .from("v_finanzas_reporte")
        .select("*")
        .eq("periodo_id", selectedPeriodo.id)
        .maybeSingle(),
      supabase
        .from("v_locales_saldo")
        .select("*")
        .eq("periodo_id", selectedPeriodo.id)
        .maybeSingle(),
      supabase
        .from("v_conciliacion")
        .select(
          "anio, mes, movimientos_sin_pago, pagos_sin_movimiento, monto_sin_conciliar_bs",
        )
        .eq("anio", selectedPeriodo.anio)
        .eq("mes", selectedPeriodo.mes)
        .maybeSingle(),
      supabase
        .from("pagos")
        .select(
          "id, concepto, monto_bs, monto_usd, fecha_pago, referencia, local_id, apto_id",
        )
        .eq("periodo_id", selectedPeriodo.id)
        .order("fecha_pago", { ascending: false }),
    ]);

    if (
      egresosResult.error ||
      otrosResult.error ||
      movimientosResult.error ||
      finanzasResult.error ||
      localesSaldoResult.error ||
      conciliacionResult.error ||
      pagosResult.error
    ) {
      console.error(
        "No se pudo cargar el periodo de egresos:",
        egresosResult.error ??
          otrosResult.error ??
          movimientosResult.error ??
          finanzasResult.error ??
          localesSaldoResult.error ??
          conciliacionResult.error ??
          pagosResult.error,
      );
      return (
        <EgresosFrame>
          <Alert severity="error">
            No se pudo cargar el periodo de egresos. Intenta recargar la página.
          </Alert>
        </EgresosFrame>
      );
    }

    egresos = (egresosResult.data ?? []) as EgresoRow[];
    otrosIngresos = (otrosResult.data ?? []) as OtroIngresoRow[];
    movimientos = (movimientosResult.data ?? []) as MovimientoBancoRow[];
    finanzas = (finanzasResult.data ?? null) as FinanzasReporteRow | null;
    localesSaldo = (localesSaldoResult.data ?? null) as LocalesSaldoRow | null;
    conciliacion = (conciliacionResult.data ?? null) as ConciliacionRow | null;
    pagos = (pagosResult.data ?? []) as PagoConciliacion[];
  }

  return (
    <EgresosFrame>
      <EgresosAdmin
        roleLabel={ROLE_LABELS[perfil.rol] ?? perfil.rol}
        periodos={periodos}
        selectedPeriodo={selectedPeriodo}
        egresos={egresos}
        otrosIngresos={otrosIngresos}
        movimientos={movimientos}
        finanzas={finanzas}
        localesSaldo={localesSaldo}
        conciliacion={conciliacion}
        pagos={pagos}
        saldoReal={saldoReal}
        canManage={perfil.rol === "ADMIN"}
        notice={notice}
      />
    </EgresosFrame>
  );
}
