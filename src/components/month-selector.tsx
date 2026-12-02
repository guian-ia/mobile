"use client";

import { ChevronLeft, ChevronRight, Calendar } from "lucide-react";
import { addMonths, currentYearMonth, formatYearMonthLong } from "@/lib/date";

export function MonthSelector({
  yearMonth,
  onChange,
}: {
  yearMonth: number;
  onChange: (ym: number) => void;
}) {
  const nowYM = currentYearMonth();

  return (
    <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
      <button
        type="button"
        onClick={() => onChange(addMonths(yearMonth, -1))}
        className="rounded-lg p-1.5 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
        title="Mês anterior"
        aria-label="Mês anterior"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>

      <div className="flex min-w-[155px] items-center justify-center gap-1.5 px-2 text-sm font-semibold text-slate-800">
        <Calendar className="h-4 w-4 text-teal-600" />
        <span>{formatYearMonthLong(yearMonth)}</span>
      </div>

      <button
        type="button"
        onClick={() => onChange(addMonths(yearMonth, 1))}
        className="rounded-lg p-1.5 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
        title="Próximo mês"
        aria-label="Próximo mês"
      >
        <ChevronRight className="h-4 w-4" />
      </button>

      {yearMonth !== nowYM && (
        <button
          type="button"
          onClick={() => onChange(nowYM)}
          className="ml-1 rounded-lg bg-teal-50 px-2.5 py-1 text-xs font-medium text-teal-700 transition hover:bg-teal-100"
        >
          Hoje
        </button>
      )}
    </div>
  );
}
