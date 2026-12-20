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
import type { AnuncioConAdjunto, AnuncioRow } from "@/lib/cartelera";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

import { CarteleraAdmin } from "./cartelera-admin";
import { CarteleraVecino } from "./cartelera-vecino";

export const metadata: Metadata = {
  title: "Cartelera | LUMA",
};

export const dynamic = "force-dynamic";

type SearchParams = Promise<{
  guardado?: string | string[] | undefined;
  fallo?: string | string[] | undefined;
}>;

function paramValue(value: string | string[] | undefined): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function CarteleraFrame({ children }: { children: ReactNode }) {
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

async function conAdjuntos(
  supabase: Awaited<ReturnType<typeof createClient>>,
  rows: AnuncioRow[],
): Promise<AnuncioConAdjunto[]> {
  const paths = Array.from(
    new Set(
      rows
        .map((row) => row.adjunto_path)
        .filter((path): path is string => Boolean(path)),
    ),
  );
  const urlPorPath = new Map<string, string>();
  if (paths.length > 0) {
    const { data: firmados } = await supabase.storage
      .from("anuncios")
      .createSignedUrls(paths, 60 * 60);
    for (const item of firmados ?? []) {
      if (item.path && item.signedUrl && !item.error) {
        urlPorPath.set(item.path, item.signedUrl);
      }
    }
  }
  return rows.map((row) => ({
    ...row,
    adjuntoUrl: row.adjunto_path
      ? (urlPorPath.get(row.adjunto_path) ?? null)
      : null,
  }));
}

export default async function CarteleraPage({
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

    const { data, error } = await supabase
      .from("anuncios")
      .select("*")
      .eq("estado", "publicado")
      .order("fecha_publicacion", { ascending: false, nullsFirst: false });

    if (error) {
      console.error("No se pudo cargar la cartelera del vecino:", error);
      return (
        <CarteleraFrame>
          <Alert severity="error">
            No se pudo cargar la cartelera. Intenta recargar la página.
          </Alert>
        </CarteleraFrame>
      );
    }

    const anuncios = await conAdjuntos(supabase, (data ?? []) as AnuncioRow[]);

    return (
      <CarteleraFrame>
        <CarteleraVecino
          roleLabel={ROLE_LABELS[perfil.rol] ?? perfil.rol}
          anuncios={anuncios}
        />
      </CarteleraFrame>
    );
  }

  if (perfil.rol !== "ADMIN" && perfil.rol !== "CONTADOR") {
    redirect("/panel");
  }

  const params = await searchParams;
  const notice = {
    guardado: paramValue(params.guardado),
    fallo: paramValue(params.fallo),
  };

  const { data, error } = await supabase
    .from("anuncios")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("No se pudo cargar la cartelera:", error);
    return (
      <CarteleraFrame>
        <Alert severity="error">
          No se pudo cargar la cartelera. Intenta recargar la página.
        </Alert>
      </CarteleraFrame>
    );
  }

  const anuncios = await conAdjuntos(supabase, (data ?? []) as AnuncioRow[]);

  return (
    <CarteleraFrame>
      <CarteleraAdmin
        roleLabel={ROLE_LABELS[perfil.rol] ?? perfil.rol}
        anuncios={anuncios}
        canManage={perfil.rol === "ADMIN"}
        notice={notice}
      />
    </CarteleraFrame>
  );
}
