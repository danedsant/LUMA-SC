import { NextResponse } from "next/server";

import type { PagoCobranzaRow, RelacionCobranzaRow } from "@/lib/cobranza";
import { buildAptoPdf, buildAptoXlsx } from "@/lib/reportes-export";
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
  const aptoId = (url.searchParams.get("apto") ?? "").trim();
  const formato = url.searchParams.get("formato") === "pdf" ? "pdf" : "xlsx";

  if (!UUID_REGEX.test(aptoId)) {
    return NextResponse.json({ error: "Apartamento inválido." }, { status: 400 });
  }

  const { data: apto, error: aptoError } = await supabase
    .from("aptos")
    .select("id, codigo")
    .eq("id", aptoId)
    .maybeSingle();

  if (aptoError) {
    return NextResponse.json(
      { error: "No se pudo cargar el apartamento." },
      { status: 500 },
    );
  }
  if (!apto) {
    return NextResponse.json(
      { error: "El apartamento no existe." },
      { status: 404 },
    );
  }

  const [relacionResult, pagosResult] = await Promise.all([
    supabase
      .from("v_relacion_cobranza")
      .select(
        "anio, mes, apto_codigo, saldo_anterior_usd, cuota_usd, monto_ajustado_usd, pagos_usd, saldo_actual_usd, provisional",
      )
      .eq("apto_codigo", apto.codigo)
      .order("anio", { ascending: true })
      .order("mes", { ascending: true }),
    supabase
      .from("pagos")
      .select(
        "id, apto_id, concepto, monto_bs, monto_usd, tasa_bcv, fecha_pago, metodo, referencia, clasificacion, estado",
      )
      .eq("apto_id", apto.id)
      .order("fecha_pago", { ascending: false })
      .order("created_at", { ascending: false }),
  ]);

  if (relacionResult.error || pagosResult.error) {
    console.error(
      "No se pudo generar el estado de cuenta del apartamento:",
      relacionResult.error ?? pagosResult.error,
    );
    return NextResponse.json(
      { error: "No se pudo generar el reporte." },
      { status: 500 },
    );
  }

  const input = {
    aptoCodigo: apto.codigo,
    relacion: (relacionResult.data ?? []) as RelacionCobranzaRow[],
    pagos: (pagosResult.data ?? []) as PagoCobranzaRow[],
  };
  const data =
    formato === "pdf" ? buildAptoPdf(input) : await buildAptoXlsx(input);

  const nombre = `estado-cuenta-apto-${apto.codigo}`;
  return archivoResponse(data, formato, nombre);
}
