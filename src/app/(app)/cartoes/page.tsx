"use client";

import { useCallback, useEffect, useState } from "react";
import { CreditCard, Pencil, Plus, Trash2 } from "lucide-react";
import { MonthSelector } from "@/components/month-selector";
import { Card, EmptyState, LoadingBlock, Modal } from "@/components/ui";
import { currentYearMonth, formatDateBR, formatYearMonthSlash } from "@/lib/date";
import { formatBRL } from "@/lib/money";
import type { CreditCardInvoiceSummary, MonthlyDashboardData } from "@/lib/types";

interface PaymentMethod {
  id: string;
  name: string;
  isCreditCard: boolean;
  closingDay: number | null;
  dueDay: number | null;
  active: boolean;
}

export default function CartoesPage() {
  const [yearMonth, setYearMonth] = useState<number>(() => currentYearMonth());
  const [cards, setCards] = useState<PaymentMethod[]>([]);
  const [invoices, setInvoices] = useState<CreditCardInvoiceSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [closingDay, setClosingDay] = useState("25");
  const [dueDay, setDueDay] = useState("5");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async (ym: number) => {
    setLoading(true);
    try {
      const [pmRes, dashRes] = await Promise.all([
        fetch("/api/payment-methods", { cache: "no-store" }),
        fetch(`/api/dashboard?yearMonth=${ym}`, { cache: "no-store" }),
      ]);
      if (pmRes.ok) {
        const pms: PaymentMethod[] = (await pmRes.json()).paymentMethods;
        setCards(pms.filter((p) => p.isCreditCard));
      }
      if (dashRes.ok) {
        const dash: MonthlyDashboardData = await dashRes.json();
        setInvoices(dash.creditCardInvoices);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData(yearMonth);
  }, [yearMonth, loadData]);

  function openNew() {
    setEditingId(null);
    setName("");
    setClosingDay("25");
    setDueDay("5");
    setError(null);
    setModalOpen(true);
  }

  function openEdit(c: PaymentMethod) {
    setEditingId(c.id);
    setName(c.name);
    setClosingDay(c.closingDay ? String(c.closingDay) : "");
    setDueDay(c.dueDay ? String(c.dueDay) : "");
    setError(null);
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const url = editingId ? `/api/payment-methods/${editingId}` : "/api/payment-methods";
      const method = editingId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          isCreditCard: true,
          closingDay: closingDay ? Number(closingDay) : null,
          dueDay: dueDay ? Number(dueDay) : null,
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Erro ao salvar cartão.");
      setModalOpen(false);
      await loadData(yearMonth);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Remover ou desativar este cartão?")) return;
    await fetch(`/api/payment-methods/${id}`, { method: "DELETE" });
    await loadData(yearMonth);
  }

  const totalAllInvoices = invoices.reduce((acc, i) => acc + i.totalAmount, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Cartões de Crédito e Faturas
          </h1>
          <p className="text-xs text-slate-500">
            Consolidado por mês de competência (vencimento), aplicando a regra de fechamento RN01
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <MonthSelector yearMonth={yearMonth} onChange={setYearMonth} />
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-teal-800"
          >
            <Plus className="h-4 w-4" />
            Novo Cartão
          </button>
        </div>
      </div>

      <Card className="flex flex-col justify-between gap-2 bg-gradient-to-r from-slate-900 to-teal-900 p-5 text-white sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-medium text-teal-200">
            Total consolidado das faturas em {formatYearMonthSlash(yearMonth)}
          </p>
          <p className="mt-1 text-3xl font-bold tabular-nums">{formatBRL(totalAllInvoices)}</p>
        </div>
        <p className="text-xs text-teal-100/80">
          {cards.filter((c) => c.active).length} cartão(ões) ativo(s)
        </p>
      </Card>

      {loading ? (
        <LoadingBlock />
      ) : cards.length === 0 ? (
        <EmptyState
          title="Nenhum cartão de crédito cadastrado"
          description="Cadastre seus cartões informando dia de fechamento e dia de vencimento para projeção automática das faturas."
          action={
            <button
              type="button"
              onClick={openNew}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white"
            >
              <CreditCard className="h-4 w-4" />
              Cadastrar cartão
            </button>
          }
        />
      ) : (
        <div className="space-y-4">
          {cards.map((card) => {
            const invoice = invoices.find((i) => i.paymentMethodId === card.id);
            return (
              <Card key={card.id} className="overflow-hidden">
                <div className="flex flex-col gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-700 text-white">
                      <CreditCard className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-slate-900">{card.name}</h2>
                      <p className="text-xs text-slate-500">
                        {card.closingDay && card.dueDay
                          ? `Fecha dia ${card.closingDay} • Vence dia ${card.dueDay}`
                          : "Sem fechamento configurado (usa mês da compra)"}
                        {invoice ? ` • Vencimento: ${formatDateBR(invoice.dueDate)}` : ""}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <p className="text-[11px] text-slate-500">
                        Fatura {formatYearMonthSlash(yearMonth)}
                      </p>
                      <p className="text-xl font-bold tabular-nums text-slate-900">
                        {formatBRL(invoice?.totalAmount ?? 0)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(card)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-white hover:text-slate-700"
                        title="Editar cartão"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(card.id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        title="Remover cartão"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>

                {invoice && invoice.items.length > 0 ? (
                  <div className="divide-y divide-slate-100">
                    {invoice.items.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between px-5 py-3 text-sm"
                      >
                        <div>
                          <p className="font-medium text-slate-800">{item.description}</p>
                          <p className="text-xs text-slate-500">
                            {formatDateBR(item.transactionDate)} • {item.categoryName} •{" "}
                            {item.originType === "MANUAL"
                              ? "Avulso"
                              : item.originType === "RECURRING"
                                ? "Fixo"
                                : "Parcelado"}
                          </p>
                        </div>
                        <p className="font-semibold tabular-nums text-slate-900">
                          {formatBRL(item.amount)}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="px-5 py-4 text-xs text-slate-500">
                    Nenhum lançamento nesta fatura para {formatYearMonthSlash(yearMonth)}.
                  </p>
                )}
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Editar Cartão de Crédito" : "Novo Cartão de Crédito"}
        subtitle="Compras no dia do fechamento ou depois entram automaticamente na próxima fatura."
      >
        <form onSubmit={handleSave} className="space-y-4">
          {error && (
            <div className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">{error}</div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700">Nome do cartão *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Nubank Ultravioleta, Itaú Visa"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Dia de Fechamento (1–31)
              </label>
              <input
                type="number"
                min="1"
                max="31"
                value={closingDay}
                onChange={(e) => setClosingDay(e.target.value)}
                placeholder="Ex: 25"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Dia de Vencimento (1–31)
              </label>
              <input
                type="number"
                min="1"
                max="31"
                value={dueDay}
                onChange={(e) => setDueDay(e.target.value)}
                placeholder="Ex: 5"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>

          <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
            <strong>Regra RN01:</strong> Se o vencimento for menor ou igual ao fechamento (ex.:
            fecha dia 25 e vence dia 5), a fatura vence no mês seguinte ao ciclo. Compras feitas no
            dia do fechamento ou depois entram no ciclo posterior.
          </p>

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
              {saving ? "Salvando..." : "Salvar cartão"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
