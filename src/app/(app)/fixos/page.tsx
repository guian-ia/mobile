"use client";

import { useCallback, useEffect, useState } from "react";
import { Pencil, Plus, Power, Repeat, Trash2 } from "lucide-react";
import { Card, EmptyState, LoadingBlock, Modal, TypeBadge, cn } from "@/components/ui";
import { currentYearMonth, formatYearMonthSlash, fromYearMonth } from "@/lib/date";
import { formatBRL } from "@/lib/money";
import type { CategoryType } from "@/lib/types";

interface RecurringItem {
  id: string;
  description: string;
  amount: number;
  dayOfMonth: number;
  startYearMonth: number;
  endYearMonth: number | null;
  active: boolean;
  categoryId: string;
  categoryName: string;
  categoryType: CategoryType;
  paymentMethodId: string;
  paymentMethodName: string;
}

interface Option {
  id: string;
  name: string;
  type?: CategoryType;
  active: boolean;
}

function ymToMonthInput(ym: number): string {
  const { year, month } = fromYearMonth(ym);
  return `${year}-${String(month).padStart(2, "0")}`;
}

function monthInputToYM(val: string): number | null {
  if (!val || !/^\d{4}-\d{2}$/.test(val)) return null;
  const [y, m] = val.split("-").map(Number);
  return y * 100 + m;
}

export default function FixosPage() {
  const [rules, setRules] = useState<RecurringItem[]>([]);
  const [categories, setCategories] = useState<Option[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<Option[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [paymentMethodId, setPaymentMethodId] = useState("");
  const [amount, setAmount] = useState("");
  const [dayOfMonth, setDayOfMonth] = useState("5");
  const [startMonth, setStartMonth] = useState(() => ymToMonthInput(currentYearMonth()));
  const [endMonth, setEndMonth] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [rRes, cRes, pRes] = await Promise.all([
        fetch("/api/recurring", { cache: "no-store" }),
        fetch("/api/categories", { cache: "no-store" }),
        fetch("/api/payment-methods", { cache: "no-store" }),
      ]);
      if (rRes.ok) setRules((await rRes.json()).recurringRules);
      if (cRes.ok) setCategories((await cRes.json()).categories);
      if (pRes.ok) setPaymentMethods((await pRes.json()).paymentMethods);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  function openNew() {
    setEditingId(null);
    setDescription("");
    setCategoryId(categories.find((c) => c.active)?.id ?? "");
    setPaymentMethodId(paymentMethods.find((p) => p.active)?.id ?? "");
    setAmount("");
    setDayOfMonth("10");
    setStartMonth(ymToMonthInput(currentYearMonth()));
    setEndMonth("");
    setError(null);
    setModalOpen(true);
  }

  function openEdit(r: RecurringItem) {
    setEditingId(r.id);
    setDescription(r.description);
    setCategoryId(r.categoryId);
    setPaymentMethodId(r.paymentMethodId);
    setAmount(String(r.amount));
    setDayOfMonth(String(r.dayOfMonth));
    setStartMonth(ymToMonthInput(r.startYearMonth));
    setEndMonth(r.endYearMonth ? ymToMonthInput(r.endYearMonth) : "");
    setError(null);
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const startYM = monthInputToYM(startMonth);
    const endYM = endMonth ? monthInputToYM(endMonth) : null;
    if (!startYM) {
      setError("Informe o mês de início.");
      return;
    }

    setSaving(true);
    try {
      const url = editingId ? `/api/recurring/${editingId}` : "/api/recurring";
      const method = editingId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          description: description.trim(),
          categoryId,
          paymentMethodId,
          amount: Number(amount.replace(",", ".")),
          dayOfMonth: Number(dayOfMonth),
          startYearMonth: startYM,
          endYearMonth: endYM,
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Erro ao salvar recorrência.");
      setModalOpen(false);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(r: RecurringItem) {
    await fetch(`/api/recurring/${r.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !r.active }),
    });
    await loadAll();
  }

  async function handleDelete(id: string) {
    if (!confirm("Remover esta regra recorrente?")) return;
    await fetch(`/api/recurring/${id}`, { method: "DELETE" });
    await loadAll();
  }

  const activeRules = rules.filter((r) => r.active);
  const fixedIncomeSum = activeRules
    .filter((r) => r.categoryType === "INCOME")
    .reduce((acc, r) => acc + r.amount, 0);
  const fixedExpenseSum = activeRules
    .filter((r) => r.categoryType === "EXPENSE")
    .reduce((acc, r) => acc + r.amount, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Lançamentos Fixos (Recorrências)
          </h1>
          <p className="text-xs text-slate-500">
            Projetados automaticamente em todos os meses do período definido. Receitas fixas
            prevalecem sobre a renda estimada do onboarding.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-teal-800"
        >
          <Plus className="h-4 w-4" />
          Nova Recorrência
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="p-4">
          <p className="text-xs font-medium text-slate-500">Receitas Fixas Ativas / mês</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-emerald-700">
            {formatBRL(fixedIncomeSum)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-slate-500">Despesas Fixas Ativas / mês</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-rose-700">
            {formatBRL(fixedExpenseSum)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-slate-500">Saldo Recorrente Mensal</p>
          <p
            className={cn(
              "mt-1 text-2xl font-bold tabular-nums",
              fixedIncomeSum - fixedExpenseSum >= 0 ? "text-slate-900" : "text-rose-700"
            )}
          >
            {formatBRL(fixedIncomeSum - fixedExpenseSum)}
          </p>
        </Card>
      </div>

      {loading ? (
        <LoadingBlock />
      ) : rules.length === 0 ? (
        <EmptyState
          title="Nenhum lançamento fixo cadastrado"
          description="Cadastre salário, aluguel, assinaturas e contas mensais para projeção automática no orçamento."
          action={
            <button
              type="button"
              onClick={openNew}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white"
            >
              <Repeat className="h-4 w-4" />
              Cadastrar recorrência
            </button>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Descrição</th>
                  <th className="px-4 py-3">Tipo</th>
                  <th className="px-4 py-3">Categoria</th>
                  <th className="px-4 py-3">Pagamento</th>
                  <th className="px-4 py-3">Dia</th>
                  <th className="px-4 py-3">Vigência</th>
                  <th className="px-4 py-3 text-right">Valor Mensal</th>
                  <th className="px-4 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rules.map((r) => (
                  <tr
                    key={r.id}
                    className={cn("hover:bg-slate-50/70", !r.active && "opacity-55")}
                  >
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {r.description}
                      {!r.active && (
                        <span className="ml-2 rounded bg-slate-200 px-1.5 py-0.5 text-[10px] text-slate-600">
                          Pausado
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <TypeBadge type={r.categoryType} />
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">{r.categoryName}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{r.paymentMethodName}</td>
                    <td className="px-4 py-3 text-xs tabular-nums text-slate-600">
                      Dia {r.dayOfMonth}
                    </td>
                    <td className="px-4 py-3 text-xs tabular-nums text-slate-500">
                      {formatYearMonthSlash(r.startYearMonth)} →{" "}
                      {r.endYearMonth ? formatYearMonthSlash(r.endYearMonth) : "Indefinido"}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-slate-900">
                      {formatBRL(r.amount)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => toggleActive(r)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                          title={r.active ? "Pausar" : "Reativar"}
                        >
                          <Power className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(r)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                          title="Editar"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(r.id)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          title="Excluir"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Editar Recorrência" : "Nova Recorrência Mensal"}
        subtitle="Será projetada automaticamente em todos os meses do intervalo."
      >
        <form onSubmit={handleSave} className="space-y-4">
          {error && (
            <div className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">{error}</div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700">Descrição *</label>
            <input
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ex: Salário, Aluguel, Internet, Plano de Saúde"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Categoria *</label>
              <select
                required
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              >
                <option value="">Selecione...</option>
                {categories
                  .filter((c) => c.active)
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
                value={paymentMethodId}
                onChange={(e) => setPaymentMethodId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              >
                <option value="">Selecione...</option>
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

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Valor mensal (R$) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Dia de vencimento / recebimento *
              </label>
              <input
                type="number"
                min="1"
                max="31"
                required
                value={dayOfMonth}
                onChange={(e) => setDayOfMonth(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Mês/Ano de início *
              </label>
              <input
                type="month"
                required
                value={startMonth}
                onChange={(e) => setStartMonth(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Mês/Ano de término (opcional)
              </label>
              <input
                type="month"
                value={endMonth}
                onChange={(e) => setEndMonth(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-teal-700 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
            >
              {saving ? "Salvando..." : "Salvar"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
