import type { Database } from "@/types/db";

export type AnuncioRow = Database["public"]["Tables"]["anuncios"]["Row"];
export type EstadoAnuncio = Database["public"]["Enums"]["estado_anuncio"];

export type AnuncioConAdjunto = AnuncioRow & { adjuntoUrl: string | null };

export const ESTADO_ANUNCIO_LABELS: Record<EstadoAnuncio, string> = {
  borrador: "Borrador",
  publicado: "Publicado",
  archivado: "Archivado",
};

export const ESTADO_ANUNCIO_OPTIONS: Array<{
  value: EstadoAnuncio;
  label: string;
}> = [
  { value: "borrador", label: "Borrador" },
  { value: "publicado", label: "Publicado" },
  { value: "archivado", label: "Archivado" },
];
