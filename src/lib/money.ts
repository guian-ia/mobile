import Decimal from "decimal.js";

Decimal.set({
  precision: 20,
  rounding: Decimal.ROUND_HALF_UP,
});

export function dec(value: Decimal.Value | null | undefined): Decimal {
  if (value === null || value === undefined || value === "") {
    return new Decimal(0);
  }
  return new Decimal(value.toString());
}

export function roundMoney(value: Decimal.Value): Decimal {
  return dec(value).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
}

export function toMoneyNumber(value: Decimal.Value): number {
  return roundMoney(value).toNumber();
}

export function toMoneyString(value: Decimal.Value): string {
  return roundMoney(value).toFixed(2);
}

export function sumDec(values: Array<Decimal.Value>): Decimal {
  return values.reduce<Decimal>((acc, v) => acc.plus(dec(v)), new Decimal(0));
}

export function pctOf(part: Decimal.Value, whole: Decimal.Value): number {
  const w = dec(whole);
  if (w.lte(0)) return 0;
  return dec(part).div(w).mul(100).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toNumber();
}

const brlFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const numberBrFormatter = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatBRL(value: Decimal.Value | null | undefined): string {
  return brlFormatter.format(toMoneyNumber(value ?? 0));
}

export function formatNumberBR(value: Decimal.Value | null | undefined): string {
  return numberBrFormatter.format(toMoneyNumber(value ?? 0));
}

export function formatPctBR(value: number): string {
  return `${value.toFixed(1).replace(".", ",")}%`;
}

/**
 * Parses Brazilian or international currency strings like:
 * "1.234,56", "R$ 1.234,56", "1234.56", "500"
 */
export function parseMoneyInput(raw: string | number): Decimal {
  if (typeof raw === "number") {
    if (!Number.isFinite(raw)) throw new Error("Valor numérico inválido");
    return roundMoney(raw);
  }
  const cleaned = raw.trim().replace(/R\$/gi, "").replace(/\s+/g, "");
  if (!cleaned) {
    throw new Error("Valor obrigatório");
  }
  // If both "." and "," exist, assume pt-BR format "1.234,56"
  let normalized = cleaned;
  if (cleaned.includes(",") && cleaned.includes(".")) {
    if (cleaned.lastIndexOf(",") > cleaned.lastIndexOf(".")) {
      normalized = cleaned.replace(/\./g, "").replace(",", ".");
    } else {
      normalized = cleaned.replace(/,/g, "");
    }
  } else if (cleaned.includes(",")) {
    normalized = cleaned.replace(",", ".");
  }
  const d = new Decimal(normalized);
  if (!d.isFinite()) {
    throw new Error("Valor monetário inválido");
  }
  return roundMoney(d);
}
