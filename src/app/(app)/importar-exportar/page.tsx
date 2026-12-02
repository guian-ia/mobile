"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Download, FileSpreadsheet, Upload } from "lucide-react";
import { Card } from "@/components/ui";
import { currentYearMonth, formatDateBR } from "@/lib/date";
import { formatBRL } from "@/lib/money";

interface PreviewRow {
  date: string;
  description: string;
  amount: number;
  suggestedDirection: "INCOME" | "EXPENSE";
  selected: boolean;
  categoryId: string;
}

interface CatOpt {
  id: string;
  name: string;
  type: string;
  active: boolean;
}

interface PmOpt {
  id: string;
  name: string;
  isCreditCard: boolean;
  active: boolean;
}

export default function ImportExportPage() {
  const [categories, setCategories] = useState<CatOpt[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PmOpt[]>([]);
  const [selectedPmId, setSelectedPmId] = useState("");
  const [rows, setRows] = useState<PreviewRow[]>([]);
  const [detectedFormat, setDetectedFormat] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [exportYear, setExportYear] = useState(() => new Date().getFullYear());
  const [exportYM, setExportYM] = useState(() => currentYearMonth());

  useEffect(() => {
    Promise.all([
      fetch("/api/categories").then((r) => r.json()),
      fetch("/api/payment-methods").then((r) => r.json()),
    ]).then(([cData, pData]) => {
      const cats: CatOpt[] = (cData.categories ?? []).filter((c: CatOpt) => c.active);
      const pms: PmOpt[] = (pData.paymentMethods ?? []).filter((p: PmOpt) => p.active);
      setCategories(cats);
      setPaymentMethods(pms);
      if (pms[0]) setSelectedPmId(pms[0].id);
    });
  }, []);

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    setMessage(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/import", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao ler arquivo.");

      const defaultExpCat =
        categories.find((c) => c.name === "Outros" && c.type === "EXPENSE")?.id ??
        categories.find((c) => c.type === "EXPENSE")?.id ??
        "";
      const defaultIncCat =
        categories.find((c) => c.type === "INCOME")?.id ?? defaultExpCat;

      setDetectedFormat(data.format);
      setRows(
        (data.rows ?? []).map((r: Omit<PreviewRow, "selected" | "categoryId">) => ({
          ...r,
          selected: true,
          categoryId: r.suggestedDirection === "INCOME" ? defaultIncCat : defaultExpCat,
        }))
      );
      if ((data.rows ?? []).length === 0) {
        setError("Nenhum lançamento reconhecido no arquivo. Verifique as colunas (Data, Descrição, Valor).");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao processar arquivo.");
    } finally {
      setUploading(false);
    }
  }

  async function handleCommitImport() {
    const toImport = rows.filter((r) => r.selected && r.categoryId);
    if (toImport.length === 0 || !selectedPmId) {
      setError("Selecione ao menos um item e a forma de pagamento.");
      return;
    }

    setImporting(true);
    setError(null);
    try {
      const res = await fetch("/api/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "commit",
          items: toImport.map((r) => ({
            date: r.date,
            description: r.description,
            amount: r.amount,
            categoryId: r.categoryId,
            paymentMethodId: selectedPmId,
          })),
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Erro ao importar.");
      setMessage(`${d.importedCount} lançamento(s) importado(s) com sucesso!`);
      setRows([]);
      setDetectedFormat(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao importar.");
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Importação e Exportação de Dados
        </h1>
        <p className="text-xs text-slate-500">
          Exporte relatórios e lançamentos para CSV/XLSX ou importe extratos bancários e faturas
          CSV/OFX
        </p>
      </div>

      {/* Export Section */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-teal-700" />
            <h2 className="text-base font-semibold text-slate-900">
              Exportar Lançamentos do Mês
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Inclui movimentações avulsas, recorrências e parcelas projetadas no mês escolhido.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <input
              type="month"
              value={`${Math.floor(exportYM / 100)}-${String(exportYM % 100).padStart(2, "0")}`}
              onChange={(e) => {
                const [y, m] = e.target.value.split("-").map(Number);
                if (y && m) setExportYM(y * 100 + m);
              }}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <a
              href={`/api/export?type=transactions&format=csv&yearMonth=${exportYM}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-4 w-4" />
              Baixar CSV
            </a>
            <a
              href={`/api/export?type=transactions&format=xlsx&yearMonth=${exportYM}`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800"
            >
              <Download className="h-4 w-4" />
              Baixar XLSX
            </a>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-sky-700" />
            <h2 className="text-base font-semibold text-slate-900">Exportar Relatório Anual</h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Planilha com matriz de 12 meses, detalhamento por categoria e evolução da reserva.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <input
              type="number"
              min="2000"
              max="2100"
              value={exportYear}
              onChange={(e) => setExportYear(Number(e.target.value) || new Date().getFullYear())}
              className="w-28 rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <a
              href={`/api/export?type=annual&format=csv&year=${exportYear}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-4 w-4" />
              Baixar CSV
            </a>
            <a
              href={`/api/export?type=annual&format=xlsx&year=${exportYear}`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800"
            >
              <Download className="h-4 w-4" />
              Baixar XLSX
            </a>
          </div>
        </Card>
      </div>

      {/* Import Section */}
      <Card className="p-5">
        <div className="flex items-center gap-2">
          <Upload className="h-5 w-5 text-teal-700" />
          <h2 className="text-base font-semibold text-slate-900">
            Importar Extrato Bancário ou Fatura (CSV / OFX)
          </h2>
        </div>
        <p className="mt-1 text-xs text-slate-500">
          Envie um arquivo <strong>.OFX</strong> (padrão bancos brasileiros) ou{" "}
          <strong>.CSV</strong> com colunas Data, Descrição e Valor. A regra de competência de
          cartão (RN01) será aplicada automaticamente conforme a forma de pagamento escolhida.
        </p>

        {message && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
            <CheckCircle2 className="h-4 w-4" />
            {message}
          </div>
        )}
        {error && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border-2 border-dashed border-teal-300 bg-teal-50/50 px-5 py-3 text-sm font-semibold text-teal-800 transition hover:bg-teal-50">
            <Upload className="h-4 w-4" />
            {uploading ? "Lendo arquivo..." : "Selecionar arquivo .CSV ou .OFX"}
            <input
              type="file"
              accept=".csv,.ofx,.txt"
              onChange={handleFileSelect}
              className="hidden"
            />
          </label>

          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-600">Forma de pagamento destino:</span>
            <select
              value={selectedPmId}
              onChange={(e) => setSelectedPmId(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium"
            >
              {paymentMethods.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} {p.isCreditCard ? "(Cartão)" : ""}
                </option>
              ))}
            </select>
          </div>
        </div>

        {rows.length > 0 && (
          <div className="mt-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-700">
                Pré-visualização ({detectedFormat}) — {rows.filter((r) => r.selected).length} de{" "}
                {rows.length} selecionado(s)
              </p>
              <button
                type="button"
                disabled={importing}
                onClick={handleCommitImport}
                className="rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                {importing ? "Importando..." : "Confirmar Importação"}
              </button>
            </div>

            <div className="max-h-96 overflow-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[640px] text-left text-xs">
                <thead className="sticky top-0 bg-slate-50 font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-3 py-2.5">Incluir</th>
                    <th className="px-3 py-2.5">Data</th>
                    <th className="px-3 py-2.5">Descrição</th>
                    <th className="px-3 py-2.5">Categoria</th>
                    <th className="px-3 py-2.5 text-right">Valor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((r, idx) => (
                    <tr key={idx}>
                      <td className="px-3 py-2">
                        <input
                          type="checkbox"
                          checked={r.selected}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setRows((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, selected: checked } : item
                              )
                            );
                          }}
                        />
                      </td>
                      <td className="px-3 py-2 tabular-nums text-slate-600">
                        {formatDateBR(r.date)}
                      </td>
                      <td className="px-3 py-2 font-medium text-slate-900">{r.description}</td>
                      <td className="px-3 py-2">
                        <select
                          value={r.categoryId}
                          onChange={(e) => {
                            const val = e.target.value;
                            setRows((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, categoryId: val } : item
                              )
                            );
                          }}
                          className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs"
                        >
                          {categories.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums text-slate-900">
                        {formatBRL(r.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
