import type { Database } from "@/types/db";

export type NotaAptoRow = Database["public"]["Tables"]["notas_apto"]["Row"];

export type NotaAptoInsert =
  Database["public"]["Tables"]["notas_apto"]["Insert"];

export type NotaAptoUpdate =
  Database["public"]["Tables"]["notas_apto"]["Update"];

export type PeriodoObservacion = Pick<
  Database["public"]["Tables"]["periodos"]["Row"],
  "id" | "anio" | "mes" | "estado" | "observacion"
>;

export type AptoNotaOpcion = {
  id: string;
  codigo: string;
};

export type PeriodoNotaOpcion = {
  id: string;
  anio: number;
  mes: number;
  estado: string;
};

export type NotaFiltro = {
  aptoId?: string | null;
  periodoId?: string | null;
};

export type NotaConContexto = NotaAptoRow & {
  aptoCodigo: string | null;
  periodoLabel: string | null;
};

export const VISIBILIDAD_NOTA_LABELS = {
  visible: "Visible al vecino",
  interna: "Interna",
} as const;

export function etiquetaVisibilidadNota(visibleVecino: boolean): string {
  return visibleVecino
    ? VISIBILIDAD_NOTA_LABELS.visible
    : VISIBILIDAD_NOTA_LABELS.interna;
}

export function filtrarNotas<
  T extends Pick<NotaAptoRow, "apto_id" | "periodo_id">,
>(notas: T[], filtro: NotaFiltro): T[] {
  return notas.filter((nota) => {
    if (filtro.aptoId && nota.apto_id !== filtro.aptoId) return false;
    if (filtro.periodoId && nota.periodo_id !== filtro.periodoId) return false;
    return true;
  });
}

export function ordenarNotasPorFecha<
  T extends Pick<NotaAptoRow, "created_at">,
>(notas: T[]): T[] {
  return [...notas].sort((a, b) => b.created_at.localeCompare(a.created_at));
}
