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
import { formatPeriodo } from "@/lib/cobranza";
import { fechaHoyCaracas } from "@/lib/cobranza-pagos";
import {
  CONCEPTO_PAGO_CUENTA,
  type PagoOpcion,
  type PeriodoEgresoOption,
} from "@/lib/egresos";
import { formatBs, formatDate } from "@/lib/format";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

import { MovimientoForm } from "./movimiento-form";

export const metadata: Metadata = {
  title: "Registrar movimiento bancario | LUMA",
};

export const dynamic = "force-dynamic";

type SearchParams = Promise<{
  periodo?: string | string[] | undefined;
  pago?: string | string[] | undefined;
}>;

function paramValue(value: string | string[] | undefined): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

export default async function NuevoMovimientoPage({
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
  const requestedPagoId = paramValue(params.pago);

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
  const selectedPeriodo =
    periodos.find((periodo) => periodo.id === defaultPeriodoId) ?? null;

  let pagos: PagoOpcion[] = [];
  let pagosError = false;
  if (defaultPeriodoId) {
    const { data: pagosData, error: pagosErrorRaw } = await supabase
      .from("pagos")
      .select("id, concepto, monto_bs, fecha_pago, referencia")
      .eq("periodo_id", defaultPeriodoId)
      .order("fecha_pago", { ascending: false });
    if (pagosErrorRaw) {
      pagosError = true;
    } else {
      pagos = (pagosData ?? []).map((pago) => {
        const concepto = CONCEPTO_PAGO_CUENTA[pago.concepto] ?? pago.concepto;
        const ref = pago.referencia ? ` · ${pago.referencia}` : "";
        return {
          id: pago.id,
          label: `${formatDate(pago.fecha_pago)} · ${concepto} · ${formatBs(pago.monto_bs)}${ref}`,
        };
      });
    }
  }

  const defaultPagoId =
    requestedPagoId && pagos.some((pago) => pago.id === requestedPagoId)
      ? requestedPagoId
      : "";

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
              Registrar movimiento bancario
            </Typography>
            <Typography color="text.secondary" sx={{ maxWidth: 720 }}>
              Registra un movimiento del estado de cuenta y vincúlalo a un pago
              si corresponde (conciliación manual).
            </Typography>
          </Stack>

          {error || pagosError ? (
            <Alert severity="error">
              No se pudo cargar el formulario de movimiento. Intenta recargar la
              página.
            </Alert>
          ) : !selectedPeriodo ? (
            <Alert severity="warning">
              No hay periodos abiertos para registrar movimientos.
            </Alert>
          ) : (
            <Card>
              <CardContent sx={{ p: { xs: 2.5, sm: 4 } }}>
                <MovimientoForm
                  periodoId={selectedPeriodo.id}
                  periodoLabel={formatPeriodo(
                    selectedPeriodo.anio,
                    selectedPeriodo.mes,
                  )}
                  pagos={pagos}
                  defaultPagoId={defaultPagoId}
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
