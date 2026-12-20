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
  IncidenciaConFoto,
  IncidenciaEventoRow,
  IncidenciaRow,
} from "@/lib/incidencias";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

import { AveriasAdmin } from "./averias-admin";
import { AveriasVecino } from "./averias-vecino";

export const metadata: Metadata = {
  title: "Averías | LUMA",
};

export const dynamic = "force-dynamic";

type SearchParams = Promise<{
  guardado?: string | string[] | undefined;
  fallo?: string | string[] | undefined;
}>;

function paramValue(value: string | string[] | undefined): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function AveriasFrame({ children }: { children: ReactNode }) {
  return (
    <Box sx={{ minHeight: "100dvh", bgcolor: "background.default" }}>
      <Container maxWidth="lg" sx={{ py: { xs: 3, md: 6 } }}>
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

async function conFotos(
  supabase: Awaited<ReturnType<typeof createClient>>,
  rows: IncidenciaRow[],
): Promise<IncidenciaConFoto[]> {
  const paths = Array.from(
    new Set(
      rows
        .map((row) => row.foto_path)
        .filter((path): path is string => Boolean(path)),
    ),
  );
  const urlPorPath = new Map<string, string>();
  if (paths.length > 0) {
    const { data: firmados } = await supabase.storage
      .from("fotos-averias")
      .createSignedUrls(paths, 60 * 60);
    for (const item of firmados ?? []) {
      if (item.path && item.signedUrl && !item.error) {
        urlPorPath.set(item.path, item.signedUrl);
      }
    }
  }
  return rows.map((row) => ({
    ...row,
    fotoUrl: row.foto_path
      ? (urlPorPath.get(row.foto_path) ?? null)
      : null,
  }));
}

function agruparEventos(
  eventos: IncidenciaEventoRow[],
): Record<string, IncidenciaEventoRow[]> {
  const mapa: Record<string, IncidenciaEventoRow[]> = {};
  const ordenados = [...eventos].sort((a, b) =>
    a.created_at.localeCompare(b.created_at),
  );
  for (const evento of ordenados) {
    (mapa[evento.incidencia_id] ??= []).push(evento);
  }
  return mapa;
}

export default async function AveriasPage({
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
  } else if (perfil.rol !== "ADMIN" && perfil.rol !== "CONTADOR") {
    redirect("/panel");
  }

  const params = await searchParams;
  const notice = {
    guardado: paramValue(params.guardado),
    fallo: paramValue(params.fallo),
  };
  const roleLabel = ROLE_LABELS[perfil.rol] ?? perfil.rol;

  const [incidenciasResult, eventosResult] = await Promise.all([
    supabase
      .from("incidencias")
      .select(
        "id, apto_id, reportante_id, es_anonimo, categoria, ubicacion, descripcion, foto_path, estado, asignado_a, created_at, updated_at",
      )
      .order("created_at", { ascending: false }),
    supabase
      .from("incidencia_eventos")
      .select("id, incidencia_id, estado, observacion, autor_id, created_at")
      .order("created_at", { ascending: true }),
  ]);

  if (incidenciasResult.error || eventosResult.error) {
    console.error(
      "No se pudo cargar las averías:",
      incidenciasResult.error ?? eventosResult.error,
    );
    return (
      <AveriasFrame>
        <Alert severity="error">
          No se pudo cargar las averías. Intenta recargar la página.
        </Alert>
      </AveriasFrame>
    );
  }

  const incidencias = await conFotos(
    supabase,
    (incidenciasResult.data ?? []) as IncidenciaRow[],
  );
  const eventosPorIncidencia = agruparEventos(
    (eventosResult.data ?? []) as IncidenciaEventoRow[],
  );

  if (perfil.rol === "VECINO") {
    return (
      <AveriasFrame>
        <AveriasVecino
          roleLabel={roleLabel}
          incidencias={incidencias}
          eventosPorIncidencia={eventosPorIncidencia}
          notice={notice}
        />
      </AveriasFrame>
    );
  }

  let aptosPorId: Record<string, string> = {};
  const { data: aptos } = await supabase.from("aptos").select("id, codigo");
  aptosPorId = Object.fromEntries(
    (aptos ?? []).map((apto) => [apto.id, apto.codigo]),
  );

  return (
    <AveriasFrame>
      <AveriasAdmin
        roleLabel={roleLabel}
        incidencias={incidencias}
        eventosPorIncidencia={eventosPorIncidencia}
        aptosPorId={aptosPorId}
        canManage={perfil.rol === "ADMIN"}
        notice={notice}
      />
    </AveriasFrame>
  );
}
