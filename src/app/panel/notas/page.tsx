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
import { formatPeriodo } from "@/lib/cobranza";
import { isSupabaseConfigured } from "@/lib/env";
import {
  ordenarNotasPorFecha,
  type AptoNotaOpcion,
  type NotaAptoRow,
  type NotaConContexto,
  type PeriodoNotaOpcion,
} from "@/lib/notas";
import { createClient } from "@/lib/supabase/server";

import { NotasAdmin } from "./notas-admin";
import { NotasVecino } from "./notas-vecino";

export const metadata: Metadata = {
  title: "Mensajes y notas | LUMA",
};

export const dynamic = "force-dynamic";

type SearchParams = Promise<{
  guardado?: string | string[] | undefined;
  fallo?: string | string[] | undefined;
}>;

function paramValue(value: string | string[] | undefined): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function NotasFrame({ children }: { children: ReactNode }) {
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

export default async function NotasPage({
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

  const params = await searchParams;
  const notice = {
    guardado: paramValue(params.guardado),
    fallo: paramValue(params.fallo),
  };
  const roleLabel = ROLE_LABELS[perfil.rol] ?? perfil.rol;

  if (perfil.rol === "VECINO") {
    if (perfil.debe_cambiar_password || !perfil.seguridad_configurada) {
      redirect("/primer-ingreso");
    }

    const [notasResult, periodosResult] = await Promise.all([
      supabase
        .from("notas_apto")
        .select(
          "id, apto_id, periodo_id, autor_id, nota, visible_vecino, created_at",
        )
        .order("created_at", { ascending: false }),
      supabase
        .from("periodos")
        .select("id, anio, mes")
        .order("anio", { ascending: false })
        .order("mes", { ascending: false }),
    ]);

    if (notasResult.error || periodosResult.error) {
      console.error(
        "No se pudo cargar las notas del vecino:",
        notasResult.error ?? periodosResult.error,
      );
      return (
        <NotasFrame>
          <Alert severity="error">
            No se pudo cargar las notas. Intenta recargar la página.
          </Alert>
        </NotasFrame>
      );
    }

    const periodosPorId: Record<string, string> = Object.fromEntries(
      (periodosResult.data ?? []).map((periodo) => [
        periodo.id,
        formatPeriodo(periodo.anio, periodo.mes),
      ]),
    );
    const notas = ordenarNotasPorFecha(
      (notasResult.data ?? []) as NotaAptoRow[],
    );

    return (
      <NotasFrame>
        <NotasVecino
          roleLabel={roleLabel}
          notas={notas}
          periodosPorId={periodosPorId}
          notice={notice}
        />
      </NotasFrame>
    );
  }

  if (perfil.rol !== "ADMIN" && perfil.rol !== "CONTADOR") {
    redirect("/panel");
  }

  const [notasResult, aptosResult, periodosResult] = await Promise.all([
    supabase
      .from("notas_apto")
      .select(
        "id, apto_id, periodo_id, autor_id, nota, visible_vecino, created_at",
      )
      .order("created_at", { ascending: false }),
    supabase
      .from("aptos")
      .select("id, codigo")
      .order("codigo", { ascending: true }),
    supabase
      .from("periodos")
      .select("id, anio, mes, estado")
      .order("anio", { ascending: false })
      .order("mes", { ascending: false }),
  ]);

  if (notasResult.error || aptosResult.error || periodosResult.error) {
    console.error(
      "No se pudo cargar las notas:",
      notasResult.error ?? aptosResult.error ?? periodosResult.error,
    );
    return (
      <NotasFrame>
        <Alert severity="error">
          No se pudo cargar las notas. Intenta recargar la página.
        </Alert>
      </NotasFrame>
    );
  }

  const aptos: AptoNotaOpcion[] = aptosResult.data ?? [];
  const periodos: PeriodoNotaOpcion[] = periodosResult.data ?? [];
  const aptosPorId = Object.fromEntries(
    aptos.map((apto) => [apto.id, apto.codigo]),
  );
  const periodosPorId = Object.fromEntries(
    periodos.map((periodo) => [
      periodo.id,
      formatPeriodo(periodo.anio, periodo.mes),
    ]),
  );
  const notas: NotaConContexto[] = ordenarNotasPorFecha(
    (notasResult.data ?? []) as NotaAptoRow[],
  ).map((nota) => ({
    ...nota,
    aptoCodigo: aptosPorId[nota.apto_id] ?? null,
    periodoLabel: nota.periodo_id
      ? (periodosPorId[nota.periodo_id] ?? null)
      : null,
  }));

  return (
    <NotasFrame>
      <NotasAdmin
        roleLabel={roleLabel}
        notas={notas}
        aptos={aptos}
        periodos={periodos}
        canManage={perfil.rol === "ADMIN"}
        notice={notice}
      />
    </NotasFrame>
  );
}
