"use client";

import { useCallback, useEffect, useState } from "react";
import { RotateCcw, Save, SlidersHorizontal } from "lucide-react";
import { MonthSelector } from "@/components/month-selector";
import { Card, LoadingBlock, StatusBadge, cn } from "@/components/ui";
import { currentYearMonth, formatYearMonthLong } from "@/lib/date";
import { formatBRL, formatPctBR } from "@/lib/money";
import type { BudgetMode, CategoryBudgetRow, SavingsGoalType } from "@/lib/types";

interface BudgetResponse {
  yearMonth: number;
  effectiveIncome: number;
  incomeSource: "RECURRING" | "ESTIMATE";
  plannedSavings: number;
  budgetMode: BudgetMode;
  warningThresholdPct: number;
  totalExpenseBudget: number;
  categories: CategoryBudgetRow[];
}

export default function MetasPage() {
  const [yearMonth, setYearMonth] = useState<number>(() => currentYearMonth());
  const [budget, setBudget] = useState<BudgetResponse | null>(null);
  const [loading, setLoading] = useState(true);

  // Settings form
  const [incomeEstimate, setIncomeEstimate] = useState("0");
  const [savingsGoal, setSavingsGoal] = useState("10");
  const [savingsGoalType, setSavingsGoalType] = useState<SavingsGoalType>("PERCENT");
  const [budgetMode, setBudgetMode] = useState<BudgetMode>("BILLS_FIRST");
  const [warningPct, setWarningPct] = useState("85");
  const [savingSettings, setSavingSettings] = useState(false);
  const [savedFeedback, setSavedFeedback] = useState<string | null>(null);

  // Inline category override inputs
  const [overrideInputs, setOverrideInputs] = useState<Record<string, string>>({});

  const loadAll = useCallback(async (ym: number) => {
    setLoading(true);
    try {
      const [bRes, sRes] = await Promise.all([
        fetch(`/api/budgets?yearMonth=${ym}`, { cache: "no-store" }),
        fetch("/api/settings", { cache: "no-store" }),
      ]);
      if (bRes.ok) {
        const bData: BudgetResponse = await bRes.json();
        setBudget(bData);
        const map: Record<string, string> = {};
        for (const c of bData.categories) {
          map[c.categoryId] = c.targetAmount.toFixed(2);
        }
        setOverrideInputs(map);
      }
      if (sRes.ok) {
        const s = await sRes.json();
        setIncomeEstimate(String(s.monthlyIncomeEstimate));
        setSavingsGoal(String(s.monthlySavingsGoal));
        setSavingsGoalType(s.savingsGoalType);
        setBudgetMode(s.budgetMode);
        setWarningPct(String(Math.round(s.warningThresholdPct * 100)));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll(yearMonth);
  }, [yearMonth, loadAll]);

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    setSavedFeedback(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          monthlyIncomeEstimate: Number(incomeEstimate.replace(",", ".")) || 0,
          monthlySavingsGoal: Number(savingsGoal.replace(",", ".")) || 0,
          savingsGoalType,
          budgetMode,
          warningThresholdPct: Math.min(1, Math.max(0.1, (Number(warningPct) || 85) / 100)),
        }),
      });
      if (res.ok) {
        setSavedFeedback("Parâmetros do motor de metas atualizados!");
        await loadAll(yearMonth);
      }
    } finally {
      setSavingSettings(false);
    }
  }

  async function saveCategoryOverride(categoryId: string) {
    const raw = overrideInputs[categoryId];
    const num = Number((raw ?? "0").replace(",", "."));
    if (!Number.isFinite(num) || num < 0) return;

    await fetch("/api/budgets", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ categoryId, yearMonth, targetAmount: num }),
    });
    await loadAll(yearMonth);
  }

  async function resetCategoryOverride(categoryId: string) {
    await fetch(`/api/budgets?categoryId=${categoryId}&yearMonth=${yearMonth}`, {
      method: "DELETE",
    });
    await loadAll(yearMonth);
  }

  if (loading && !budget) return <LoadingBlock />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Motor de Metas e Orçamento Mensal
          </h1>
          <p className="text-xs text-slate-500">
            Configure o modo orçamentário, limite de alerta (RN04) e sobrescritas manuais mês a mês
          </p>
        </div>
        <MonthSelector yearMonth={yearMonth} onChange={setYearMonth} />
      </div>

      {/* Global Budget Engine Parameters */}
      <Card className="p-5">
        <div className="mb-4 flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-teal-700" />
          <h2 className="text-base font-semibold text-slate-900">
            Parâmetros Globais de Orçamento
          </h2>
        </div>

        <form onSubmit={handleSaveSettings} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Renda estimada (R$)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={incomeEstimate}
                onChange={(e) => setIncomeEstimate(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Meta de economia
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={savingsGoal}
                onChange={(e) => setSavingsGoal(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Tipo da meta</label>
              <select
                value={savingsGoalType}
                onChange={(e) => setSavingsGoalType(e.target.value as SavingsGoalType)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              >
                <option value="PERCENT">Percentual (%)</option>
                <option value="FIXED">Valor fixo (R$)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Modo de cálculo
              </label>
              <select
                value={budgetMode}
                onChange={(e) => setBudgetMode(e.target.value as BudgetMode)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              >
                <option value="BILLS_FIRST">Contas primeiro</option>
                <option value="SAVINGS_FIRST">Reserva primeiro</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Alerta Atenção (%)
              </label>
              <input
                type="number"
                min="10"
                max="100"
                value={warningPct}
                onChange={(e) => setWarningPct(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-slate-500">
              {budget?.incomeSource === "RECURRING"
                ? `RF03.4 ativo: usando ${formatBRL(budget.effectiveIncome)} das receitas fixas cadastradas (prevalece sobre a renda estimada).`
                : `Usando renda estimada de ${formatBRL(budget?.effectiveIncome ?? 0)} como base para o cálculo automático.`}
            </p>
            <div className="flex items-center gap-3">
              {savedFeedback && (
                <span className="text-xs font-semibold text-emerald-700">{savedFeedback}</span>
              )}
              <button
                type="submit"
                disabled={savingSettings}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                {savingSettings ? "Salvando..." : "Salvar parâmetros"}
              </button>
            </div>
          </div>
        </form>
      </Card>

      {/* Summary Strip */}
      {budget && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Card className="p-4">
            <p className="text-xs font-medium text-slate-500">Renda Base do Mês</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-emerald-700">
              {formatBRL(budget.effectiveIncome)}
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-xs font-medium text-slate-500">Meta Total de Despesas</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">
              {formatBRL(budget.totalExpenseBudget)}
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-xs font-medium text-slate-500">
              {budget.budgetMode === "SAVINGS_FIRST"
                ? "Meta Reservada (Reserva primeiro)"
                : "Sobra Estimada p/ Reserva"}
            </p>
            <p
              className={cn(
                "mt-1 text-2xl font-bold tabular-nums",
                budget.effectiveIncome - budget.totalExpenseBudget >= 0
                  ? "text-teal-700"
                  : "text-rose-700"
              )}
            >
              {formatBRL(
                budget.budgetMode === "SAVINGS_FIRST"
                  ? budget.plannedSavings
                  : budget.effectiveIncome - budget.totalExpenseBudget
              )}
            </p>
          </Card>
        </div>
      )}

      {/* Per-Category Monthly Targets */}
      {budget && (
        <Card className="overflow-hidden">
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-900">
              Metas por Categoria — {formatYearMonthLong(yearMonth)}
            </h2>
            <p className="text-xs text-slate-500">
              Edite qualquer valor abaixo para sobrescrever a meta apenas neste mês, ou clique em
              restaurar para voltar ao cálculo automático por peso.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Categoria</th>
                  <th className="px-4 py-3 text-right">Peso Padrão</th>
                  <th className="px-4 py-3 text-right">Meta do Mês (R$)</th>
                  <th className="px-4 py-3 text-right">Realizado</th>
                  <th className="px-4 py-3 text-right">% Usado</th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-5 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {budget.categories.map((cat) => (
                  <tr key={cat.categoryId} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-medium text-slate-900">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: cat.color }}
                        />
                        <span>{cat.categoryName}</span>
                        {cat.isOverridden && (
                          <span className="rounded bg-teal-50 px-1.5 py-0.5 text-[10px] font-semibold text-teal-700">
                            Editado
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right text-xs tabular-nums text-slate-500">
                      {cat.defaultWeightPct}%
                    </td>
                    <td className="px-4 py-3 text-right">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={overrideInputs[cat.categoryId] ?? ""}
                        onChange={(e) =>
                          setOverrideInputs((prev) => ({
                            ...prev,
                            [cat.categoryId]: e.target.value,
                          }))
                        }
                        className="w-28 rounded-lg border border-slate-300 px-2.5 py-1.5 text-right text-xs font-semibold tabular-nums focus:border-teal-600 focus:outline-none"
                      />
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                      {formatBRL(cat.realizedAmount)}
                    </td>
                    <td className="px-4 py-3 text-right text-xs font-semibold tabular-nums text-slate-700">
                      {formatPctBR(cat.consumedPct)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <StatusBadge status={cat.status} />
                    </td>
                    <td className="px-5 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => saveCategoryOverride(cat.categoryId)}
                          className="rounded-lg bg-teal-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
                        >
                          Aplicar
                        </button>
                        {cat.isOverridden && (
                          <button
                            type="button"
                            onClick={() => resetCategoryOverride(cat.categoryId)}
                            title="Restaurar cálculo automático"
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
