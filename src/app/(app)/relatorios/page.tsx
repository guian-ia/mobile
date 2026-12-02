"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Download } from "lucide-react";
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, LoadingBlock, TypeBadge, cn } from "@/components/ui";
import { formatBRL, formatPctBR } from "@/lib/money";
import type { AnnualReportData } from "@/lib/types";

export default function RelatoriosAnuaisPage() {
  const [year, setYear] = useState<number>(() => new Date().getFullYear());
  const [data, setData] = useState<AnnualReportData | null>(null);
  const [loading, setLoading] = useState(true);

  const loadReport = useCallback(async (y: number) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/reports/annual?year=${y}`, { cache: "no-store" });
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReport(year);
  }, [year, loadReport]);

  if (loading && !data) return <LoadingBlock text="Gerando matriz anual..." />;
  if (!data) return null;

  const chartData = data.months.map((m) => ({
    mes: m.label,
    Receitas: m.income,
    Despesas: m.expense,
    Reserva: m.emergencyFundBalance,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Relatório Anual — {year}
          </h1>
          <p className="text-xs text-slate-500">
            Evolução de 12 meses (Jan–Dez) + Total Anual de receitas, despesas, categorias e reserva
            acumulada
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setYear((y) => y - 1)}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
              aria-label="Ano anterior"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[64px] text-center text-sm font-bold text-slate-900">
              {year}
            </span>
            <button
              type="button"
              onClick={() => setYear((y) => y + 1)}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
              aria-label="Próximo ano"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <a
            href={`/api/export?type=annual&format=csv&year=${year}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </a>
          <a
            href={`/api/export?type=annual&format=xlsx&year=${year}`}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800"
          >
            <Download className="h-3.5 w-3.5" />
            XLSX Completo
          </a>
        </div>
      </div>

      {/* Annual Totals */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Card className="p-4">
          <p className="text-xs text-slate-500">Receitas no Ano</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-emerald-700">
            {formatBRL(data.totals.income)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500">Despesas no Ano</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-rose-700">
            {formatBRL(data.totals.expense)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500">Saldo Antes da Reserva</p>
          <p
            className={cn(
              "mt-1 text-xl font-bold tabular-nums",
              data.totals.balanceBeforeReserve >= 0 ? "text-slate-900" : "text-rose-700"
            )}
          >
            {formatBRL(data.totals.balanceBeforeReserve)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-slate-500">% Poupado Anual</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-teal-700">
            {formatPctBR(data.totals.savingsRatePct)}
          </p>
        </Card>
        <Card className="col-span-2 p-4 lg:col-span-1">
          <p className="text-xs text-slate-500">Reserva em Dez/{year}</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-sky-700">
            {formatBRL(data.totals.endingEmergencyFundBalance)}
          </p>
        </Card>
      </div>

      {/* Chart: Monthly Evolution + Accumulated Reserve */}
      <Card className="p-5">
        <h2 className="text-base font-semibold text-slate-900">
          Evolução Mensal: Receitas × Despesas × Reserva Acumulada
        </h2>
        <div className="mt-4 h-76 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="mes" tick={{ fontSize: 12, fill: "#475569" }} />
              <YAxis tick={{ fontSize: 11, fill: "#64748b" }} tickFormatter={(v) => `R$${v}`} />
              <Tooltip
                formatter={(v: number) => formatBRL(v)}
                contentStyle={{
                  borderRadius: "12px",
                  border: "1px solid #e2e8f0",
                  fontSize: "12px",
                }}
              />
              <Legend wrapperStyle={{ fontSize: "12px" }} />
              <Area
                type="monotone"
                dataKey="Reserva"
                fill="#0284c720"
                stroke="#0284c7"
                strokeWidth={2}
              />
              <Bar dataKey="Receitas" fill="#16a34a" radius={[5, 5, 0, 0]} />
              <Bar dataKey="Despesas" fill="#e11d48" radius={[5, 5, 0, 0]} />
              <Line
                type="monotone"
                dataKey="Reserva"
                stroke="#0369a1"
                strokeWidth={2}
                dot={{ r: 3 }}
                legendType="none"
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Matrix 1: Monthly Financial Evolution */}
      <Card className="overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">
            Matriz Mensal Consolidada ({year})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-right text-xs">
            <thead className="bg-slate-50 font-semibold uppercase text-slate-500">
              <tr>
                <th className="sticky left-0 bg-slate-50 px-4 py-3 text-left">Indicador</th>
                {data.months.map((m) => (
                  <th key={m.month} className="px-2.5 py-3">
                    {m.label}
                  </th>
                ))}
                <th className="bg-slate-100 px-3 py-3 font-bold text-slate-800">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              <tr>
                <td className="sticky left-0 bg-white px-4 py-2.5 text-left font-semibold text-emerald-700">
                  Receitas
                </td>
                {data.months.map((m) => (
                  <td key={m.month} className="px-2.5 py-2.5 text-slate-700">
                    {formatBRL(m.income)}
                  </td>
                ))}
                <td className="bg-slate-50 px-3 py-2.5 font-bold text-emerald-700">
                  {formatBRL(data.totals.income)}
                </td>
              </tr>
              <tr>
                <td className="sticky left-0 bg-white px-4 py-2.5 text-left font-semibold text-rose-700">
                  Despesas
                </td>
                {data.months.map((m) => (
                  <td key={m.month} className="px-2.5 py-2.5 text-slate-700">
                    {formatBRL(m.expense)}
                  </td>
                ))}
                <td className="bg-slate-50 px-3 py-2.5 font-bold text-rose-700">
                  {formatBRL(data.totals.expense)}
                </td>
              </tr>
              <tr>
                <td className="sticky left-0 bg-white px-4 py-2.5 text-left font-semibold text-slate-900">
                  Saldo antes da reserva
                </td>
                {data.months.map((m) => (
                  <td
                    key={m.month}
                    className={cn(
                      "px-2.5 py-2.5 font-medium",
                      m.balanceBeforeReserve >= 0 ? "text-slate-900" : "text-rose-700"
                    )}
                  >
                    {formatBRL(m.balanceBeforeReserve)}
                  </td>
                ))}
                <td className="bg-slate-50 px-3 py-2.5 font-bold text-slate-900">
                  {formatBRL(data.totals.balanceBeforeReserve)}
                </td>
              </tr>
              <tr>
                <td className="sticky left-0 bg-white px-4 py-2.5 text-left font-semibold text-teal-700">
                  % Poupado
                </td>
                {data.months.map((m) => (
                  <td key={m.month} className="px-2.5 py-2.5 text-teal-700">
                    {formatPctBR(m.savingsRatePct)}
                  </td>
                ))}
                <td className="bg-slate-50 px-3 py-2.5 font-bold text-teal-800">
                  {formatPctBR(data.totals.savingsRatePct)}
                </td>
              </tr>
              <tr>
                <td className="sticky left-0 bg-white px-4 py-2.5 text-left font-semibold text-sky-700">
                  Reserva Acumulada
                </td>
                {data.months.map((m) => (
                  <td key={m.month} className="px-2.5 py-2.5 text-sky-800">
                    {formatBRL(m.emergencyFundBalance)}
                  </td>
                ))}
                <td className="bg-slate-50 px-3 py-2.5 font-bold text-sky-800">
                  {formatBRL(data.totals.endingEmergencyFundBalance)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </Card>

      {/* Matrix 2: Category Breakdown */}
      <Card className="overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">
            Detalhamento Mensal por Categoria ({year})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1060px] text-right text-xs">
            <thead className="bg-slate-50 font-semibold uppercase text-slate-500">
              <tr>
                <th className="sticky left-0 bg-slate-50 px-4 py-3 text-left">Categoria</th>
                <th className="px-2 py-3 text-left">Tipo</th>
                {data.months.map((m) => (
                  <th key={m.month} className="px-2 py-3">
                    {m.label}
                  </th>
                ))}
                <th className="bg-slate-100 px-3 py-3 font-bold text-slate-800">Total</th>
                <th className="bg-slate-100 px-3 py-3 font-bold text-slate-700">Média</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {data.byCategory.map((cat) => (
                <tr key={cat.categoryId} className="hover:bg-slate-50/70">
                  <td className="sticky left-0 bg-white px-4 py-2.5 text-left font-medium text-slate-900">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: cat.color }}
                      />
                      <span>{cat.categoryName}</span>
                    </div>
                  </td>
                  <td className="px-2 py-2.5 text-left">
                    <TypeBadge type={cat.type} />
                  </td>
                  {cat.monthly.map((val, idx) => (
                    <td
                      key={idx}
                      className={cn(
                        "px-2 py-2.5",
                        val === 0 ? "text-slate-300" : "text-slate-700"
                      )}
                    >
                      {val === 0 ? "—" : formatBRL(val)}
                    </td>
                  ))}
                  <td className="bg-slate-50 px-3 py-2.5 font-bold text-slate-900">
                    {formatBRL(cat.total)}
                  </td>
                  <td className="bg-slate-50 px-3 py-2.5 text-slate-600">
                    {formatBRL(cat.average)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
