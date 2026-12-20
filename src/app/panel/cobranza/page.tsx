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
import { SkipLink } from "@/components/skip-link";
import { ROLE_LABELS } from "@/lib/auth";
import {
  type MorosoRow,
  type PagoCobranzaRow,
  type PeriodoCobranza,
  type RelacionCobranzaRow,
} from "@/lib/cobranza";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

import { AdminCobranza } from "./admin-cobranza";
import { MiEstadoCuenta } from "./mi-estado-cuenta";

export const metadata: Metadata = {
  title: "Cobranza | LUMA",
};

export const dynamic = "force-dynamic";

type SearchParams = Promise<{
  periodo?: string | string[] | undefined;
  pago?: string | string[] | undefined;
  reintento?: string | string[] | undefined;
  obs?: string | string[] | undefined;
}>;

function CobranzaFrame({ children }: { children: ReactNode }) {
  return (
    <Box sx={{ minHeight: "100dvh", bgcolor: "background.default" }}>
      <SkipLink />
      <Container
        component="main"
        id="contenido"
        tabIndex={-1}
        maxWidth="xl"
        sx={{ py: { xs: 3, md: 6 } }}
      >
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

export default async function CobranzaPage({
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

    const [recibosResult, pagosResult, periodosResult] = await Promise.all([
      supabase
        .from("v_mi_estado_cuenta")
        .select(
          "recibo_id, apto_id, apto_codigo, periodo_id, anio, mes, fecha_limite, saldo_anterior_usd, cuota_usd, monto_ajustado_usd, motivo_ajuste, pagos_usd, saldo_actual_usd, provisional",
        )
        .order("anio", { ascending: false })
        .order("mes", { ascending: false }),
      supabase
        .from("pagos")
        .select(
          "id, apto_id, concepto, monto_bs, monto_usd, tasa_bcv, fecha_pago, metodo, referencia, clasificacion, estado",
        )
        .order("fecha_pago", { ascending: false })
        .order("created_at", { ascending: false }),
      supabase
        .from("periodos")
        .select("id, anio, mes, observacion")
        .order("anio", { ascending: false })
        .order("mes", { ascending: false }),
    ]);

    if (recibosResult.error || pagosResult.error || periodosResult.error) {
      console.error(
        "No se pudo cargar el estado de cuenta del vecino:",
        recibosResult.error ?? pagosResult.error ?? periodosResult.error,
      );
      return (
        <CobranzaFrame>
          <Alert severity="error">
            No se pudo cargar tu estado de cuenta. Intenta recargar la página.
          </Alert>
        </CobranzaFrame>
      );
    }

    const observacionesPorPeriodo: Record<string, string | null> =
      Object.fromEntries(
        (periodosResult.data ?? []).map((periodo) => [
          periodo.id,
          periodo.observacion,
        ]),
      );

    let aptoCodigo =
      (recibosResult.data ?? []).find((row) => row.apto_codigo)?.apto_codigo ??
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
      <CobranzaFrame>
        <MiEstadoCuenta
          aptoCodigo={aptoCodigo}
          recibos={recibosResult.data ?? []}
          pagos={pagosResult.data ?? []}
          observacionesPorPeriodo={observacionesPorPeriodo}
        />
      </CobranzaFrame>
    );
  }

  if (perfil.rol !== "ADMIN" && perfil.rol !== "CONTADOR") {
    redirect("/panel");
  }

  const {
    periodo: periodoParam,
    pago: pagoParam,
    reintento: reintentoParam,
    obs: obsParam,
  } = await searchParams;
  const requestedPeriodoId =
    typeof periodoParam === "string" ? periodoParam : null;
  const paymentNotice: "creado" | "idempotente" | null =
    pagoParam === "registrado"
      ? reintentoParam === "1"
        ? "idempotente"
        : "creado"
      : null;

  const [periodosResult, periodosConRecibosResult, aptosResult] =
    await Promise.all([
      supabase
        .from("periodos")
        .select("id, anio, mes, estado, observacion")
        .order("anio", { ascending: false })
        .order("mes", { ascending: false }),
      supabase.from("v_relacion_cobranza").select("anio, mes"),
      supabase.from("aptos").select("id, codigo"),
    ]);

  if (
    periodosResult.error ||
    periodosConRecibosResult.error ||
    aptosResult.error
  ) {
    console.error(
      "No se pudo cargar el encabezado de cobranza:",
      periodosResult.error ??
        periodosConRecibosResult.error ??
        aptosResult.error,
    );
    return (
      <CobranzaFrame>
        <Alert severity="error">
          No se pudo cargar la cobranza. Intenta recargar la página.
        </Alert>
      </CobranzaFrame>
    );
  }

  const periodos: PeriodoCobranza[] = periodosResult.data ?? [];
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

  let relacion: RelacionCobranzaRow[] = [];
  let pagos: PagoCobranzaRow[] = [];
  let morosos: MorosoRow[] = [];

  if (selectedPeriodo) {
    const [relacionResult, pagosResult, morososResult] = await Promise.all([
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
        .from("v_morosos")
        .select("apto_id, codigo, deuda_condominio_usd")
        .gt("deuda_condominio_usd", 0)
        .order("deuda_condominio_usd", { ascending: false })
        .order("codigo", { ascending: true }),
    ]);

    if (relacionResult.error || pagosResult.error || morososResult.error) {
      console.error(
        "No se pudo cargar la cobranza del periodo:",
        relacionResult.error ?? pagosResult.error ?? morososResult.error,
      );
      return (
        <CobranzaFrame>
          <Alert severity="error">
            No se pudo cargar la cobranza del periodo. Intenta recargar la
            página.
          </Alert>
        </CobranzaFrame>
      );
    }

    relacion = relacionResult.data ?? [];
    pagos = pagosResult.data ?? [];
    morosos = morososResult.data ?? [];
  }

  const aptosPorId = Object.fromEntries(
    (aptosResult.data ?? []).map((apto) => [apto.id, apto.codigo]),
  );

  return (
    <CobranzaFrame>
      <AdminCobranza
        roleLabel={ROLE_LABELS[perfil.rol] ?? perfil.rol}
        periodos={periodos}
        selectedPeriodo={selectedPeriodo}
        relacion={relacion}
        pagos={pagos}
        aptosPorId={aptosPorId}
        morosos={morosos}
        canRegisterPayment={perfil.rol === "ADMIN"}
        paymentNotice={paymentNotice}
        canEditObservacion={perfil.rol === "ADMIN"}
        observacionNotice={obsParam === "guardada"}
      />
    </CobranzaFrame>
  );
}
