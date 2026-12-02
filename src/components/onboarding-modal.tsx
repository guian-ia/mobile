"use client";

import { useState } from "react";
import { Sparkles, ShieldCheck, Wallet } from "lucide-react";
import { Modal } from "./ui";

interface OnboardingModalProps {
  open: boolean;
  onCompleted: () => void;
}

export function OnboardingModal({ open, onCompleted }: OnboardingModalProps) {
  const [income, setIncome] = useState("6000");
  const [savingsGoal, setSavingsGoal] = useState("15");
  const [savingsGoalType, setSavingsGoalType] = useState<"PERCENT" | "FIXED">("PERCENT");
  const [budgetMode, setBudgetMode] = useState<"BILLS_FIRST" | "SAVINGS_FIRST">("BILLS_FIRST");
  const [initialReserve, setInitialReserve] = useState("0");
  const [emergencyMonths, setEmergencyMonths] = useState("6");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          monthlyIncomeEstimate: Number(income.replace(",", ".")) || 0,
          monthlySavingsGoal: Number(savingsGoal.replace(",", ".")) || 0,
          savingsGoalType,
          budgetMode,
          initialEmergencyFund: Number(initialReserve.replace(",", ".")) || 0,
          emergencyFundMonths: Number(emergencyMonths) || 3,
          onboardingCompleted: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao salvar parâmetros.");
      onCompleted();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar.");
    } finally {
      setLoading(false);
    }
  }

  async function handleLoadDemo() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/demo", { method: "POST" });
      if (!res.ok) throw new Error("Erro ao carregar demonstração.");
      onCompleted();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao carregar exemplo.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onCompleted}
      title="Configuração Inicial do Orçamento"
      subtitle="Defina os 3 parâmetros base para calcular suas metas mensais e sua reserva de emergência."
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleSave} className="space-y-4">
        {error && (
          <div className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
            {error}
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-slate-700">
            1. Renda mensal estimada (R$)
          </label>
          <p className="text-xs text-slate-500">
            Se você cadastrar receitas fixas recorrentes depois, elas prevalecerão automaticamente.
          </p>
          <input
            type="number"
            step="0.01"
            min="0"
            required
            value={income}
            onChange={(e) => setIncome(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
            placeholder="Ex: 6500.00"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-slate-700">
              2. Meta de economia mensal
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              required
              value={savingsGoal}
              onChange={(e) => setSavingsGoal(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Tipo da meta</label>
            <select
              value={savingsGoalType}
              onChange={(e) => setSavingsGoalType(e.target.value as "PERCENT" | "FIXED")}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
            >
              <option value="PERCENT">Percentual da renda (%)</option>
              <option value="FIXED">Valor fixo (R$)</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-slate-700">
              3. Saldo inicial da reserva (R$)
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              required
              value={initialReserve}
              onChange={(e) => setInitialReserve(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
              placeholder="0.00"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">
              Meses de cobertura da reserva
            </label>
            <input
              type="number"
              min="1"
              max="36"
              required
              value={emergencyMonths}
              onChange={(e) => setEmergencyMonths(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">
            Modo de cálculo orçamentário
          </label>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setBudgetMode("BILLS_FIRST")}
              className={`rounded-xl border p-3 text-left transition ${
                budgetMode === "BILLS_FIRST"
                  ? "border-teal-600 bg-teal-50/70 ring-1 ring-teal-600"
                  : "border-slate-200 hover:bg-slate-50"
              }`}
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Wallet className="h-4 w-4 text-teal-600" />
                Contas primeiro
              </div>
              <p className="mt-1 text-xs text-slate-600">
                Prioriza o teto de gastos por categoria e destina a sobra para a reserva.
              </p>
            </button>
            <button
              type="button"
              onClick={() => setBudgetMode("SAVINGS_FIRST")}
              className={`rounded-xl border p-3 text-left transition ${
                budgetMode === "SAVINGS_FIRST"
                  ? "border-teal-600 bg-teal-50/70 ring-1 ring-teal-600"
                  : "border-slate-200 hover:bg-slate-50"
              }`}
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <ShieldCheck className="h-4 w-4 text-teal-600" />
                Reserva primeiro
              </div>
              <p className="mt-1 text-xs text-slate-600">
                Subtrai imediatamente a meta de economia e distribui o restante nas despesas.
              </p>
            </button>
          </div>
        </div>

        <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:items-center sm:justify-between">
          <button
            type="button"
            disabled={loading}
            onClick={handleLoadDemo}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4 text-amber-500" />
            Explorar com dados de exemplo
          </button>

          <button
            type="submit"
            disabled={loading}
            className="rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-teal-800 disabled:opacity-50"
          >
            {loading ? "Salvando..." : "Salvar e começar"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
