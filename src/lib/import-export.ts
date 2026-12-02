import ExcelJS from "exceljs";
import { formatDateBR, formatYearMonthSlash, parseDateParts, toIsoDateString } from "./date";
import { formatBRL, parseMoneyInput, toMoneyNumber } from "./money";
import type { AnnualReportData, ProjectedEntry } from "./types";
import { CATEGORY_TYPE_LABELS } from "./types";

export interface ImportedRowPreview {
  date: string; // YYYY-MM-DD
  description: string;
  amount: number; // positive
  suggestedDirection: "INCOME" | "EXPENSE";
  rawLine?: string;
}

/**
 * RNF05 — Parser de arquivos OFX (extratos bancários e faturas brasileiras).
 */
export function parseOFX(content: string): ImportedRowPreview[] {
  const rows: ImportedRowPreview[] = [];
  const blockRegex = /<STMTTRN>([\s\S]*?)<\/STMTTRN>/gi;
  let match: RegExpExecArray | null;

  const extractTag = (block: string, tag: string): string => {
    const r = new RegExp(`<${tag}>([^<\\r\\n]+)`, "i");
    const m = r.exec(block);
    return m ? m[1].trim() : "";
  };

  while ((match = blockRegex.exec(content)) !== null) {
    const block = match[1];
    const dtPosted = extractTag(block, "DTPOSTED");
    const trnAmt = extractTag(block, "TRNAMT");
    const memo = extractTag(block, "MEMO") || extractTag(block, "NAME") || "Lançamento OFX";
    const trnType = extractTag(block, "TRNTYPE").toUpperCase();

    if (!dtPosted || !trnAmt) continue;
    const digits = dtPosted.replace(/[^0-9]/g, "");
    if (digits.length < 8) continue;

    const year = digits.slice(0, 4);
    const month = digits.slice(4, 6);
    const day = digits.slice(6, 8);
    const isoDate = `${year}-${month}-${day}`;

    try {
      const parsed = parseMoneyInput(trnAmt);
      const isNegative = parsed.isNegative();
      const absAmount = toMoneyNumber(parsed.abs());
      if (absAmount <= 0) continue;

      const suggestedDirection: "INCOME" | "EXPENSE" =
        trnType === "CREDIT" || (!isNegative && trnType !== "DEBIT") ? "INCOME" : "EXPENSE";

      rows.push({
        date: isoDate,
        description: memo.slice(0, 120),
        amount: absAmount,
        suggestedDirection,
      });
    } catch {
      continue;
    }
  }

  return rows;
}

/**
 * RNF05 — Parser flexível de CSV (aceita delimitador `;` ou `,`, datas DD/MM/AAAA ou AAAA-MM-DD).
 */
export function parseCSVTransactions(content: string): ImportedRowPreview[] {
  const cleanContent = content.replace(/^\uFEFF/, "").trim();
  if (!cleanContent) return [];

  const lines = cleanContent.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];

  const firstLine = lines[0];
  const delimiter =
    (firstLine.match(/;/g)?.length ?? 0) >= (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";

  const splitLine = (line: string): string[] => {
    const cols: string[] = [];
    let current = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === delimiter && !inQuotes) {
        cols.push(current.trim());
        current = "";
      } else {
        current += ch;
      }
    }
    cols.push(current.trim());
    return cols;
  };

  const headers = splitLine(firstLine).map((h) =>
    h
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
  );

  const dateIdx = headers.findIndex((h) => h.includes("data") || h.includes("date"));
  const descIdx = headers.findIndex(
    (h) =>
      h.includes("descri") ||
      h.includes("histor") ||
      h.includes("titulo") ||
      h.includes("memo") ||
      h.includes("estabelecimento") ||
      h.includes("lancamento")
  );
  const amountIdx = headers.findIndex(
    (h) => h.includes("valor") || h.includes("amount") || h.includes("quantia")
  );
  const typeIdx = headers.findIndex((h) => h.includes("tipo") || h.includes("type"));

  const resolvedDateIdx = dateIdx >= 0 ? dateIdx : 0;
  const resolvedDescIdx = descIdx >= 0 ? descIdx : 1;
  const resolvedAmountIdx = amountIdx >= 0 ? amountIdx : 2;

  const rows: ImportedRowPreview[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = splitLine(lines[i]);
    const rawDate = cols[resolvedDateIdx];
    const rawDesc = cols[resolvedDescIdx] || "Lançamento importado";
    const rawAmount = cols[resolvedAmountIdx];
    const rawType = typeIdx >= 0 ? (cols[typeIdx] || "").toLowerCase() : "";

    if (!rawDate || !rawAmount) continue;

    try {
      const parts = parseDateParts(rawDate);
      if (
        !Number.isFinite(parts.year) ||
        parts.year < 1970 ||
        parts.month < 1 ||
        parts.month > 12 ||
        parts.day < 1 ||
        parts.day > 31
      ) {
        continue;
      }
      const isoDate = toIsoDateString(
        `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`
      );
      const parsed = parseMoneyInput(rawAmount);
      const absAmount = toMoneyNumber(parsed.abs());
      if (absAmount <= 0) continue;

      let suggestedDirection: "INCOME" | "EXPENSE" = parsed.isNegative() ? "EXPENSE" : "INCOME";
      if (rawType.includes("desp") || rawType.includes("deb") || rawType.includes("saida")) {
        suggestedDirection = "EXPENSE";
      } else if (rawType.includes("rec") || rawType.includes("cred") || rawType.includes("entrada")) {
        suggestedDirection = "INCOME";
      } else if (!parsed.isNegative()) {
        // Por padrão em faturas de cartão CSV positivas, assume despesa se não especificado
        suggestedDirection = "EXPENSE";
      }

      rows.push({
        date: isoDate,
        description: rawDesc.slice(0, 120),
        amount: absAmount,
        suggestedDirection,
      });
    } catch {
      continue;
    }
  }

  return rows;
}

/**
 * RNF05 — Exporta lançamentos para CSV (compatível com Excel pt-BR, UTF-8 BOM + `;`).
 */
export function buildTransactionsCSV(entries: ProjectedEntry[]): string {
  const header = [
    "Data",
    "Competência",
    "Descrição",
    "Tipo",
    "Categoria",
    "Forma de Pagamento",
    "Origem",
    "Valor (R$)",
    "Observações",
  ].join(";");

  const escape = (v: string) => `"${v.replace(/"/g, '""')}"`;

  const lines = entries.map((e) =>
    [
      formatDateBR(e.transactionDate),
      formatYearMonthSlash(e.competenceYearMonth),
      escape(e.description),
      CATEGORY_TYPE_LABELS[e.categoryType],
      escape(e.categoryName),
      escape(e.paymentMethodName),
      e.originType === "MANUAL"
        ? "Avulso"
        : e.originType === "RECURRING"
          ? "Fixo"
          : "Parcelado",
      e.amount.toFixed(2).replace(".", ","),
      escape(e.notes ?? ""),
    ].join(";")
  );

  return "\uFEFF" + [header, ...lines].join("\r\n");
}

/**
 * RNF05 — Exporta lançamentos para XLSX formatado com ExcelJS.
 */
export async function buildTransactionsXLSX(entries: ProjectedEntry[]): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Controle Financeiro Pro";
  wb.created = new Date();

  const sheet = wb.addWorksheet("Lançamentos");
  sheet.columns = [
    { header: "Data", key: "date", width: 14 },
    { header: "Competência", key: "competence", width: 14 },
    { header: "Descrição", key: "description", width: 34 },
    { header: "Tipo", key: "type", width: 14 },
    { header: "Categoria", key: "category", width: 22 },
    { header: "Forma de Pagamento", key: "payment", width: 22 },
    { header: "Origem", key: "origin", width: 14 },
    { header: "Valor (R$)", key: "amount", width: 16 },
    { header: "Observações", key: "notes", width: 30 },
  ];

  sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  sheet.getRow(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF0F766E" },
  };

  for (const e of entries) {
    sheet.addRow({
      date: formatDateBR(e.transactionDate),
      competence: formatYearMonthSlash(e.competenceYearMonth),
      description: e.description,
      type: CATEGORY_TYPE_LABELS[e.categoryType],
      category: e.categoryName,
      payment: e.paymentMethodName,
      origin:
        e.originType === "MANUAL"
          ? "Avulso"
          : e.originType === "RECURRING"
            ? "Fixo"
            : "Parcelado",
      amount: e.amount,
      notes: e.notes ?? "",
    });
  }

  sheet.getColumn("amount").numFmt = '"R$" #,##0.00';

  const arrayBuffer = await wb.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

/**
 * RNF05 — Exporta Relatório Anual (RF09) completo para XLSX.
 */
export async function buildAnnualReportXLSX(report: AnnualReportData): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "Controle Financeiro Pro";

  const resumo = wb.addWorksheet(`Resumo ${report.year}`);
  resumo.columns = [
    { header: "Indicador", key: "label", width: 26 },
    ...report.months.map((m) => ({ header: m.label, key: `m${m.month}`, width: 14 })),
    { header: "Total Anual", key: "total", width: 16 },
  ];
  resumo.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  resumo.getRow(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF0F766E" },
  };

  const addSummaryRow = (
    label: string,
    getter: (m: AnnualReportData["months"][number]) => number,
    totalVal: number,
    isPct = false
  ) => {
    const rowData: Record<string, string | number> = { label };
    for (const m of report.months) {
      rowData[`m${m.month}`] = isPct ? `${getter(m).toFixed(1)}%` : getter(m);
    }
    rowData.total = isPct ? `${totalVal.toFixed(1)}%` : totalVal;
    const row = resumo.addRow(rowData);
    if (!isPct) {
      for (let i = 2; i <= 14; i++) {
        row.getCell(i).numFmt = '"R$" #,##0.00';
      }
    }
  };

  addSummaryRow("Receitas", (m) => m.income, report.totals.income);
  addSummaryRow("Despesas", (m) => m.expense, report.totals.expense);
  addSummaryRow("Saldo antes da reserva", (m) => m.balanceBeforeReserve, report.totals.balanceBeforeReserve);
  addSummaryRow("Aportes na reserva", (m) => m.saved, report.totals.saved);
  addSummaryRow("Retiradas da reserva", (m) => m.withdrawn, report.totals.withdrawn);
  addSummaryRow("Saldo após a reserva", (m) => m.balanceAfterReserve, report.totals.balanceAfterReserve);
  addSummaryRow("% Poupado", (m) => m.savingsRatePct, report.totals.savingsRatePct, true);
  addSummaryRow(
    "Saldo acumulado da reserva",
    (m) => m.emergencyFundBalance,
    report.totals.endingEmergencyFundBalance
  );

  const cats = wb.addWorksheet(`Categorias ${report.year}`);
  cats.columns = [
    { header: "Categoria", key: "name", width: 24 },
    { header: "Tipo", key: "type", width: 12 },
    ...report.months.map((m) => ({ header: m.label, key: `m${m.month}`, width: 13 })),
    { header: "Total", key: "total", width: 15 },
    { header: "Média", key: "avg", width: 14 },
  ];
  cats.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  cats.getRow(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF1E293B" },
  };

  for (const c of report.byCategory) {
    const rowData: Record<string, string | number> = {
      name: c.categoryName,
      type: CATEGORY_TYPE_LABELS[c.type],
      total: c.total,
      avg: c.average,
    };
    c.monthly.forEach((v, idx) => {
      rowData[`m${idx + 1}`] = v;
    });
    const row = cats.addRow(rowData);
    for (let i = 3; i <= 16; i++) {
      row.getCell(i).numFmt = '"R$" #,##0.00';
    }
  }

  const arrayBuffer = await wb.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

export function buildAnnualReportCSV(report: AnnualReportData): string {
  const header = ["Indicador", ...report.months.map((m) => m.label), "Total Anual"].join(";");
  const fmt = (n: number) => formatBRL(n).replace(/\u00A0/g, " ");
  const lines = [
    ["Receitas", ...report.months.map((m) => fmt(m.income)), fmt(report.totals.income)].join(";"),
    ["Despesas", ...report.months.map((m) => fmt(m.expense)), fmt(report.totals.expense)].join(";"),
    [
      "Saldo antes da reserva",
      ...report.months.map((m) => fmt(m.balanceBeforeReserve)),
      fmt(report.totals.balanceBeforeReserve),
    ].join(";"),
    [
      "% Poupado",
      ...report.months.map((m) => `${m.savingsRatePct.toFixed(1)}%`),
      `${report.totals.savingsRatePct.toFixed(1)}%`,
    ].join(";"),
    [
      "Reserva Acumulada",
      ...report.months.map((m) => fmt(m.emergencyFundBalance)),
      fmt(report.totals.endingEmergencyFundBalance),
    ].join(";"),
  ];
  return "\uFEFF" + [header, ...lines].join("\r\n");
}
