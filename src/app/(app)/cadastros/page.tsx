"use client";

import { useCallback, useEffect, useState } from "react";
import { Pencil, Plus, Power, Sparkles, Trash2 } from "lucide-react";
import { Card, LoadingBlock, Modal, TypeBadge, cn } from "@/components/ui";
import type { CategoryType, ExpenseNature } from "@/lib/types";
import { EXPENSE_NATURE_LABELS } from "@/lib/types";

interface CategoryItem {
  id: string;
  name: string;
  type: CategoryType;
  expenseNature: ExpenseNature | null;
  defaultWeightPct: number;
  color: string;
  active: boolean;
}

interface PaymentMethodItem {
  id: string;
  name: string;
  isCreditCard: boolean;
  closingDay: number | null;
  dueDay: number | null;
  active: boolean;
}

export default function CadastrosPage() {
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Category modal
  const [catModal, setCatModal] = useState(false);
  const [editCatId, setEditCatId] = useState<string | null>(null);
  const [catName, setCatName] = useState("");
  const [catType, setCatType] = useState<CategoryType>("EXPENSE");
  const [catNature, setCatNature] = useState<ExpenseNature>("VARIABLE");
  const [catWeight, setCatWeight] = useState("5");
  const [catColor, setCatColor] = useState("#0f766e");
  const [catError, setCatError] = useState<string | null>(null);

  // Payment method modal (non-card)
  const [pmModal, setPmModal] = useState(false);
  const [editPmId, setEditPmId] = useState<string | null>(null);
  const [pmName, setPmName] = useState("");
  const [pmError, setPmError] = useState<string | null>(null);

  const [demoLoading, setDemoLoading] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [cRes, pRes] = await Promise.all([
        fetch("/api/categories", { cache: "no-store" }),
        fetch("/api/payment-methods", { cache: "no-store" }),
      ]);
      if (cRes.ok) setCategories((await cRes.json()).categories);
      if (pRes.ok) setPaymentMethods((await pRes.json()).paymentMethods);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  function openNewCat() {
    setEditCatId(null);
    setCatName("");
    setCatType("EXPENSE");
    setCatNature("VARIABLE");
    setCatWeight("5");
    setCatColor("#0f766e");
    setCatError(null);
    setCatModal(true);
  }

  function openEditCat(c: CategoryItem) {
    setEditCatId(c.id);
    setCatName(c.name);
    setCatType(c.type);
    setCatNature(c.expenseNature ?? "VARIABLE");
    setCatWeight(String(c.defaultWeightPct));
    setCatColor(c.color);
    setCatError(null);
    setCatModal(true);
  }

  async function saveCat(e: React.FormEvent) {
    e.preventDefault();
    setCatError(null);
    const url = editCatId ? `/api/categories/${editCatId}` : "/api/categories";
    const method = editCatId ? "PATCH" : "POST";
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: catName.trim(),
        type: catType,
        expenseNature: catType === "INCOME" || catType === "EXPENSE" ? catNature : null,
        defaultWeightPct: catType === "EXPENSE" ? Number(catWeight) || 0 : 0,
        color: catColor,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setCatError(d.error || "Erro ao salvar categoria.");
      return;
    }
    setCatModal(false);
    await loadAll();
  }

  async function toggleCatActive(c: CategoryItem) {
    await fetch(`/api/categories/${c.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !c.active }),
    });
    await loadAll();
  }

  function openNewPm() {
    setEditPmId(null);
    setPmName("");
    setPmError(null);
    setPmModal(true);
  }

  function openEditPm(p: PaymentMethodItem) {
    setEditPmId(p.id);
    setPmName(p.name);
    setPmError(null);
    setPmModal(true);
  }

  async function savePm(e: React.FormEvent) {
    e.preventDefault();
    setPmError(null);
    const url = editPmId ? `/api/payment-methods/${editPmId}` : "/api/payment-methods";
    const method = editPmId ? "PATCH" : "POST";
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: pmName.trim(),
        isCreditCard: false,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setPmError(d.error || "Erro ao salvar meio de pagamento.");
      return;
    }
    setPmModal(false);
    await loadAll();
  }

  async function togglePmActive(p: PaymentMethodItem) {
    await fetch(`/api/payment-methods/${p.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !p.active }),
    });
    await loadAll();
  }

  async function handleDemoAction(action: "load" | "clear") {
    setDemoLoading(true);
    try {
      await fetch("/api/demo", { method: action === "load" ? "POST" : "DELETE" });
      await loadAll();
    } finally {
      setDemoLoading(false);
    }
  }

  if (loading) return <LoadingBlock />;

  const cashMethods = paymentMethods.filter((p) => !p.isCreditCard);
  const totalWeights = categories
    .filter((c) => c.type === "EXPENSE" && c.active)
    .reduce((acc, c) => acc + c.defaultWeightPct, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Categorias e Meios de Pagamento
        </h1>
        <p className="text-xs text-slate-500">
          Personalize categorias (Receita, Despesa, Guardar, Retirar), pesos sugeridos e meios à
          vista
        </p>
      </div>

      {/* Categories Section */}
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-2 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Categorias Financeiras</h2>
            <p className="text-xs text-slate-500">
              Soma dos pesos das despesas ativas: <strong>{totalWeights.toFixed(0)}%</strong>{" "}
              (padrão sugerido: 90%, deixando 10% para reserva)
            </p>
          </div>
          <button
            type="button"
            onClick={openNewCat}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800"
          >
            <Plus className="h-4 w-4" />
            Nova Categoria
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Categoria</th>
                <th className="px-4 py-3">Tipo</th>
                <th className="px-4 py-3">Previsibilidade</th>
                <th className="px-4 py-3 text-right">Peso Orçamento</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-5 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {categories.map((c) => (
                <tr key={c.id} className={cn("hover:bg-slate-50/70", !c.active && "opacity-55")}>
                  <td className="px-5 py-3 font-medium text-slate-900">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-3 w-3 rounded-full"
                        style={{ backgroundColor: c.color }}
                      />
                      <span>{c.name}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <TypeBadge type={c.type} />
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {c.expenseNature ? EXPENSE_NATURE_LABELS[c.expenseNature] : "—"}
                  </td>
                  <td className="px-4 py-3 text-right text-xs tabular-nums text-slate-700">
                    {c.type === "EXPENSE" ? `${c.defaultWeightPct}%` : "—"}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[11px] font-medium",
                        c.active
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-500"
                      )}
                    >
                      {c.active ? "Ativa" : "Inativa"}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditCat(c)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                        title="Editar"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleCatActive(c)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                        title={c.active ? "Desativar" : "Reativar"}
                      >
                        <Power className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Non-Card Payment Methods */}
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-2 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Meios de Pagamento à Vista / Bancários
            </h2>
            <p className="text-xs text-slate-500">
              Para cadastrar cartões de crédito com ciclo de fechamento, acesse a aba Cartões.
            </p>
          </div>
          <button
            type="button"
            onClick={openNewPm}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800"
          >
            <Plus className="h-4 w-4" />
            Novo Meio
          </button>
        </div>

        <div className="divide-y divide-slate-100">
          {cashMethods.map((p) => (
            <div
              key={p.id}
              className={cn(
                "flex items-center justify-between px-5 py-3",
                !p.active && "opacity-55"
              )}
            >
              <div>
                <p className="text-sm font-medium text-slate-900">{p.name}</p>
                <p className="text-xs text-slate-500">{p.active ? "Ativo" : "Desativado"}</p>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => openEditPm(p)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => togglePmActive(p)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <Power className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* RN03 Demo Data Management */}
      <Card className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
            <Sparkles className="h-4 w-4 text-amber-500" />
            Dados de Demonstração (RN03)
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Carregue dados fictícios para testar relatórios ou remova todos os registros de exemplo.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={demoLoading}
            onClick={() => handleDemoAction("load")}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Carregar exemplos
          </button>
          <button
            type="button"
            disabled={demoLoading}
            onClick={() => handleDemoAction("clear")}
            className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Limpar exemplos
          </button>
        </div>
      </Card>

      {/* Modal Categoria */}
      <Modal
        open={catModal}
        onClose={() => setCatModal(false)}
        title={editCatId ? "Editar Categoria" : "Nova Categoria"}
      >
        <form onSubmit={saveCat} className="space-y-4">
          {catError && (
            <div className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{catError}</div>
          )}
          <div>
            <label className="block text-xs font-semibold text-slate-700">Nome *</label>
            <input
              type="text"
              required
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Tipo *</label>
              <select
                value={catType}
                onChange={(e) => setCatType(e.target.value as CategoryType)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="EXPENSE">Despesa</option>
                <option value="INCOME">Receita</option>
                <option value="SAVE">Guardar (Reserva)</option>
                <option value="WITHDRAW">Retirar (Reserva)</option>
              </select>
            </div>
            {(catType === "INCOME" || catType === "EXPENSE") && (
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Previsibilidade *
                </label>
                <select
                  value={catNature}
                  onChange={(e) => setCatNature(e.target.value as ExpenseNature)}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="FIXED">Fixa</option>
                  <option value="VARIABLE">Variável</option>
                </select>
              </div>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            {catType === "EXPENSE" && (
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Peso sugerido (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.5"
                  value={catWeight}
                  onChange={(e) => setCatWeight(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-slate-700">Cor</label>
              <input
                type="color"
                value={catColor}
                onChange={(e) => setCatColor(e.target.value)}
                className="mt-1 h-10 w-full cursor-pointer rounded-xl border border-slate-300 p-1"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCatModal(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm text-slate-600"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-teal-700 px-5 py-2 text-sm font-semibold text-white"
            >
              Salvar
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Meio de Pagamento */}
      <Modal
        open={pmModal}
        onClose={() => setPmModal(false)}
        title={editPmId ? "Editar Meio de Pagamento" : "Novo Meio de Pagamento"}
      >
        <form onSubmit={savePm} className="space-y-4">
          {pmError && (
            <div className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{pmError}</div>
          )}
          <div>
            <label className="block text-xs font-semibold text-slate-700">Nome *</label>
            <input
              type="text"
              required
              value={pmName}
              onChange={(e) => setPmName(e.target.value)}
              placeholder="Ex: Conta Corrente, Vale Alimentação"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPmModal(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm text-slate-600"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-teal-700 px-5 py-2 text-sm font-semibold text-white"
            >
              Salvar
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
