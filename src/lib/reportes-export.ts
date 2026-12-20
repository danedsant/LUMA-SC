import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import writeXlsxFile, { type Cell, type Row } from "write-excel-file/node";

import {
  CLASIFICACION_PAGO_LABELS,
  CONCEPTO_PAGO_LABELS,
  ESTADO_PAGO_LABELS,
  METODO_PAGO_LABELS,
  formatPeriodo,
  type PagoCobranzaRow,
  type RelacionCobranzaRow,
} from "@/lib/cobranza";
import {
  CUENTA_LABELS,
  IMPUTACION_EGRESO_LABELS,
  TIPO_EGRESO_LABELS,
  type EgresoRow,
  type FinanzasReporteRow,
  type OtroIngresoRow,
} from "@/lib/egresos";
import {
  cierresCobranza,
  num,
  resumenFinanzas,
  resumenRelacion,
  type PeriodoReporte,
} from "@/lib/reportes";

const BRAND: [number, number, number] = [30, 90, 60];
const NUM_FMT = "#,##0.00";
const TASA_FMT = "#,##0.0000";

function fmt2(value: number | string | null | undefined): string {
  return num(value).toLocaleString("es-VE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function fmt4(value: number | string | null | undefined): string {
  return num(value).toLocaleString("es-VE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  });
}

function fechaHora(): string {
  return new Intl.DateTimeFormat("es-VE", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/Caracas",
  }).format(new Date());
}

function ultimoY(doc: jsPDF, porDefecto: number): number {
  const tabla = (
    doc as unknown as { lastAutoTable?: { finalY?: number } }
  ).lastAutoTable;
  return (tabla?.finalY ?? porDefecto) + 16;
}

// Helpers de celdas para write-excel-file.

function headerRow(cells: string[]): Row {
  return cells.map((value) => ({ value, fontWeight: "bold" as const }));
}

function textCell(value: string, bold = false): Cell {
  return bold ? { value, fontWeight: "bold" } : value;
}

function numCell(value: number, format: string = NUM_FMT, bold = false): Cell {
  return {
    value,
    type: Number,
    format,
    ...(bold ? { fontWeight: "bold" as const } : {}),
  };
}

// ── Relación de cobranza (RF-48) ────────────────────────────────────────────

type CobranzaInput = {
  periodo: PeriodoReporte;
  relacion: RelacionCobranzaRow[];
  pagos: PagoCobranzaRow[];
};

export async function buildCobranzaXlsx({
  periodo,
  relacion,
  pagos,
}: CobranzaInput): Promise<Uint8Array> {
  const filas: Row[] = [
    headerRow([
      "Apto",
      "Saldo anterior USD",
      "Cuota USD",
      "Ajuste USD",
      "Pagos USD",
      "Saldo actual USD",
      "Provisional",
    ]),
  ];
  for (const row of relacion) {
    filas.push([
      row.apto_codigo ?? "",
      numCell(num(row.saldo_anterior_usd)),
      numCell(num(row.cuota_usd)),
      numCell(num(row.monto_ajustado_usd)),
      numCell(num(row.pagos_usd)),
      numCell(num(row.saldo_actual_usd)),
      row.provisional ? "Sí" : "",
    ]);
  }
  const total = resumenRelacion(relacion);
  filas.push([
    textCell("TOTAL", true),
    numCell(total.saldoAnterior, NUM_FMT, true),
    numCell(total.cuota, NUM_FMT, true),
    numCell(total.ajuste, NUM_FMT, true),
    numCell(total.pagos, NUM_FMT, true),
    numCell(total.saldoActual, NUM_FMT, true),
    total.provisionales > 0 ? textCell(`${total.provisionales} prov.`, true) : "",
  ]);

  const cierres = cierresCobranza(pagos);
  const filasCierres: Row[] = [
    headerRow(["Clasificación", "Monto Bs"]),
    ["Banco", numCell(cierres.banco)],
    ["Efectivo", numCell(cierres.efectivo)],
    ["Cruce de cuentas", numCell(cierres.cruce)],
    ["Extemporáneo", numCell(cierres.extemporaneo)],
    ["Cuenta por cobrar", numCell(cierres.cuentaPorCobrar)],
    ["Pendiente", numCell(cierres.pendiente)],
    [textCell("Total condominio", true), numCell(cierres.total, NUM_FMT, true)],
  ];

  const hojas: Array<{
    sheet: string;
    data: Row[];
    columns: Array<{ width: number }>;
  }> = [
    {
      sheet: "Relación de cobranza",
      data: filas,
      columns: [
        { width: 14 },
        { width: 18 },
        { width: 14 },
        { width: 14 },
        { width: 14 },
        { width: 18 },
        { width: 12 },
      ],
    },
    {
      sheet: "Cierres",
      data: filasCierres,
      columns: [{ width: 26 }, { width: 18 }],
    },
  ];

  const observacion = periodo.observacion?.trim();
  if (observacion) {
    hojas.push({
      sheet: "Observación general",
      data: [
        [textCell("Observación general del periodo", true)],
        [{ value: observacion, wrap: true }],
      ],
      columns: [{ width: 100 }],
    });
  }

  const buffer = await writeXlsxFile(hojas).toBuffer();
  return new Uint8Array(buffer);
}

export function buildCobranzaPdf({
  periodo,
  relacion,
  pagos,
}: CobranzaInput): Uint8Array {
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  doc.setFontSize(14);
  doc.text(`Relación de cobranza — ${formatPeriodo(periodo.anio, periodo.mes)}`, 40, 36);
  doc.setFontSize(9);
  doc.text(`Generado: ${fechaHora()}`, 40, 52);

  let cursorY = 64;
  const observacion = periodo.observacion?.trim();
  if (observacion) {
    doc.text("Observación general del periodo:", 40, cursorY);
    cursorY += 14;
    const lineas = doc.splitTextToSize(
      observacion,
      doc.internal.pageSize.getWidth() - 80,
    ) as string[];
    doc.text(lineas, 40, cursorY);
    cursorY += lineas.length * 12 + 8;
  }

  const total = resumenRelacion(relacion);
  const body: string[][] = relacion.map((row) => [
    row.apto_codigo ?? "",
    fmt2(row.saldo_anterior_usd),
    fmt2(row.cuota_usd),
    fmt2(row.monto_ajustado_usd),
    fmt2(row.pagos_usd),
    fmt2(row.saldo_actual_usd),
    row.provisional ? "Sí" : "",
  ]);
  const totalIndex = body.length;
  body.push([
    "TOTAL",
    fmt2(total.saldoAnterior),
    fmt2(total.cuota),
    fmt2(total.ajuste),
    fmt2(total.pagos),
    fmt2(total.saldoActual),
    total.provisionales > 0 ? `${total.provisionales} prov.` : "",
  ]);

  autoTable(doc, {
    startY: cursorY,
    head: [
      [
        "Apto",
        "Saldo anterior",
        "Cuota",
        "Ajuste",
        "Pagos",
        "Saldo actual",
        "Prov.",
      ],
    ],
    body,
    styles: { fontSize: 8, cellPadding: 3 },
    headStyles: { fillColor: BRAND, textColor: 255 },
    margin: { left: 40, right: 40 },
    didParseCell: (data) => {
      if (data.section === "body" && data.row.index === totalIndex) {
        data.cell.styles.fontStyle = "bold";
      }
    },
  });

  const cierres = cierresCobranza(pagos);
  autoTable(doc, {
    startY: ultimoY(doc, 64),
    head: [["Cierre (Bs)", "Monto"]],
    body: [
      ["Banco", fmt2(cierres.banco)],
      ["Efectivo", fmt2(cierres.efectivo)],
      ["Cruce de cuentas", fmt2(cierres.cruce)],
      ["Extemporáneo", fmt2(cierres.extemporaneo)],
      ["Cuenta por cobrar", fmt2(cierres.cuentaPorCobrar)],
      ["Pendiente", fmt2(cierres.pendiente)],
      ["Total condominio", fmt2(cierres.total)],
    ],
    styles: { fontSize: 8, cellPadding: 3 },
    headStyles: { fillColor: BRAND, textColor: 255 },
    margin: { left: 40, right: 40 },
  });

  return new Uint8Array(doc.output("arraybuffer"));
}

// ── Ingresos y egresos por periodo y cuenta (RF-50) ─────────────────────────

type FinanzasInput = {
  periodo: PeriodoReporte;
  finanzas: FinanzasReporteRow | null;
  egresos: EgresoRow[];
  otrosIngresos: OtroIngresoRow[];
};

export async function buildFinanzasXlsx({
  finanzas,
  egresos,
  otrosIngresos,
}: FinanzasInput): Promise<Uint8Array> {
  const resumen = resumenFinanzas(finanzas);
  const filasResumen: Row[] = [
    headerRow([
      "Concepto",
      "Ingresos Bs",
      "Ingresos USD",
      "Egresos Bs",
      "Egresos USD",
    ]),
  ];
  for (const fila of resumen.filas) {
    filasResumen.push([
      fila.concepto,
      numCell(fila.ingBs),
      numCell(fila.ingUsd),
      numCell(fila.egrBs),
      numCell(fila.egrUsd),
    ]);
  }
  filasResumen.push([
    textCell("Total", true),
    numCell(resumen.totalIngBs, NUM_FMT, true),
    numCell(resumen.totalIngUsd, NUM_FMT, true),
    numCell(resumen.totalEgrBs, NUM_FMT, true),
    numCell(resumen.totalEgrUsd, NUM_FMT, true),
  ]);
  filasResumen.push([
    "Egresos fijos",
    "",
    "",
    numCell(resumen.fijosBs),
    numCell(resumen.fijosUsd),
  ]);
  filasResumen.push([
    "Egresos variables",
    "",
    "",
    numCell(resumen.variablesBs),
    numCell(resumen.variablesUsd),
  ]);
  filasResumen.push([
    textCell("Resultado", true),
    numCell(resumen.resultadoBs, NUM_FMT, true),
    numCell(resumen.resultadoUsd, NUM_FMT, true),
    "",
    "",
  ]);

  const filasEgresos: Row[] = [
    headerRow([
      "Fecha",
      "Descripción",
      "Cuenta",
      "Imputación",
      "Tipo",
      "Monto Bs",
      "Monto USD",
      "Proveedor",
    ]),
  ];
  for (const row of egresos) {
    filasEgresos.push([
      row.fecha ?? "",
      row.descripcion,
      CUENTA_LABELS[row.cuenta_origen] ?? row.cuenta_origen,
      IMPUTACION_EGRESO_LABELS[row.imputado_a] ?? row.imputado_a,
      TIPO_EGRESO_LABELS[row.tipo] ?? row.tipo,
      numCell(num(row.monto_bs)),
      numCell(num(row.monto_usd)),
      row.proveedor ?? "",
    ]);
  }

  const filasOtros: Row[] = [
    headerRow([
      "Fecha",
      "Cuenta",
      "Concepto",
      "Referencia",
      "Monto Bs",
      "Monto USD",
    ]),
  ];
  for (const row of otrosIngresos) {
    filasOtros.push([
      row.fecha ?? "",
      CUENTA_LABELS[row.cuenta] ?? row.cuenta,
      row.concepto,
      row.referencia ?? "",
      numCell(num(row.monto_bs)),
      numCell(num(row.monto_usd)),
    ]);
  }

  const buffer = await writeXlsxFile([
    {
      sheet: "Resumen",
      data: filasResumen,
      columns: [
        { width: 22 },
        { width: 18 },
        { width: 16 },
        { width: 18 },
        { width: 16 },
      ],
    },
    {
      sheet: "Egresos",
      data: filasEgresos,
      columns: [
        { width: 12 },
        { width: 40 },
        { width: 16 },
        { width: 20 },
        { width: 14 },
        { width: 16 },
        { width: 14 },
        { width: 20 },
      ],
    },
    {
      sheet: "Otros ingresos",
      data: filasOtros,
      columns: [
        { width: 12 },
        { width: 16 },
        { width: 36 },
        { width: 22 },
        { width: 16 },
        { width: 14 },
      ],
    },
  ]).toBuffer();
  return new Uint8Array(buffer);
}

export function buildFinanzasPdf({
  periodo,
  finanzas,
  egresos,
}: FinanzasInput): Uint8Array {
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  doc.setFontSize(14);
  doc.text(
    `Ingresos y egresos — ${formatPeriodo(periodo.anio, periodo.mes)}`,
    40,
    36,
  );
  doc.setFontSize(9);
  doc.text(`Generado: ${fechaHora()}`, 40, 52);

  const resumen = resumenFinanzas(finanzas);
  const body: string[][] = resumen.filas.map((f) => [
    f.concepto,
    fmt2(f.ingBs),
    fmt2(f.ingUsd),
    fmt2(f.egrBs),
    fmt2(f.egrUsd),
  ]);
  const totalIndex = body.length;
  body.push([
    "Total",
    fmt2(resumen.totalIngBs),
    fmt2(resumen.totalIngUsd),
    fmt2(resumen.totalEgrBs),
    fmt2(resumen.totalEgrUsd),
  ]);
  body.push([
    "Resultado",
    fmt2(resumen.resultadoBs),
    fmt2(resumen.resultadoUsd),
    "",
    "",
  ]);

  autoTable(doc, {
    startY: 64,
    head: [["Concepto", "Ingresos Bs", "Ingresos USD", "Egresos Bs", "Egresos USD"]],
    body,
    styles: { fontSize: 8, cellPadding: 3 },
    headStyles: { fillColor: BRAND, textColor: 255 },
    margin: { left: 40, right: 40 },
    didParseCell: (data) => {
      if (data.section === "body" && data.row.index === totalIndex) {
        data.cell.styles.fontStyle = "bold";
      }
    },
  });

  const egresosBody = egresos.map((row) => [
    row.fecha ?? "—",
    row.descripcion,
    CUENTA_LABELS[row.cuenta_origen] ?? row.cuenta_origen,
    TIPO_EGRESO_LABELS[row.tipo] ?? row.tipo,
    fmt2(row.monto_bs),
    fmt2(row.monto_usd),
  ]);

  autoTable(doc, {
    startY: ultimoY(doc, 64),
    head: [["Fecha", "Descripción", "Cuenta", "Tipo", "Monto Bs", "Monto USD"]],
    body: egresosBody,
    styles: { fontSize: 7, cellPadding: 2.5, overflow: "linebreak" },
    headStyles: { fillColor: BRAND, textColor: 255 },
    margin: { left: 40, right: 40 },
  });

  return new Uint8Array(doc.output("arraybuffer"));
}

// ── Estado de cuenta por apartamento (RF-49) ────────────────────────────────

type AptoInput = {
  aptoCodigo: string;
  relacion: RelacionCobranzaRow[];
  pagos: PagoCobranzaRow[];
};

export async function buildAptoXlsx({
  relacion,
  pagos,
}: AptoInput): Promise<Uint8Array> {
  const ordenada = [...relacion].sort((a, b) => {
    if ((a.anio ?? 0) !== (b.anio ?? 0)) return (a.anio ?? 0) - (b.anio ?? 0);
    return (a.mes ?? 0) - (b.mes ?? 0);
  });

  const filasRelacion: Row[] = [
    headerRow([
      "Periodo",
      "Saldo anterior USD",
      "Cuota USD",
      "Ajuste USD",
      "Pagos USD",
      "Saldo actual USD",
      "Provisional",
    ]),
  ];
  for (const row of ordenada) {
    filasRelacion.push([
      formatPeriodo(row.anio ?? 0, row.mes ?? 0),
      numCell(num(row.saldo_anterior_usd)),
      numCell(num(row.cuota_usd)),
      numCell(num(row.monto_ajustado_usd)),
      numCell(num(row.pagos_usd)),
      numCell(num(row.saldo_actual_usd)),
      row.provisional ? "Sí" : "",
    ]);
  }

  const filasPagos: Row[] = [
    headerRow([
      "Fecha",
      "Concepto",
      "Método",
      "Clasificación",
      "Referencia",
      "Monto Bs",
      "Tasa",
      "Monto USD",
      "Estado",
    ]),
  ];
  for (const pago of pagos) {
    filasPagos.push([
      pago.fecha_pago ?? "",
      CONCEPTO_PAGO_LABELS[pago.concepto] ?? pago.concepto,
      METODO_PAGO_LABELS[pago.metodo] ?? pago.metodo,
      pago.clasificacion
        ? (CLASIFICACION_PAGO_LABELS[pago.clasificacion] ?? pago.clasificacion)
        : "",
      pago.referencia ?? "",
      numCell(num(pago.monto_bs)),
      numCell(num(pago.tasa_bcv), TASA_FMT),
      numCell(num(pago.monto_usd)),
      ESTADO_PAGO_LABELS[pago.estado] ?? pago.estado,
    ]);
  }

  const buffer = await writeXlsxFile([
    {
      sheet: "Estado de cuenta",
      data: filasRelacion,
      columns: [
        { width: 16 },
        { width: 18 },
        { width: 14 },
        { width: 14 },
        { width: 14 },
        { width: 18 },
        { width: 12 },
      ],
    },
    {
      sheet: "Movimientos",
      data: filasPagos,
      columns: [
        { width: 12 },
        { width: 14 },
        { width: 16 },
        { width: 16 },
        { width: 24 },
        { width: 16 },
        { width: 12 },
        { width: 14 },
        { width: 14 },
      ],
    },
  ]).toBuffer();
  return new Uint8Array(buffer);
}

export function buildAptoPdf({
  aptoCodigo,
  relacion,
  pagos,
}: AptoInput): Uint8Array {
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  doc.setFontSize(14);
  doc.text(`Estado de cuenta — Apto ${aptoCodigo}`, 40, 36);
  doc.setFontSize(9);
  doc.text(`Generado: ${fechaHora()}`, 40, 52);

  const ordenada = [...relacion].sort((a, b) => {
    if ((a.anio ?? 0) !== (b.anio ?? 0)) return (a.anio ?? 0) - (b.anio ?? 0);
    return (a.mes ?? 0) - (b.mes ?? 0);
  });

  autoTable(doc, {
    startY: 64,
    head: [
      [
        "Periodo",
        "Saldo anterior",
        "Cuota",
        "Ajuste",
        "Pagos",
        "Saldo actual",
        "Prov.",
      ],
    ],
    body: ordenada.map((row) => [
      formatPeriodo(row.anio ?? 0, row.mes ?? 0),
      fmt2(row.saldo_anterior_usd),
      fmt2(row.cuota_usd),
      fmt2(row.monto_ajustado_usd),
      fmt2(row.pagos_usd),
      fmt2(row.saldo_actual_usd),
      row.provisional ? "Sí" : "",
    ]),
    styles: { fontSize: 8, cellPadding: 3 },
    headStyles: { fillColor: BRAND, textColor: 255 },
    margin: { left: 40, right: 40 },
  });

  autoTable(doc, {
    startY: ultimoY(doc, 64),
    head: [
      [
        "Fecha",
        "Concepto",
        "Método",
        "Clasificación",
        "Referencia",
        "Monto Bs",
        "Tasa",
        "Monto USD",
      ],
    ],
    body: pagos.map((pago) => [
      pago.fecha_pago ?? "—",
      CONCEPTO_PAGO_LABELS[pago.concepto] ?? pago.concepto,
      METODO_PAGO_LABELS[pago.metodo] ?? pago.metodo,
      pago.clasificacion
        ? (CLASIFICACION_PAGO_LABELS[pago.clasificacion] ?? pago.clasificacion)
        : "—",
      pago.referencia ?? "—",
      fmt2(pago.monto_bs),
      fmt4(pago.tasa_bcv),
      fmt2(pago.monto_usd),
    ]),
    styles: { fontSize: 7, cellPadding: 2.5, overflow: "linebreak" },
    headStyles: { fillColor: BRAND, textColor: 255 },
    margin: { left: 40, right: 40 },
  });

  return new Uint8Array(doc.output("arraybuffer"));
}
