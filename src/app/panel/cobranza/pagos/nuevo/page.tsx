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
import {
  fechaHoyCaracas,
  type AptoPagoOption,
  type PeriodoPagoOption,
  type ReciboPendientePago,
} from "@/lib/cobranza-pagos";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

import { PagoCondominioForm } from "./pago-condominio-form";

export const metadata: Metadata = {
  title: "Registrar pago | LUMA",
};

export const dynamic = "force-dynamic";

type SearchParams = Promise<{
  periodo?: string | string[];
  apto?: string | string[];
}>;

function paramValue(value: string | string[] | undefined): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

export default async function NuevoPagoCondominioPage({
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
      redirect("/panel/cobranza");
    }
    if (perfil.debe_cambiar_password || !perfil.seguridad_configurada) {
      redirect("/primer-ingreso");
    }
    redirect("/panel");
  }

  const params = await searchParams;
  const requestedPeriodoId = paramValue(params.periodo);
  const requestedAptoId = paramValue(params.apto);

  const [periodosResult, aptosResult, recibosResult] = await Promise.all([
    supabase
      .from("periodos")
      .select("id, anio, mes, estado, fecha_limite")
      .order("anio", { ascending: false })
      .order("mes", { ascending: false }),
    supabase.from("aptos").select("id, codigo").order("codigo", { ascending: true }),
    supabase
      .from("recibos_condominio")
      .select("id, apto_id, periodo_id, saldo_actual_usd, provisional")
      .gt("saldo_actual_usd", 0),
  ]);

  if (periodosResult.error || aptosResult.error || recibosResult.error) {
    console.error(
      "No se pudo cargar el registro de pagos:",
      periodosResult.error ?? aptosResult.error ?? recibosResult.error,
    );
    return (
      <Box sx={{ minHeight: "100dvh", bgcolor: "background.default" }}>
        <Container maxWidth="lg" sx={{ py: { xs: 3, md: 6 } }}>
          <Stack spacing={3}>
            <Button
              component={NextLink}
              href="/panel/cobranza"
              variant="text"
              startIcon={<ArrowBackIcon />}
              sx={{ alignSelf: "flex-start", ml: -1.5 }}
            >
              Volver a cobranza
            </Button>
            <Alert severity="error">
              No se pudo cargar el formulario de pago. Intenta recargar la página.
            </Alert>
          </Stack>
        </Container>
      </Box>
    );
  }

  const periodosRaw = periodosResult.data ?? [];
  const periodos: PeriodoPagoOption[] = periodosRaw.map((periodo) => ({
    id: periodo.id,
    anio: periodo.anio,
    mes: periodo.mes,
    estado: periodo.estado,
  }));
  const aptos: AptoPagoOption[] = aptosResult.data ?? [];
  const periodoById = new Map(periodosRaw.map((periodo) => [periodo.id, periodo]));

  const recibos: ReciboPendientePago[] = (recibosResult.data ?? []).flatMap(
    (recibo) => {
      const periodo = periodoById.get(recibo.periodo_id);
      if (!periodo) return [];
      return [
        {
          id: recibo.id,
          aptoId: recibo.apto_id,
          periodoId: recibo.periodo_id,
          anio: periodo.anio,
          mes: periodo.mes,
          fechaLimite: periodo.fecha_limite,
          saldoActualUsd: Number(recibo.saldo_actual_usd),
          provisional: recibo.provisional,
        },
      ];
    },
  );

  const defaultPeriodo =
    periodos.find(
      (periodo) =>
        periodo.id === requestedPeriodoId && periodo.estado === "abierto",
    ) ??
    periodos.find((periodo) => periodo.estado === "abierto") ??
    null;
  const defaultAptoId =
    requestedAptoId && aptos.some((apto) => apto.id === requestedAptoId)
      ? requestedAptoId
      : "";

  const backHref = defaultPeriodo
    ? `/panel/cobranza?periodo=${encodeURIComponent(defaultPeriodo.id)}`
    : "/panel/cobranza";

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
            Volver a cobranza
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
              Registrar pago de condominio
            </Typography>
            <Typography color="text.secondary" sx={{ maxWidth: 720 }}>
              Registra el pago, distribúyelo entre los recibos pendientes del
              apartamento y adjunta el comprobante si está disponible.
            </Typography>
          </Stack>

          {periodos.length === 0 || aptos.length === 0 || !defaultPeriodo ? (
            <Alert severity="warning">
              {periodos.length === 0
                ? "No hay periodos registrados para asociar el pago."
                : aptos.length === 0
                  ? "No hay apartamentos registrados."
                  : "No hay periodos abiertos para registrar pagos."}
            </Alert>
          ) : (
            <Card>
              <CardContent sx={{ p: { xs: 2.5, sm: 4 } }}>
                <PagoCondominioForm
                  aptos={aptos}
                  periodos={periodos}
                  recibos={recibos}
                  defaultAptoId={defaultAptoId}
                  defaultPeriodoId={defaultPeriodo.id}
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
