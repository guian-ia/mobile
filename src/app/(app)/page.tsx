"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CreditCard,
  Eye,
  EyeOff,
  Plus,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { MonthSelector } from "@/components/month-selector";
import { Card, LoadingBlock, StatusBadge, cn } from "@/components/ui";
import { currentYearMonth, formatDateBR, formatYearMonthSlash } from "@/lib/date";
import { formatBRL, formatPctBR } from "@/lib/money";
import type { MonthlyDashboardData } from "@/lib/types";
import { BUDGET_MODE_LABELS, EXPENSE_NATURE_LABELS } from "@/lib/types";

export default function DashboardPage() {
  const [yearMonth, setYearMonth] = useState<number>(() => currentYearMonth());
  const [data, setData] = useState<MonthlyDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [clearingDemo, setClearingDemo] = useState(false);
  const [hideValues, setHideValues] = useState(false);

  const money = (value: number) => (hideValues ? "R$ •••••" : formatBRL(value));

  const loadDashboard = useCallback(async (ym: number) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/dashboard?yearMonth=${ym}`, { cache: "no-store" });
      if (res.ok) {
        setData(await res.json());
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard(yearMonth);
  }, [yearMonth, loadDashboard]);

  async function handleClearDemo() {
    setClearingDemo(true);
    try {
      await fetch("/api/demo", { method: "DELETE" });
      await loadDashboard(yearMonth);
    } finally {
      setClearingDemo(false);
    }
  }

  if (loading && !data) {
    return <LoadingBlock text="Calculando conferência mensal..." />;
  }

  if (!data) {
    return (
      <Card className="p-6 text-center text-sm text-slate-600">
        Não foi possível carregar o painel mensal.
      </Card>
    );
  }

  const { summary, natureComparison, categories, alerts, creditCardInvoices } = data;
  const chartData = categories.map((c) => ({
    name: c.categoryName.length > 13 ? `${c.categoryName.slice(0, 12)}…` : c.categoryName,
    Meta: c.targetAmount,
    Realizado: c.realizedAmount,
    "Média 3m": c.avgLast3Months,
  }));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Visão Geral Mensal
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Modo:{" "}
            <span className="font-semibold text-slate-700">
              {BUDGET_MODE_LABELS[data.budgetMode]}
            </span>
            {" • "}
            Base de renda:{" "}
            <span className="font-semibold text-slate-700">
              {money(data.effectiveIncome)} (
              {data.incomeSource === "RECURRING" ? "Receitas fixas" : "Estimativa inicial"})
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setHideValues((v) => !v)}
            title={hideValues ? "Mostrar valores" : "Ocultar valores"}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 shadow-2xs transition hover:bg-slate-50"
          >
            {hideValues ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            <span className="hidden sm:inline">{hideValues ? "Mostrar" : "Ocultar"}</span>
          </button>
          <MonthSelector yearMonth={yearMonth} onChange={setYearMonth} />
          <Link
            href="/lancamentos?novo=1"
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-700 to-teal-700 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-teal-900/15 transition hover:from-emerald-800 hover:to-teal-800"
          >
            <Plus className="h-4 w-4" />
            Lançar
          </Link>
        </div>
      </div>

      {/* Fintech Hero Balance Card */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#042F2E] via-[#064E3B] to-[#0F766E] p-6 text-white shadow-lg shadow-teal-950/15 sm:p-7">
        <div className="pointer-events-none absolute -top-20 -right-20 h-64 w-64 rounded-full bg-emerald-400/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-teal-300/10 blur-3xl" />

        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-200/80">
              Saldo Livre Após Reserva • {formatYearMonthSlash(yearMonth)}
            </p>
            <p
              className={cn(
                "mt-2 text-4xl font-extrabold tracking-tight tabular-nums sm:text-5xl",
                summary.balanceAfterReserve < 0 && "text-rose-200"
              )}
            >
              {money(summary.balanceAfterReserve)}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 font-semibold text-emerald-100 backdrop-blur-xs">
                <TrendingUp className="h-3.5 w-3.5 text-emerald-300" />
                Receitas: {money(summary.totalIncome)}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 font-semibold text-rose-100 backdrop-blur-xs">
                <TrendingDown className="h-3.5 w-3.5 text-rose-300" />
                Despesas: {money(summary.totalExpense)}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 font-semibold text-teal-100 backdrop-blur-xs">
                <ShieldCheck className="h-3.5 w-3.5 text-teal-200" />
                Poupado: {formatPctBR(summary.savingsRatePct)}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/lancamentos?novo=1"
              className="inline-flex items-center gap-1.5 rounded-2xl bg-white px-4 py-2.5 text-xs font-bold text-emerald-950 shadow-sm transition hover:bg-emerald-50"
            >
              <Plus className="h-4 w-4" />
              Novo Lançamento
            </Link>
            <Link
              href="/reserva"
              className="inline-flex items-center gap-1.5 rounded-2xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white backdrop-blur-xs transition hover:bg-white/20"
            >
              <ShieldCheck className="h-4 w-4" />
              Reserva
            </Link>
            <Link
              href="/cartoes"
              className="inline-flex items-center gap-1.5 rounded-2xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white backdrop-blur-xs transition hover:bg-white/20"
            >
              <CreditCard className="h-4 w-4" />
              Cartões
            </Link>
          </div>
        </div>
      </div>

      {/* RN03 Demo Data Banner */}
      {data.hasDemoDataActive && (
        <div className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div className="text-xs text-amber-950">
              <p className="font-semibold">Modo demonstração ativo</p>
              <p className="mt-0.5 text-amber-800">
                Os valores exibidos incluem registros de exemplo. Assim que você criar seu primeiro
                lançamento real ou limpar os exemplos, os dados de demonstração deixam automaticamente
                de entrar nos cálculos.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={clearingDemo}
            onClick={handleClearDemo}
            className="shrink-0 rounded-xl border border-amber-300 bg-white px-3.5 py-2 text-xs font-semibold text-amber-900 shadow-xs transition hover:bg-amber-100 disabled:opacity-50"
          >
            {clearingDemo ? "Limpando..." : "Limpar exemplos"}
          </button>
        </div>
      )}

      {/* RF07.3 + RN04 Alert Banner */}
      {alerts.length > 0 && (
        <div className="rounded-2xl border border-rose-200/80 bg-gradient-to-r from-rose-50 via-amber-50/80 to-white p-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-slate-900">
                Alerta de Orçamento ({alerts.length}{" "}
                {alerts.length === 1 ? "categoria requer atenção" : "categorias requerem atenção"})
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {alerts.map((a) => (
                  <span
                    key={a.categoryId}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium",
                      a.status === "ESTOUROU"
                        ? "bg-rose-100 text-rose-800"
                        : "bg-amber-100 text-amber-900"
                    )}
                  >
                    <span className="font-semibold">{a.categoryName}:</span>
                    <span className="tabular-nums">{formatPctBR(a.consumedPct)}</span>
                    <span>
                      ({money(a.realizedAmount)} / {money(a.targetAmount)})
                    </span>
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* RF07.2 KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-5 transition hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Total de Receitas</span>
            <span className="rounded-xl bg-emerald-50 p-2 text-emerald-600">
              <TrendingUp className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold tabular-nums text-emerald-700">
            {money(summary.totalIncome)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
            Fixas {money(summary.fixedIncome)} • Variáveis {money(summary.variableIncome)}
          </p>
        </Card>

        <Card className="p-5 transition hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Total de Despesas</span>
            <span className="rounded-xl bg-rose-50 p-2 text-rose-600">
              <TrendingDown className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold tabular-nums text-rose-700">
            {money(summary.totalExpense)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
            Meta total: {money(summary.totalExpenseBudget)}
          </p>
        </Card>

        <Card className="p-5 transition hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">% Renda Poupada</span>
            <span
              className={cn(
                "rounded-xl p-2",
                summary.savingsRateDeltaPts >= 0
                  ? "bg-emerald-50 text-emerald-600"
                  : "bg-amber-50 text-amber-700"
              )}
            >
              {summary.savingsRateDeltaPts >= 0 ? (
                <ArrowUpRight className="h-4 w-4" />
              ) : (
                <ArrowDownRight className="h-4 w-4" />
              )}
            </span>
          </div>
          <p className="mt-3 text-2xl font-bold tabular-nums text-slate-900">
            {formatPctBR(summary.savingsRatePct)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
            {summary.savingsRateDeltaPts >= 0 ? "+" : ""}
            {summary.savingsRateDeltaPts.toFixed(1).replace(".", ",")} p.p. vs mês anterior (
            {formatPctBR(summary.previousSavingsRatePct)})
          </p>
        </Card>

        <Card className="p-5 transition hover:shadow-md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Limite Disponível</span>
            <span className="rounded-xl bg-sky-50 p-2 text-sky-700">
              <Target className="h-4 w-4" />
            </span>
          </div>
          <p
            className={cn(
              "mt-3 text-2xl font-bold tabular-nums",
              summary.remainingBudgetToSpend >= 0 ? "text-teal-700" : "text-rose-700"
            )}
          >
            {money(summary.remainingBudgetToSpend)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {summary.remainingBudgetToSpend >= 0
              ? "Ainda disponível dentro da meta"
              : "Acima do teto mensal planejado"}
          </p>
        </Card>
      </div>

      {/* RF07.4 Fixas vs Variáveis + RF02.3 Faturas de Cartões */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Despesas Fixas vs. Variáveis
              </h2>
              <p className="text-xs text-slate-500">
                Comparativo consolidado de meta planejada × realizado no mês
              </p>
            </div>
            <Link
              href="/metas"
              className="text-xs font-semibold text-teal-700 hover:text-teal-800 hover:underline"
            >
              Ajustar metas →
            </Link>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {[
              { title: "Despesas Fixas", info: natureComparison.fixed, barColor: "bg-teal-600" },
              {
                title: "Despesas Variáveis",
                info: natureComparison.variable,
                barColor: "bg-sky-600",
              },
            ].map((item) => {
              const clamped = Math.min(100, item.info.pct);
              const over = item.info.pct > 100;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-slate-100 bg-slate-50/80 p-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-800">{item.title}</span>
                    <span
                      className={cn(
                        "text-xs font-bold tabular-nums",
                        over ? "text-rose-600" : "text-slate-700"
                      )}
                    >
                      {formatPctBR(item.info.pct)}
                    </span>
                  </div>
                  <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all",
                        over ? "bg-rose-600" : item.barColor
                      )}
                      style={{ width: `${clamped}%` }}
                    />
                  </div>
                  <div className="mt-2.5 flex items-center justify-between text-xs text-slate-600 tabular-nums">
                    <span>Realizado: {money(item.info.realized)}</span>
                    <span>Meta: {money(item.info.target)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-teal-700" />
              <h2 className="text-base font-bold text-slate-900">Faturas do Mês</h2>
            </div>
            <Link
              href="/cartoes"
              className="text-xs font-semibold text-teal-700 hover:underline"
            >
              Ver detalhes
            </Link>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Competência {formatYearMonthSlash(yearMonth)}
          </p>

          <div className="mt-4 space-y-2.5">
            {creditCardInvoices.length === 0 ? (
              <p className="rounded-2xl bg-slate-50 p-3.5 text-xs text-slate-500">
                Nenhum cartão cadastrado ainda.{" "}
                <Link href="/cartoes" className="font-semibold text-teal-700 underline">
                  Cadastrar cartão
                </Link>
              </p>
            ) : (
              creditCardInvoices.map((inv) => (
                <div
                  key={inv.paymentMethodId}
                  className="flex items-center justify-between rounded-2xl border border-slate-100 bg-slate-50/70 px-3.5 py-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-800">{inv.cardName}</p>
                    <p className="text-[11px] text-slate-500">
                      Venc. {formatDateBR(inv.dueDate)} • {inv.itemsCount}{" "}
                      {inv.itemsCount === 1 ? "item" : "itens"}
                    </p>
                  </div>
                  <p className="text-sm font-bold tabular-nums text-slate-900">
                    {money(inv.totalAmount)}
                  </p>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      {/* RF07.3 Chart: Meta x Realizado x Média 3 meses */}
      <Card className="p-5">
        <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Comparativo por Categoria (Meta × Realizado × Média 3m)
            </h2>
            <p className="text-xs text-slate-500">
              Inclui despesas avulsas, fixas e parcelas do mês (limite de atenção:{" "}
              {formatPctBR(data.warningThresholdPct)})
            </p>
          </div>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="name" tick={{ fontSize: 12, fill: "#475569" }} />
              <YAxis
                tick={{ fontSize: 11, fill: "#64748b" }}
                tickFormatter={(v) => (hideValues ? "••" : `R$${v}`)}
              />
              <Tooltip
                formatter={(value: number) => money(value)}
                contentStyle={{
                  borderRadius: "14px",
                  border: "1px solid #e2e8f0",
                  fontSize: "12px",
                }}
              />
              <Legend wrapperStyle={{ fontSize: "12px" }} />
              <Bar dataKey="Meta" fill="#94a3b8" radius={[6, 6, 0, 0]} />
              <Bar dataKey="Realizado" fill="#0f766e" radius={[6, 6, 0, 0]} />
              <Bar dataKey="Média 3m" fill="#0284c7" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* RF07.3 Detailed Category Table */}
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Acompanhamento Detalhado por Categoria
            </h2>
            <p className="text-xs text-slate-500">
              Status automático: Dentro (&lt;{data.warningThresholdPct}%), Atenção (
              {data.warningThresholdPct}%–100%), Estourou (&gt;100%)
            </p>
          </div>
          <Wallet className="hidden h-5 w-5 text-slate-300 sm:block" />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="bg-slate-50/90 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3">Categoria</th>
                <th className="px-4 py-3">Natureza</th>
                <th className="px-4 py-3 text-right">Meta do Mês</th>
                <th className="px-4 py-3 text-right">Média 3m</th>
                <th className="px-4 py-3 text-right">Realizado</th>
                <th className="px-4 py-3 text-right">% Consumido</th>
                <th className="px-5 py-3 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {categories.map((cat) => (
                <tr key={cat.categoryId} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3.5 font-medium text-slate-900">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: cat.color }}
                      />
                      <span>{cat.categoryName}</span>
                      {cat.isOverridden && (
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                          Manual
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-xs text-slate-500">
                    {cat.expenseNature ? EXPENSE_NATURE_LABELS[cat.expenseNature] : "—"}
                  </td>
                  <td className="px-4 py-3.5 text-right tabular-nums text-slate-700">
                    {money(cat.targetAmount)}
                  </td>
                  <td className="px-4 py-3.5 text-right tabular-nums text-slate-500">
                    {money(cat.avgLast3Months)}
                  </td>
                  <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-slate-900">
                    {money(cat.realizedAmount)}
                  </td>
                  <td className="px-4 py-3.5 text-right tabular-nums">
                    <div className="flex items-center justify-end gap-2">
                      <div className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-slate-200 sm:block">
                        <div
                          className={cn(
                            "h-full rounded-full",
                            cat.status === "ESTOUROU"
                              ? "bg-rose-600"
                              : cat.status === "ATENCAO"
                                ? "bg-amber-500"
                                : "bg-emerald-600"
                          )}
                          style={{ width: `${Math.min(100, cat.consumedPct)}%` }}
                        />
                      </div>
                      <span className="text-xs font-semibold text-slate-700">
                        {formatPctBR(cat.consumedPct)}
                      </span>
                    </div>
                  </td>
                  <td className="px-5 py-3.5 text-center">
                    <StatusBadge status={cat.status} />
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
