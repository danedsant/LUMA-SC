import type { Metadata } from "next";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import { redirect } from "next/navigation";

import NextLink from "@/components/next-link";
import { isSupabaseConfigured } from "@/lib/env";
import {
  type AptoRow,
  type LocalRow,
  type PerfilRow,
  type PersonaRow,
  type VinculoRow,
} from "@/lib/padron";
import { createClient } from "@/lib/supabase/server";

import { PadronClient } from "./padron-client";

export const metadata: Metadata = {
  title: "Padrón | LUMA",
};

export const dynamic = "force-dynamic";

type SearchParams = Promise<{
  guardado?: string | string[];
  fallo?: string | string[];
}>;

const NOTICE_LABELS: Record<string, string> = {
  apto: "Apartamento guardado.",
  persona: "Persona guardada.",
  vinculo: "Vínculo actualizado.",
  local: "Local guardado.",
  cuenta: "Cuenta actualizada.",
};

const FALLO_LABELS: Record<string, string> = {
  permiso: "No tienes permisos para realizar esa acción.",
  "cuenta-propia": "No puedes desactivar tu propia cuenta de administrador.",
  apto: "No se pudo actualizar el apartamento.",
  vinculo: "No se pudo actualizar el vínculo.",
  local: "No se pudo actualizar el local.",
  cuenta: "No se pudo actualizar la cuenta.",
};

function paramValue(value: string | string[] | undefined): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

export default async function PadronPage({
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
    .select("rol, activo")
    .eq("auth_uid", user.id)
    .maybeSingle();

  if (!perfil || !perfil.activo) {
    redirect("/login");
  }

  if (perfil.rol !== "ADMIN") {
    redirect("/panel");
  }

  const [aptosResult, personasResult, vinculosResult, localesResult, perfilesResult] =
    await Promise.all([
      supabase
        .from("aptos")
        .select(
          "id, codigo, piso, tipo, balcon, alicuota, estado, activo, servicio_gas",
        )
        .order("codigo", { ascending: true }),
      supabase
        .from("personas")
        .select("cedula, nombre, telefono, email")
        .order("nombre", { ascending: true }),
      supabase
        .from("apto_personas")
        .select("id, apto_id, cedula, rol, es_titular, vigente_desde, vigente_hasta")
        .order("vigente_desde", { ascending: false }),
      supabase
        .from("locales")
        .select(
          "id, nombre, cuota_usd, encargado, telefono, contrato_inicio, contrato_fin, activo",
        )
        .order("nombre", { ascending: true }),
      supabase
        .from("perfiles")
        .select(
          "auth_uid, usuario, rol, apto_id, activo, debe_cambiar_password, seguridad_configurada",
        )
        .order("usuario", { ascending: true }),
    ]);

  if (
    aptosResult.error ||
    personasResult.error ||
    vinculosResult.error ||
    localesResult.error ||
    perfilesResult.error
  ) {
    console.error(
      "No se pudo cargar el padrón:",
      aptosResult.error ??
        personasResult.error ??
        vinculosResult.error ??
        localesResult.error ??
        perfilesResult.error,
    );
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
            <Alert severity="error">
              No se pudo cargar el padrón. Intenta recargar la página.
            </Alert>
          </Stack>
        </Container>
      </Box>
    );
  }

  const params = await searchParams;
  const notice = paramValue(params.guardado);
  const fallo = paramValue(params.fallo);

  const aptos: AptoRow[] = (aptosResult.data ?? []).map((row) => ({
    id: row.id,
    codigo: row.codigo,
    piso: row.piso,
    tipo: row.tipo,
    balcon: row.balcon,
    alicuota: Number(row.alicuota),
    estado: row.estado,
    activo: row.activo,
    servicio_gas: row.servicio_gas,
  }));

  const personas: PersonaRow[] = (personasResult.data ?? []).map((row) => ({
    cedula: row.cedula,
    nombre: row.nombre,
    telefono: row.telefono,
    email: row.email,
  }));

  const vinculos: VinculoRow[] = (vinculosResult.data ?? []).map((row) => ({
    id: row.id,
    apto_id: row.apto_id,
    cedula: row.cedula,
    rol: row.rol,
    es_titular: row.es_titular,
    vigente_desde: row.vigente_desde,
    vigente_hasta: row.vigente_hasta,
  }));

  const locales: LocalRow[] = (localesResult.data ?? []).map((row) => ({
    id: row.id,
    nombre: row.nombre,
    cuota_usd: Number(row.cuota_usd),
    encargado: row.encargado,
    telefono: row.telefono,
    contrato_inicio: row.contrato_inicio,
    contrato_fin: row.contrato_fin,
    activo: row.activo,
  }));

  const perfiles: PerfilRow[] = (perfilesResult.data ?? []).map((row) => ({
    auth_uid: row.auth_uid,
    usuario: row.usuario,
    rol: row.rol,
    apto_id: row.apto_id,
    activo: row.activo,
    debe_cambiar_password: row.debe_cambiar_password,
    seguridad_configurada: row.seguridad_configurada,
  }));

  const noticeLabel = notice ? NOTICE_LABELS[notice] ?? null : null;
  const falloLabel = fallo ? FALLO_LABELS[fallo] ?? FALLO_LABELS.cuenta : null;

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
          <PadronClient
            aptos={aptos}
            personas={personas}
            vinculos={vinculos}
            locales={locales}
            perfiles={perfiles}
            notice={noticeLabel}
            error={falloLabel}
          />
        </Stack>
      </Container>
    </Box>
  );
}
