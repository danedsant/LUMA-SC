import type { Database } from "@/types/db";

export type IncidenciaRow =
  Database["public"]["Tables"]["incidencias"]["Row"];
export type IncidenciaEventoRow =
  Database["public"]["Tables"]["incidencia_eventos"]["Row"];
export type IncidenciaPublicaRow =
  Database["public"]["Views"]["v_incidencias_publicas"]["Row"];
export type EstadoIncidencia =
  Database["public"]["Enums"]["estado_incidencia"];

export type IncidenciaConFoto = IncidenciaRow & { fotoUrl: string | null };

export const ESTADO_INCIDENCIA_LABELS: Record<EstadoIncidencia, string> = {
  pendiente: "Pendiente",
  en_proceso: "En proceso",
  resuelto: "Resuelto",
  cerrado: "Cerrado",
};

export const CATEGORIA_INCIDENCIA_LABELS: Record<string, string> = {
  ascensor: "Ascensor",
  iluminacion: "Iluminación",
  filtracion: "Filtración",
  otro: "Otro",
};

export const CATEGORIA_INCIDENCIA_OPTIONS: Array<{
  value: string;
  label: string;
}> = [
  { value: "ascensor", label: "Ascensor" },
  { value: "iluminacion", label: "Iluminación" },
  { value: "filtracion", label: "Filtración" },
  { value: "otro", label: "Otro" },
];

export const SIGUIENTE_ESTADO: Record<
  EstadoIncidencia,
  EstadoIncidencia | null
> = {
  pendiente: "en_proceso",
  en_proceso: "resuelto",
  resuelto: "cerrado",
  cerrado: null,
};

export const ESTADO_INCIDENCIA_OPTIONS: Array<{
  value: EstadoIncidencia;
  label: string;
}> = [
  { value: "pendiente", label: "Pendiente" },
  { value: "en_proceso", label: "En proceso" },
  { value: "resuelto", label: "Resuelto" },
  { value: "cerrado", label: "Cerrado" },
];
