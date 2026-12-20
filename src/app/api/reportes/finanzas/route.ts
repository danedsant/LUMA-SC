import { NextResponse } from "next/server";

import type {
  EgresoRow,
  FinanzasReporteRow,
  OtroIngresoRow,
} from "@/lib/egresos";
import { buildFinanzasPdf, buildFinanzasXlsx } from "@/lib/reportes-export";
import {
  UUID_REGEX,
  archivoResponse,
  getReportesClient,
} from "@/lib/reportes-server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const guard = await getReportesClient();
  if (!guard.ok) {
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }
  const supabase = guard.supabase;

  const url = new URL(request.url);
  const periodoId = (url.searchParams.get("periodo") ?? "").trim();
  const formato = url.searchParams.get("formato") === "pdf" ? "pdf" : "xlsx";

  if (!UUID_REGEX.test(periodoId)) {
    return NextResponse.json({ error: "Periodo inválido." }, { status: 400 });
  }

  const { data: periodo, error: periodoError } = await supabase
    .from("periodos")
    .select("id, anio, mes, estado")
    .eq("id", periodoId)
    .maybeSingle();

  if (periodoError) {
    return NextResponse.json(
      { error: "No se pudo cargar el periodo." },
      { status: 500 },
    );
  }
  if (!periodo) {
    return NextResponse.json(
      { error: "El periodo no existe." },
      { status: 404 },
    );
  }

  const [finanzasResult, egresosResult, otrosResult] = await Promise.all([
    supabase
      .from("v_finanzas_reporte")
      .select("*")
      .eq("periodo_id", periodo.id)
      .maybeSingle(),
    supabase
      .from("egresos")
      .select(
        "id, periodo_id, cuenta_origen, imputado_a, tipo, fecha, descripcion, factura, monto_bs, tasa, monto_usd, proveedor",
      )
      .eq("periodo_id", periodo.id)
      .order("fecha", { ascending: false, nullsFirst: false }),
    supabase
      .from("otros_ingresos")
      .select(
        "id, periodo_id, cuenta, concepto, fecha, referencia, monto_bs, tasa, monto_usd",
      )
      .eq("periodo_id", periodo.id)
      .order("fecha", { ascending: false }),
  ]);

  if (finanzasResult.error || egresosResult.error || otrosResult.error) {
    console.error(
      "No se pudo generar el reporte de finanzas:",
      finanzasResult.error ?? egresosResult.error ?? otrosResult.error,
    );
    return NextResponse.json(
      { error: "No se pudo generar el reporte." },
      { status: 500 },
    );
  }

  const input = {
    periodo,
    finanzas: (finanzasResult.data ?? null) as FinanzasReporteRow | null,
    egresos: (egresosResult.data ?? []) as EgresoRow[],
    otrosIngresos: (otrosResult.data ?? []) as OtroIngresoRow[],
  };
  const data =
    formato === "pdf" ? buildFinanzasPdf(input) : await buildFinanzasXlsx(input);

  const nombre = `ingresos-egresos-${periodo.anio}-${String(periodo.mes).padStart(2, "0")}`;
  return archivoResponse(data, formato, nombre);
}
