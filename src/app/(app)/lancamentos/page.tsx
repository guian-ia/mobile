"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Download, Pencil, Plus, Search, Trash2, Filter } from "lucide-react";
import { Card, EmptyState, LoadingBlock, Modal, TypeBadge, cn } from "@/components/ui";
import {
  currentYearMonth,
  formatDateBR,
  formatYearMonthSlash,
  toIsoDateString,
} from "@/lib/date";
import { calculateCreditCardCompetence } from "@/lib/finance-engine";
import { formatBRL } from "@/lib/money";
import type { CategoryType } from "@/lib/types";

interface CategoryOpt {
  id: string;
  name: string;
  type: CategoryType;
  expenseNature: string | null;
  active: boolean;
}

interface PaymentMethodOpt {
  id: string;
  name: string;
  isCreditCard: boolean;
  closingDay: number | null;
  dueDay: number | null;
  active: boolean;
}

interface TxItem {
  id: string;
  description: string;
  amount: number;
  transactionDate: string;
  competenceYearMonth: number;
  notes: string | null;
  categoryId: string;
  categoryName: string;
  categoryType: CategoryType;
  paymentMethodId: string;
  paymentMethodName: string;
  isCreditCard: boolean;
}

interface Totals {
  count: number;
  income: number;
  expense: number;
  saved: number;
  withdrawn: number;
  net: number;
}

function LancamentosContent() {
  const searchParams = useSearchParams();
  const [categories, setCategories] = useState<CategoryOpt[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodOpt[]>([]);
  const [transactions, setTransactions] = useState<TxItem[]>([]);
  const [totals, setTotals] = useState<Totals>({
    count: 0,
    income: 0,
    expense: 0,
    saved: 0,
    withdrawn: 0,
    net: 0,
  });
  const [loading, setLoading] = useState(true);

  // Filters
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [filterCat, setFilterCat] = useState("");
  const [filterPm, setFilterPm] = useState("");
  const [filterType, setFilterType] = useState("");
  const [searchText, setSearchText] = useState("");

  // Modal Form
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [txDate, setTxDate] = useState(() => toIsoDateString(new Date()));
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [paymentMethodId, setPaymentMethodId] = useState("");
  const [amount, setAmount] = useState("");
  const [notes, setNotes] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const loadMetadata = useCallback(async () => {
    const [catRes, pmRes] = await Promise.all([
      fetch("/api/categories", { cache: "no-store" }),
      fetch("/api/payment-methods", { cache: "no-store" }),
    ]);
    if (catRes.ok) {
      const d = await catRes.json();
      setCategories(d.categories);
    }
    if (pmRes.ok) {
      const d = await pmRes.json();
      setPaymentMethods(d.paymentMethods);
    }
  }, []);

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (startDate) qs.set("startDate", startDate);
      if (endDate) qs.set("endDate", endDate);
      if (filterCat) qs.set("categoryId", filterCat);
      if (filterPm) qs.set("paymentMethodId", filterPm);
      if (filterType) qs.set("type", filterType);
      if (searchText.trim()) qs.set("q", searchText.trim());

      const res = await fetch(`/api/transactions?${qs.toString()}`, { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        setTransactions(d.transactions);
        setTotals(d.totals);
      }
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, filterCat, filterPm, filterType, searchText]);

  useEffect(() => {
    loadMetadata();
  }, [loadMetadata]);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);

  useEffect(() => {
    if (searchParams.get("novo") === "1") {
      setEditingId(null);
      setModalOpen(true);
    }
  }, [searchParams]);

  const activeCategories = useMemo(() => categories.filter((c) => c.active), [categories]);
  const activePaymentMethods = useMemo(
    () => paymentMethods.filter((p) => p.active),
    [paymentMethods]
  );

  const selectedCategory = categories.find((c) => c.id === categoryId);
  const selectedPm = paymentMethods.find((p) => p.id === paymentMethodId);

  const competencePreview = useMemo(() => {
    if (!txDate || !selectedPm) return null;
    try {
      return calculateCreditCardCompetence(txDate, selectedPm);
    } catch {
      return null;
    }
  }, [txDate, selectedPm]);

  function openNewModal() {
    setEditingId(null);
    setTxDate(toIsoDateString(new Date()));
    setDescription("");
    setCategoryId(activeCategories.find((c) => c.type === "EXPENSE")?.id ?? "");
    setPaymentMethodId(activePaymentMethods[0]?.id ?? "");
    setAmount("");
    setNotes("");
    setFormError(null);
    setModalOpen(true);
  }

  function openEditModal(tx: TxItem) {
    setEditingId(tx.id);
    setTxDate(tx.transactionDate);
    setDescription(tx.description);
    setCategoryId(tx.categoryId);
    setPaymentMethodId(tx.paymentMethodId);
    setAmount(String(tx.amount));
    setNotes(tx.notes ?? "");
    setFormError(null);
    setModalOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    const numAmount = Number(amount.replace(",", "."));
    if (!txDate) {
      setFormError("Informe a data do lançamento.");
      return;
    }
    if (!description.trim()) {
      setFormError("Informe uma descrição.");
      return;
    }
    if (!categoryId) {
      setFormError("Selecione uma categoria.");
      return;
    }
    if (!paymentMethodId) {
      setFormError("Selecione uma forma de pagamento.");
      return;
    }
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      setFormError("Informe um valor válido maior que zero.");
      return;
    }

    setSaving(true);
    try {
      const url = editingId ? `/api/transactions/${editingId}` : "/api/transactions";
      const method = editingId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transactionDate: txDate,
          description: description.trim(),
          categoryId,
          paymentMethodId,
          amount: numAmount,
          notes: notes.trim() || null,
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Erro ao salvar lançamento.");

      setModalOpen(false);
      await loadTransactions();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Erro ao salvar.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Deseja realmente excluir este lançamento?")) return;
    await fetch(`/api/transactions/${id}`, { method: "DELETE" });
    await loadTransactions();
  }

  const nowYM = currentYearMonth();

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Lançamentos Diários
          </h1>
          <p className="text-xs text-slate-500">
            Registre movimentações avulsas com classificação automática por categoria e competência
            de cartão
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={`/api/export?type=transactions&format=csv&yearMonth=${nowYM}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </a>
          <a
            href={`/api/export?type=transactions&format=xlsx&yearMonth=${nowYM}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            XLSX
          </a>
          <button
            type="button"
            onClick={openNewModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-teal-800"
          >
            <Plus className="h-4 w-4" />
            Novo Lançamento
          </button>
        </div>
      </div>

      {/* Dynamic Totals Bar (RF04.4) */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <Card className="p-3.5">
          <p className="text-[11px] font-medium text-slate-500">Registros</p>
          <p className="mt-1 text-lg font-bold tabular-nums text-slate-900">{totals.count}</p>
        </Card>
        <Card className="p-3.5">
          <p className="text-[11px] font-medium text-slate-500">Receitas</p>
          <p className="mt-1 text-lg font-bold tabular-nums text-emerald-700">
            {formatBRL(totals.income)}
          </p>
        </Card>
        <Card className="p-3.5">
          <p className="text-[11px] font-medium text-slate-500">Despesas</p>
          <p className="mt-1 text-lg font-bold tabular-nums text-rose-700">
            {formatBRL(totals.expense)}
          </p>
        </Card>
        <Card className="p-3.5">
          <p className="text-[11px] font-medium text-slate-500">Guardar / Retirar</p>
          <p className="mt-1 text-sm font-bold tabular-nums text-teal-700">
            +{formatBRL(totals.saved)} / -{formatBRL(totals.withdrawn)}
          </p>
        </Card>
        <Card className="col-span-2 p-3.5 sm:col-span-1">
          <p className="text-[11px] font-medium text-slate-500">Saldo Filtrado</p>
          <p
            className={cn(
              "mt-1 text-lg font-bold tabular-nums",
              totals.net >= 0 ? "text-slate-900" : "text-rose-700"
            )}
          >
            {formatBRL(totals.net)}
          </p>
        </Card>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-slate-600">
          <Filter className="h-3.5 w-3.5" />
          Filtros
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Buscar descrição ou observação..."
              className="w-full rounded-xl border border-slate-200 py-2 pr-3 pl-9 text-xs focus:border-teal-600 focus:outline-none"
            />
          </div>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            aria-label="Data inicial"
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-teal-600 focus:outline-none"
          />
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            aria-label="Data final"
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-teal-600 focus:outline-none"
          />
          <select
            value={filterCat}
            onChange={(e) => setFilterCat(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs focus:border-teal-600 focus:outline-none"
          >
            <option value="">Todas as categorias</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            value={filterPm}
            onChange={(e) => setFilterPm(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs focus:border-teal-600 focus:outline-none"
          >
            <option value="">Todas as formas</option>
            {paymentMethods.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        {(startDate || endDate || filterCat || filterPm || filterType || searchText) && (
          <div className="mt-2.5 flex items-center justify-between">
            <div className="flex gap-1.5">
              {(["", "INCOME", "EXPENSE", "SAVE", "WITHDRAW"] as const).map((t) => (
                <button
                  key={t || "ALL"}
                  type="button"
                  onClick={() => setFilterType(t)}
                  className={cn(
                    "rounded-lg px-2.5 py-1 text-[11px] font-medium",
                    filterType === t
                      ? "bg-teal-700 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  )}
                >
                  {t === ""
                    ? "Todos"
                    : t === "INCOME"
                      ? "Receitas"
                      : t === "EXPENSE"
                        ? "Despesas"
                        : t === "SAVE"
                          ? "Guardar"
                          : "Retirar"}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                setStartDate("");
                setEndDate("");
                setFilterCat("");
                setFilterPm("");
                setFilterType("");
                setSearchText("");
              }}
              className="text-xs font-medium text-teal-700 hover:underline"
            >
              Limpar filtros
            </button>
          </div>
        )}
      </Card>

      {/* Transactions List */}
      {loading ? (
        <LoadingBlock />
      ) : transactions.length === 0 ? (
        <EmptyState
          title="Nenhum lançamento encontrado"
          description="Registre seu primeiro lançamento diário ou ajuste os filtros acima."
          action={
            <button
              type="button"
              onClick={openNewModal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white"
            >
              <Plus className="h-4 w-4" />
              Registrar lançamento
            </button>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Data</th>
                  <th className="px-4 py-3">Descrição</th>
                  <th className="px-4 py-3">Tipo</th>
                  <th className="px-4 py-3">Categoria</th>
                  <th className="px-4 py-3">Pagamento</th>
                  <th className="px-4 py-3">Fatura / Comp.</th>
                  <th className="px-4 py-3 text-right">Valor</th>
                  <th className="px-4 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {transactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 text-xs tabular-nums text-slate-600">
                      {formatDateBR(tx.transactionDate)}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{tx.description}</p>
                      {tx.notes && <p className="text-xs text-slate-400">{tx.notes}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <TypeBadge type={tx.categoryType} />
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-slate-700">
                      {tx.categoryName}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{tx.paymentMethodName}</td>
                    <td className="px-4 py-3 text-xs tabular-nums text-slate-500">
                      {formatYearMonthSlash(tx.competenceYearMonth)}
                    </td>
                    <td
                      className={cn(
                        "px-4 py-3 text-right font-semibold tabular-nums",
                        tx.categoryType === "INCOME"
                          ? "text-emerald-700"
                          : tx.categoryType === "EXPENSE"
                            ? "text-rose-700"
                            : "text-teal-700"
                      )}
                    >
                      {formatBRL(tx.amount)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(tx)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                          title="Editar"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(tx.id)}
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

      {/* Modal Novo / Editar Lançamento */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Editar Lançamento" : "Novo Lançamento"}
        subtitle="O Tipo e a competência de fatura são calculados automaticamente."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Data *</label>
              <input
                type="date"
                required
                value={txDate}
                onChange={(e) => setTxDate(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Valor (R$) *</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0,00"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Descrição *</label>
            <input
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ex: Supermercado, Farmácia, Freelance..."
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-slate-700">Categoria *</label>
                {selectedCategory && <TypeBadge type={selectedCategory.type} />}
              </div>
              <select
                required
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              >
                <option value="">Selecione...</option>
                {activeCategories.map((c) => (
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
                {activePaymentMethods.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} {p.isCreditCard ? "(Cartão)" : ""}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {competencePreview && (
            <div className="rounded-xl bg-teal-50/70 px-3.5 py-2.5 text-xs text-teal-900">
              Competência calculada:{" "}
              <span className="font-bold">{formatYearMonthSlash(competencePreview)}</span>
              {selectedPm?.isCreditCard && selectedPm.closingDay && selectedPm.dueDay && (
                <span className="text-teal-700">
                  {" "}
                  (Cartão fecha dia {selectedPm.closingDay}, vence dia {selectedPm.dueDay})
                </span>
              )}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Observação (opcional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Detalhes adicionais..."
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-teal-700 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
            >
              {saving ? "Salvando..." : editingId ? "Salvar alterações" : "Registrar"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default function LancamentosPage() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <LancamentosContent />
    </Suspense>
  );
}
