"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, Clock, Layers, Pencil, Plus, Trash2 } from "lucide-react";
import { Card, EmptyState, LoadingBlock, Modal, cn } from "@/components/ui";
import { formatDateBR, formatYearMonthSlash, toIsoDateString } from "@/lib/date";
import { calculateCreditCardCompetence } from "@/lib/finance-engine";
import { formatBRL } from "@/lib/money";
import type { InstallmentComputed } from "@/lib/types";

interface CategoryOpt {
  id: string;
  name: string;
  type: string;
  active: boolean;
}

interface PmOpt {
  id: string;
  name: string;
  isCreditCard: boolean;
  closingDay: number | null;
  dueDay: number | null;
  active: boolean;
}

export default function ParcelamentosPage() {
  const [contracts, setContracts] = useState<InstallmentComputed[]>([]);
  const [summary, setSummary] = useState({
    totalContracts: 0,
    activeCount: 0,
    paidOffCount: 0,
    totalRemainingBalance: 0,
  });
  const [categories, setCategories] = useState<CategoryOpt[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PmOpt[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [contractName, setContractName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [paymentMethodId, setPaymentMethodId] = useState("");
  const [installmentAmount, setInstallmentAmount] = useState("");
  const [totalInstallments, setTotalInstallments] = useState("10");
  const [paidInitial, setPaidInitial] = useState("0");
  const [referenceDate, setReferenceDate] = useState(() => toIsoDateString(new Date()));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [iRes, cRes, pRes] = await Promise.all([
        fetch("/api/installments", { cache: "no-store" }),
        fetch("/api/categories", { cache: "no-store" }),
        fetch("/api/payment-methods", { cache: "no-store" }),
      ]);
      if (iRes.ok) {
        const d = await iRes.json();
        setContracts(d.contracts);
        setSummary(d.summary);
      }
      if (cRes.ok) setCategories((await cRes.json()).categories);
      if (pRes.ok) setPaymentMethods((await pRes.json()).paymentMethods);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const selectedPm = paymentMethods.find((p) => p.id === paymentMethodId);
  const firstCompPreview = useMemo(() => {
    if (!referenceDate || !selectedPm) return null;
    try {
      return calculateCreditCardCompetence(referenceDate, selectedPm);
    } catch {
      return null;
    }
  }, [referenceDate, selectedPm]);

  function openNew() {
    setEditingId(null);
    setContractName("");
    setCategoryId(categories.find((c) => c.type === "EXPENSE" && c.active)?.id ?? "");
    setPaymentMethodId(
      paymentMethods.find((p) => p.isCreditCard && p.active)?.id ??
        paymentMethods.find((p) => p.active)?.id ??
        ""
    );
    setInstallmentAmount("");
    setTotalInstallments("10");
    setPaidInitial("0");
    setReferenceDate(toIsoDateString(new Date()));
    setError(null);
    setModalOpen(true);
  }

  function openEdit(c: InstallmentComputed) {
    setEditingId(c.id);
    setContractName(c.contractName);
    setCategoryId(c.categoryId);
    setPaymentMethodId(c.paymentMethodId);
    setInstallmentAmount(String(c.installmentAmount));
    setTotalInstallments(String(c.totalInstallments));
    setPaidInitial(String(c.paidInstallmentsInitial));
    setReferenceDate(c.referenceDate);
    setError(null);
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const url = editingId ? `/api/installments/${editingId}` : "/api/installments";
      const method = editingId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contractName: contractName.trim(),
          categoryId,
          paymentMethodId,
          installmentAmount: Number(installmentAmount.replace(",", ".")),
          totalInstallments: Number(totalInstallments),
          paidInstallmentsInitial: Number(paidInitial) || 0,
          referenceDate,
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Erro ao salvar parcelamento.");
      setModalOpen(false);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Deseja remover este parcelamento?")) return;
    await fetch(`/api/installments/${id}`, { method: "DELETE" });
    await loadAll();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Parcelamentos e Financiamentos
          </h1>
          <p className="text-xs text-slate-500">
            Cada parcela mensal abate automaticamente o limite da categoria nos meses futuros e
            compõe a fatura do cartão.
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-teal-800"
        >
          <Plus className="h-4 w-4" />
          Novo Parcelamento
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="p-4">
          <p className="text-xs font-medium text-slate-500">Saldo Devedor Total</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-rose-700">
            {formatBRL(summary.totalRemainingBalance)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-slate-500">Contratos em Andamento</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">
            {summary.activeCount}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-slate-500">Contratos Quitados</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-emerald-700">
            {summary.paidOffCount}
          </p>
        </Card>
      </div>

      {loading ? (
        <LoadingBlock />
      ) : contracts.length === 0 ? (
        <EmptyState
          title="Nenhum parcelamento cadastrado"
          description="Cadastre compras parceladas no cartão ou financiamentos para acompanhar saldo devedor, quitação e impacto no orçamento."
          action={
            <button
              type="button"
              onClick={openNew}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white"
            >
              <Layers className="h-4 w-4" />
              Cadastrar parcelamento
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {contracts.map((c) => {
            const pct = Math.round((c.paidCount / c.totalInstallments) * 100);
            return (
              <Card key={c.id} className="p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-semibold text-slate-900">{c.contractName}</h3>
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                          c.status === "QUITADO"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-sky-50 text-sky-700"
                        )}
                      >
                        {c.status === "QUITADO" ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : (
                          <Clock className="h-3 w-3" />
                        )}
                        {c.status === "QUITADO" ? "Quitado" : "Em andamento"}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {c.categoryName} • {c.paymentMethodName} • 1ª parcela em{" "}
                      {formatYearMonthSlash(c.firstCompetenceYearMonth)}
                    </p>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(c)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(c.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Progress */}
                <div className="mt-4">
                  <div className="flex justify-between text-xs text-slate-600">
                    <span>
                      Pagas: <strong>{c.paidCount}</strong> de {c.totalInstallments} (restam{" "}
                      {c.remainingCount})
                    </span>
                    <span className="font-semibold tabular-nums">{pct}%</span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className={cn(
                        "h-full rounded-full",
                        c.status === "QUITADO" ? "bg-emerald-600" : "bg-teal-600"
                      )}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3 text-xs sm:grid-cols-4">
                  <div>
                    <p className="text-slate-500">Parcela</p>
                    <p className="mt-0.5 font-bold tabular-nums text-slate-900">
                      {formatBRL(c.installmentAmount)}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Saldo Devedor</p>
                    <p className="mt-0.5 font-bold tabular-nums text-rose-700">
                      {formatBRL(c.remainingBalance)}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Próxima Parcela</p>
                    <p className="mt-0.5 font-semibold text-slate-800">
                      {c.nextInstallmentLabel
                        ? `${c.nextInstallmentLabel} (${formatDateBR(c.nextDueDate!)})`
                        : "Quitado"}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Previsão Quitação</p>
                    <p className="mt-0.5 font-semibold tabular-nums text-slate-800">
                      {formatDateBR(c.payoffDate)}
                    </p>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Editar Parcelamento" : "Novo Parcelamento / Financiamento"}
        subtitle="Aplica automaticamente a regra de fechamento para cartões de crédito."
      >
        <form onSubmit={handleSave} className="space-y-4">
          {error && (
            <div className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">{error}</div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Nome do contrato / compra *
            </label>
            <input
              type="text"
              required
              value={contractName}
              onChange={(e) => setContractName(e.target.value)}
              placeholder="Ex: Notebook, Geladeira, Financiamento Veículo"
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
                  .filter((c) => c.type === "EXPENSE" && c.active)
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
                      {p.name} {p.isCreditCard ? "(Cartão)" : ""}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Valor da parcela (R$) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={installmentAmount}
                onChange={(e) => setInstallmentAmount(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Total parcelas *
              </label>
              <input
                type="number"
                min="2"
                max="480"
                required
                value={totalInstallments}
                onChange={(e) => setTotalInstallments(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Já pagas (opcional)
              </label>
              <input
                type="number"
                min="0"
                value={paidInitial}
                onChange={(e) => setPaidInitial(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              {selectedPm?.isCreditCard
                ? "Data da compra no cartão *"
                : "Data do 1º vencimento *"}
            </label>
            <input
              type="date"
              required
              value={referenceDate}
              onChange={(e) => setReferenceDate(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          {firstCompPreview && (
            <div className="rounded-xl bg-teal-50/70 px-3.5 py-2.5 text-xs text-teal-900">
              1ª parcela entra em:{" "}
              <strong>{formatYearMonthSlash(firstCompPreview)}</strong>
              {Number(installmentAmount) > 0 && Number(totalInstallments) > 0 && (
                <span>
                  {" "}
                  • Valor total:{" "}
                  <strong>
                    {formatBRL(Number(installmentAmount) * Number(totalInstallments))}
                  </strong>
                </span>
              )}
            </div>
          )}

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
              {saving ? "Salvando..." : "Salvar contrato"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
