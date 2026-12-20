"use client";

import { useEffect } from "react";
import Button from "@mui/material/Button";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";

import NextLink from "@/components/next-link";

function errorDigest(error: unknown): string {
  if (error instanceof Error) {
    const digest = (error as { digest?: unknown }).digest;
    if (typeof digest === "string") return digest;
  }
  return "";
}

export default function PanelError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  const digest = errorDigest(error);

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <Container maxWidth="sm" sx={{ py: { xs: 8, md: 12 } }}>
      <Stack spacing={2.5} sx={{ alignItems: "flex-start" }}>
        <Typography variant="overline" color="text.secondary">
          Error en el panel
        </Typography>
        <Typography variant="h4" component="h1">
          No se pudo cargar esta sección
        </Typography>
        <Typography color="text.secondary">
          Ocurrió un error inesperado. Intenta de nuevo; si el problema
          continúa, avisa a la junta.
        </Typography>
        {digest ? (
          <Typography variant="caption" color="text.secondary">
            Código de referencia: {digest}
          </Typography>
        ) : null}
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
          <Button variant="contained" onClick={() => retry()}>
            Reintentar
          </Button>
          <Button component={NextLink} href="/panel" variant="outlined">
            Volver al panel
          </Button>
        </Stack>
      </Stack>
    </Container>
  );
}
