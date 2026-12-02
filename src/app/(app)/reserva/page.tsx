"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowDownCircle, ArrowUpCircle, ShieldCheck, CalendarClock, Sliders } from "lucide-react";
import { MonthSelector } from "@/components/month-selector";
import { Card, LoadingBlock, Modal, TypeBadge, cn } from "@/components/ui";
import {
  currentYearMonth,
  formatDateBR,
  formatYearMonthLong,
  formatYearMonthSlash,
  toIsoDateString,
} from "@/lib/date";
import { formatBRL, formatPctBR } from "@/lib/money";
import type { EmergencyFundData } from "@/lib/types";

interface CategoryOpt {
  id: string;
  name: string;
  type: string;
  active: boolean;
}

interface PmOpt {
  id: string;
  name: string;
  active: boolean;
}

export default function ReservaPage() {
  const [yearMonth, setYearMonth] = useState<number>(() => currentYearMonth());
  const [data, setData] = useState<EmergencyFundData | null>(null);
  const [categories, setCategories] = useState<CategoryOpt[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PmOpt[]>([]);
  const [loading, setLoading] = useState(true);

  // Settings quick edit
  const [initialBalanceInput, setInitialBalanceInput] = useState("0");
  const [coverageMonthsInput, setCoverageMonthsInput] = useState("3");
  const [savingConfig, setSavingConfig] = useState(false);

  // Quick Aporte / Resgate modal
  const [moveModal, setMoveModal] = useState<"SAVE" | "WITHDRAW" | null>(null);
  const [moveAmount, setMoveAmount] = useState("");
  const [moveDesc, setMoveDesc] = useState("");
  const [moveDate, setMoveDate] = useState(() => toIsoDateString(new Date()));
  const [movePmId, setMovePmId] = useState("");
  const [moveCatId, setMoveCatId] = useState("");
  const [moveError, setMoveError] = useState<string | null>(null);
  const [savingMove, setSavingMove] = useState(false);

  const loadData = useCallback(async (ym: number) => {
    setLoading(true);
    try {
      const [efRes, cRes, pRes] = await Promise.all([
        fetch(`/api/emergency-fund?yearMonth=${ym}`, { cache: "no-store" }),
        fetch("/api/categories", { cache: "no-store" }),
        fetch("/api/payment-methods", { cache: "no-store" }),
      ]);
      if (efRes.ok) {
        const ef: EmergencyFundData = await efRes.json();
        setData(ef);
        setInitialBalanceInput(String(ef.initialBalance));
        setCoverageMonthsInput(String(ef.coverageMonthsTarget));
      }
      if (cRes.ok) setCategories((await cRes.json()).categories);
      if (pRes.ok) setPaymentMethods((await pRes.json()).paymentMethods);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData(yearMonth);
  }, [yearMonth, loadData]);

  function openMoveModal(kind: "SAVE" | "WITHDRAW") {
    const defaultCat = categories.find((c) => c.type === kind && c.active);
    const defaultPm = paymentMethods.find((p) => p.active);
    setMoveModal(kind);
    setMoveCatId(defaultCat?.id ?? "");
    setMovePmId(defaultPm?.id ?? "");
    setMoveAmount("");
    setMoveDesc(kind === "SAVE" ? "Aporte na Reserva de Emergência" : "Resgate da Reserva");
    setMoveDate(toIsoDateString(new Date()));
    setMoveError(null);
  }

  async function handleSaveMove(e: React.FormEvent) {
    e.preventDefault();
    setMoveError(null);
    setSavingMove(true);
    try {
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transactionDate: moveDate,
          description: moveDesc.trim(),
          categoryId: moveCatId,
          paymentMethodId: movePmId,
          amount: Number(moveAmount.replace(",", ".")),
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Erro ao registrar movimentação.");
      setMoveModal(null);
      await loadData(yearMonth);
    } catch (err) {
      setMoveError(err instanceof Error ? err.message : "Erro ao salvar.");
    } finally {
      setSavingMove(false);
    }
  }

  async function handleSaveConfig(e: React.FormEvent) {
    e.preventDefault();
    setSavingConfig(true);
    try {
      await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          initialEmergencyFund: Number(initialBalanceInput.replace(",", ".")) || 0,
          emergencyFundMonths: Math.max(1, Number(coverageMonthsInput) || 3),
        }),
      });
      await loadData(yearMonth);
    } finally {
      setSavingConfig(false);
    }
  }

  if (loading && !data) return <LoadingBlock />;
  if (!data) return null;

  const progressClamped = Math.min(100, Math.max(0, data.achievedPct));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Reserva de Emergência
          </h1>
          <p className="text-xs text-slate-500">
            Meta calculada sobre a média de despesas dos últimos 3 meses × meses de cobertura
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <MonthSelector yearMonth={yearMonth} onChange={setYearMonth} />
          <button
            type="button"
            onClick={() => openMoveModal("SAVE")}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-sm font-semibold text-white hover:bg-teal-800"
          >
            <ArrowUpCircle className="h-4 w-4" />
            Guardar
          </button>
          <button
            type="button"
            onClick={() => openMoveModal("WITHDRAW")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-sm font-semibold text-amber-900 hover:bg-amber-100"
          >
            <ArrowDownCircle className="h-4 w-4" />
            Retirar
          </button>
        </div>
      </div>

      {/* Main Hero Progress Card */}
      <Card className="bg-gradient-to-br from-teal-900 via-teal-800 to-slate-900 p-6 text-white">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-teal-100">
              <ShieldCheck className="h-3.5 w-3.5" />
              Saldo Acumulado até {formatYearMonthSlash(yearMonth)}
            </div>
            <p className="mt-3 text-4xl font-bold tabular-nums tracking-tight">
              {formatBRL(data.currentBalance)}
            </p>
            <p className="mt-1 text-xs text-teal-100/80 tabular-nums">
              Inicial {formatBRL(data.initialBalance)} + Aportes {formatBRL(data.totalSaved)} −
              Retiradas {formatBRL(data.totalWithdrawn)}
            </p>
          </div>

          <div className="text-left lg:text-right">
            <p className="text-xs text-teal-200">
              Meta Ideal ({data.coverageMonthsTarget} meses de despesas)
            </p>
            <p className="text-2xl font-bold tabular-nums">{formatBRL(data.idealTarget)}</p>
            <p className="mt-0.5 text-xs text-teal-100/80 tabular-nums">
              Cobertura atual: <strong>{data.monthsCovered.toFixed(1).replace(".", ",")} meses</strong>
            </p>
          </div>
        </div>

        <div className="mt-5">
          <div className="flex justify-between text-xs font-semibold text-teal-100">
            <span>Progresso da Meta: {formatPctBR(data.achievedPct)}</span>
            <span>
              {data.missingAmount > 0
                ? `Faltam ${formatBRL(data.missingAmount)}`
                : "Meta atingida!"}
            </span>
          </div>
          <div className="mt-2 h-3 w-full overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full rounded-full bg-emerald-400 transition-all"
              style={{ width: `${progressClamped}%` }}
            />
          </div>
        </div>
      </Card>

      {/* Metrics Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <p className="text-xs font-medium text-slate-500">Despesa Média (Últimos 3m)</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-slate-900">
            {formatBRL(data.avgMonthlyExpenseLast3)}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] text-slate-500 tabular-nums">
            {data.last3MonthsBreakdown.map((m) => (
              <span key={m.yearMonth} className="rounded bg-slate-100 px-1.5 py-0.5">
                {formatYearMonthSlash(m.yearMonth)}: {formatBRL(m.expense)}
              </span>
            ))}
          </div>
        </Card>

        <Card className="p-4">
          <p className="text-xs font-medium text-slate-500">Valor Faltante</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-rose-700">
            {formatBRL(data.missingAmount)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Para atingir {data.coverageMonthsTarget}x sua despesa média
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-xs font-medium text-slate-500">Ritmo Mensal Planejado</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-teal-700">
            {formatBRL(data.plannedMonthlyContribution)}
          </p>
          <p className="mt-1 text-xs text-slate-500">Com base na sua meta de economia mensal</p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <CalendarClock className="h-3.5 w-3.5 text-teal-700" />
            Previsão de Conclusão
          </div>
          <p className="mt-1 text-xl font-bold text-slate-900">
            {data.estimatedMonthsToComplete === 0
              ? "Concluída!"
              : data.estimatedMonthsToComplete !== null && data.estimatedCompletionYearMonth
                ? `${data.estimatedMonthsToComplete} ${data.estimatedMonthsToComplete === 1 ? "mês" : "meses"}`
                : "Defina meta mensal"}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {data.estimatedCompletionYearMonth && data.estimatedMonthsToComplete !== 0
              ? `Estimativa: ${formatYearMonthLong(data.estimatedCompletionYearMonth)}`
              : "Atualize a meta de economia em Metas"}
          </p>
        </Card>
      </div>

      {/* Config + Movements */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card className="p-5">
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-teal-700" />
            <h2 className="text-base font-semibold text-slate-900">Parâmetros da Reserva</h2>
          </div>
          <form onSubmit={handleSaveConfig} className="mt-4 space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Saldo inicial já acumulado (R$)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={initialBalanceInput}
                onChange={(e) => setInitialBalanceInput(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Meses de cobertura desejados (padrão: 3)
              </label>
              <input
                type="number"
                min="1"
                max="36"
                value={coverageMonthsInput}
                onChange={(e) => setCoverageMonthsInput(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={savingConfig}
              className="w-full rounded-xl bg-teal-700 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
            >
              {savingConfig ? "Atualizando..." : "Atualizar parâmetros"}
            </button>
          </form>
        </Card>

        <Card className="overflow-hidden lg:col-span-2">
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-900">
              Histórico de Movimentações da Reserva
            </h2>
            <p className="text-xs text-slate-500">
              RN02: Aportes (Guardar) e Resgates (Retirar) não contaminam receitas nem despesas.
            </p>
          </div>
          {data.movements.length === 0 ? (
            <p className="p-6 text-center text-sm text-slate-500">
              Nenhum aporte ou resgate registrado até {formatYearMonthSlash(yearMonth)}.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.movements.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between px-5 py-3 text-sm hover:bg-slate-50/70"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <TypeBadge type={m.categoryType} />
                      <span className="font-medium text-slate-900">{m.description}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {formatDateBR(m.transactionDate)} • {m.paymentMethodName}
                    </p>
                  </div>
                  <p
                    className={cn(
                      "font-bold tabular-nums",
                      m.categoryType === "SAVE" ? "text-teal-700" : "text-amber-700"
                    )}
                  >
                    {m.categoryType === "SAVE" ? "+" : "-"}
                    {formatBRL(m.amount)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Modal
        open={moveModal !== null}
        onClose={() => setMoveModal(null)}
        title={
          moveModal === "SAVE"
            ? "Registrar Aporte na Reserva (Guardar)"
            : "Registrar Resgate da Reserva (Retirar)"
        }
      >
        <form onSubmit={handleSaveMove} className="space-y-4">
          {moveError && (
            <div className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              {moveError}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Data *</label>
              <input
                type="date"
                required
                value={moveDate}
                onChange={(e) => setMoveDate(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Valor (R$) *</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={moveAmount}
                onChange={(e) => setMoveAmount(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">Descrição *</label>
            <input
              type="text"
              required
              value={moveDesc}
              onChange={(e) => setMoveDesc(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Categoria *</label>
              <select
                required
                value={moveCatId}
                onChange={(e) => setMoveCatId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {categories
                  .filter((c) => c.type === moveModal && c.active)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Forma de Pagamento *
              </label>
              <select
                required
                value={movePmId}
                onChange={(e) => setMovePmId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {paymentMethods
                  .filter((p) => p.active)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setMoveModal(null)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm text-slate-600"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={savingMove}
              className="rounded-xl bg-teal-700 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
            >
              {savingMove ? "Registrando..." : "Confirmar"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
