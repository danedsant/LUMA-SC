import { NextResponse } from "next/server";

import type { PagoCobranzaRow, RelacionCobranzaRow } from "@/lib/cobranza";
import { buildCobranzaPdf, buildCobranzaXlsx } from "@/lib/reportes-export";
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
    .select("id, anio, mes, estado, observacion")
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

  const [relacionResult, pagosResult] = await Promise.all([
    supabase
      .from("v_relacion_cobranza")
      .select(
        "anio, mes, apto_codigo, saldo_anterior_usd, cuota_usd, monto_ajustado_usd, pagos_usd, saldo_actual_usd, provisional",
      )
      .eq("anio", periodo.anio)
      .eq("mes", periodo.mes)
      .order("apto_codigo", { ascending: true }),
    supabase
      .from("pagos")
      .select(
        "id, apto_id, concepto, monto_bs, monto_usd, tasa_bcv, fecha_pago, metodo, referencia, clasificacion, estado",
      )
      .eq("periodo_id", periodo.id)
      .order("fecha_pago", { ascending: false })
      .order("created_at", { ascending: false }),
  ]);

  if (relacionResult.error || pagosResult.error) {
    console.error(
      "No se pudo generar el reporte de cobranza:",
      relacionResult.error ?? pagosResult.error,
    );
    return NextResponse.json(
      { error: "No se pudo generar el reporte." },
      { status: 500 },
    );
  }

  const input = {
    periodo,
    relacion: (relacionResult.data ?? []) as RelacionCobranzaRow[],
    pagos: (pagosResult.data ?? []) as PagoCobranzaRow[],
  };
  const data =
    formato === "pdf" ? buildCobranzaPdf(input) : await buildCobranzaXlsx(input);

  const nombre = `relacion-cobranza-${periodo.anio}-${String(periodo.mes).padStart(2, "0")}`;
  return archivoResponse(data, formato, nombre);
}
