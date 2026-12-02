import { formatDateBR, formatYearMonthSlash, parseDateParts, toIsoDateString } from "./date";
import { formatBRL, parseMoneyInput, toMoneyNumber } from "./money";
import type { AnnualReportData, ProjectedEntry } from "./types";
import { CATEGORY_TYPE_LABELS } from "./types";

export interface ImportedRowPreview {
  date: string;
  description: string;
  amount: number;
  suggestedDirection: "INCOME" | "EXPENSE";
}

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

    const isoDate = `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6, 8)}`;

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
      if (ch === '"') inQuotes = !inQuotes;
      else if (ch === delimiter && !inQuotes) {
        cols.push(current.trim());
        current = "";
      } else current += ch;
    }
    cols.push(current.trim());
    return cols;
  };

  const headers = splitLine(firstLine).map((h) => h.toLowerCase());
  const dateIdx = headers.findIndex((h) => h.includes("data") || h.includes("date"));
  const descIdx = headers.findIndex(
    (h) =>
      h.includes("descri") ||
      h.includes("histor") ||
      h.includes("titulo") ||
      h.includes("memo") ||
      h.includes("lancamento")
  );
  const amountIdx = headers.findIndex((h) => h.includes("valor") || h.includes("amount"));
  const typeIdx = headers.findIndex((h) => h.includes("tipo") || h.includes("type"));

  const rDate = dateIdx >= 0 ? dateIdx : 0;
  const rDesc = descIdx >= 0 ? descIdx : 1;
  const rAmt = amountIdx >= 0 ? amountIdx : 2;

  const rows: ImportedRowPreview[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = splitLine(lines[i]);
    const rawDate = cols[rDate];
    const rawDesc = cols[rDesc] || "Lançamento importado";
    const rawAmount = cols[rAmt];
    const rawType = typeIdx >= 0 ? (cols[typeIdx] || "").toLowerCase() : "";

    if (!rawDate || !rawAmount) continue;
    try {
      const parts = parseDateParts(rawDate);
      if (parts.year < 1970 || parts.month < 1 || parts.month > 12) continue;
      const isoDate = toIsoDateString(
        `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`
      );
      const parsed = parseMoneyInput(rawAmount);
      const absAmount = toMoneyNumber(parsed.abs());
      if (absAmount <= 0) continue;

      let suggestedDirection: "INCOME" | "EXPENSE" = parsed.isNegative() ? "EXPENSE" : "EXPENSE";
      if (rawType.includes("rec") || rawType.includes("cred") || rawType.includes("entrada")) {
        suggestedDirection = "INCOME";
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
      e.originType === "MANUAL" ? "Avulso" : e.originType === "RECURRING" ? "Fixo" : "Parcelado",
      e.amount.toFixed(2).replace(".", ","),
      escape(e.notes ?? ""),
    ].join(";")
  );

  return "\uFEFF" + [header, ...lines].join("\r\n");
}

export function buildAnnualCSV(report: AnnualReportData): string {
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
