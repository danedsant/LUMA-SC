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
import type { CuotaGasPendiente, PeriodoGasOption } from "@/lib/gas";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

import { PagoGasForm } from "./pago-gas-form";

export const metadata: Metadata = {
  title: "Registrar pago de gas | LUMA",
};

export const dynamic = "force-dynamic";

type SearchParams = Promise<{
  periodo_gas?: string | string[];
  apto?: string | string[];
}>;

function paramValue(value: string | string[] | undefined): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

export default async function NuevoPagoGasPage({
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
      redirect("/panel/gas");
    }
    if (perfil.debe_cambiar_password || !perfil.seguridad_configurada) {
      redirect("/primer-ingreso");
    }
    redirect("/panel");
  }

  const params = await searchParams;
  const requestedPeriodoGasId = paramValue(params.periodo_gas);
  const requestedAptoId = paramValue(params.apto);

  const [periodosGasResult, periodosResult, cuotasResult] = await Promise.all([
    supabase
      .from("periodos_gas")
      .select("id, periodo_id, modalidad, cuota_usd"),
    supabase.from("periodos").select("id, anio, mes, estado"),
    supabase
      .from("v_gas_reporte")
      .select(
        "cuota_gas_id, apto_id, apto_codigo, periodo_gas_id, monto_usd, pagado_usd, pendiente_usd",
      )
      .gt("pendiente_usd", 0),
  ]);

  if (periodosGasResult.error || periodosResult.error || cuotasResult.error) {
    console.error(
      "No se pudo cargar el registro de pagos de gas:",
      periodosGasResult.error ?? periodosResult.error ?? cuotasResult.error,
    );
    return (
      <Box sx={{ minHeight: "100dvh", bgcolor: "background.default" }}>
        <Container maxWidth="lg" sx={{ py: { xs: 3, md: 6 } }}>
          <Stack spacing={3}>
            <Button
              component={NextLink}
              href="/panel/gas"
              variant="text"
              startIcon={<ArrowBackIcon />}
              sx={{ alignSelf: "flex-start", ml: -1.5 }}
            >
              Volver a gas
            </Button>
            <Alert severity="error">
              No se pudo cargar el formulario de pago de gas. Intenta recargar
              la página.
            </Alert>
          </Stack>
        </Container>
      </Box>
    );
  }

  const periodoById = new Map(
    (periodosResult.data ?? []).map((periodo) => [periodo.id, periodo]),
  );

  const periodosGas: PeriodoGasOption[] = (periodosGasResult.data ?? [])
    .flatMap((pg) => {
      const periodo = periodoById.get(pg.periodo_id);
      if (!periodo) return [];
      return [
        {
          id: pg.id,
          periodoId: pg.periodo_id,
          anio: periodo.anio,
          mes: periodo.mes,
          estadoPeriodo: periodo.estado,
          modalidad: pg.modalidad,
          cuotaUsd: Number(pg.cuota_usd ?? 0),
        },
      ];
    })
    .sort((a, b) => {
      if (a.anio !== b.anio) return b.anio - a.anio;
      return b.mes - a.mes;
    });

  const cuotas: CuotaGasPendiente[] = (cuotasResult.data ?? [])
    .flatMap((row) => {
      if (!row.cuota_gas_id || !row.apto_id || !row.periodo_gas_id) return [];
      return [
        {
          cuotaGasId: row.cuota_gas_id,
          aptoId: row.apto_id,
          aptoCodigo: row.apto_codigo ?? "—",
          periodoGasId: row.periodo_gas_id,
          montoUsd: Number(row.monto_usd ?? 0),
          pagadoUsd: Number(row.pagado_usd ?? 0),
          pendienteUsd: Number(row.pendiente_usd ?? 0),
        },
      ];
    })
    .sort((a, b) => a.aptoCodigo.localeCompare(b.aptoCodigo));

  const periodoGasConCuotas = new Set(cuotas.map((c) => c.periodoGasId));
  const defaultPeriodoGasId =
    (requestedPeriodoGasId &&
    periodosGas.some(
      (pg) =>
        pg.id === requestedPeriodoGasId && pg.estadoPeriodo === "abierto",
    )
      ? requestedPeriodoGasId
      : null) ??
    periodosGas.find(
      (pg) => pg.estadoPeriodo === "abierto" && periodoGasConCuotas.has(pg.id),
    )?.id ??
    periodosGas.find((pg) => pg.estadoPeriodo === "abierto")?.id ??
    null;

  const defaultAptoId =
    requestedAptoId &&
    cuotas.some(
      (cuota) =>
        cuota.aptoId === requestedAptoId &&
        cuota.periodoGasId === defaultPeriodoGasId,
    )
      ? requestedAptoId
      : "";

  const backHref = defaultPeriodoGasId
    ? `/panel/gas?periodo=${encodeURIComponent(
        periodosGas.find((pg) => pg.id === defaultPeriodoGasId)?.periodoId ??
          "",
      )}`
    : "/panel/gas";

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
            Volver a gas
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
              Registrar pago de gas
            </Typography>
            <Typography color="text.secondary" sx={{ maxWidth: 720 }}>
              Registra el pago de la cuota de gas de un apartamento y adjunta el
              comprobante si está disponible.
            </Typography>
          </Stack>

          {periodosGas.length === 0 || cuotas.length === 0 || !defaultPeriodoGasId ? (
            <Alert severity="warning">
              {periodosGas.length === 0
                ? "No hay periodos de gas configurados."
                : cuotas.length === 0
                  ? "No hay cuotas de gas con saldo pendiente."
                  : "No hay periodos de gas abiertos para registrar pagos."}
            </Alert>
          ) : (
            <Card>
              <CardContent sx={{ p: { xs: 2.5, sm: 4 } }}>
                <PagoGasForm
                  periodosGas={periodosGas}
                  cuotas={cuotas}
                  defaultPeriodoGasId={defaultPeriodoGasId}
                  defaultAptoId={defaultAptoId}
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
