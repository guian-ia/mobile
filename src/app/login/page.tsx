"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Wallet, ShieldCheck, CreditCard, TrendingUp, Sparkles } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loadDemo, setLoadDemo] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        mode === "login" ? { email, password } : { name, email, password, loadDemo };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Não foi possível autenticar.");
      }

      router.push("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro inesperado.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      {/* Left Hero */}
      <div className="flex flex-col justify-between bg-gradient-to-br from-teal-900 via-teal-800 to-slate-900 p-8 text-white lg:w-1/2 lg:p-14">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-xs">
            <Wallet className="h-6 w-6 text-teal-200" />
          </div>
          <div>
            <p className="text-lg font-bold tracking-tight">Controle Financeiro Pro</p>
            <p className="text-xs text-teal-200/80">Gestão Financeira Pessoal Completa</p>
          </div>
        </div>

        <div className="my-10 space-y-6">
          <h1 className="text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
            Clareza total sobre suas metas, faturas de cartão e reserva de emergência.
          </h1>
          <p className="max-w-lg text-sm leading-relaxed text-teal-100/85">
            Planejamento orçamentário por categoria, projeção automática de recorrências e
            parcelamentos, competência real de cartões por fechamento e relatórios anuais em um só
            lugar.
          </p>

          <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-3">
            <div className="rounded-xl border border-white/10 bg-white/5 p-3.5">
              <CreditCard className="h-5 w-5 text-teal-300" />
              <p className="mt-2 text-xs font-semibold">Ciclo de Cartões</p>
              <p className="mt-0.5 text-[11px] text-teal-100/75">
                Alocação automática por dia de fechamento e vencimento.
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-3.5">
              <TrendingUp className="h-5 w-5 text-teal-300" />
              <p className="mt-2 text-xs font-semibold">Metas & Alertas</p>
              <p className="mt-0.5 text-[11px] text-teal-100/75">
                Modos Contas primeiro ou Reserva primeiro com alerta de 85%.
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-3.5">
              <ShieldCheck className="h-5 w-5 text-teal-300" />
              <p className="mt-2 text-xs font-semibold">Reserva Dinâmica</p>
              <p className="mt-0.5 text-[11px] text-teal-100/75">
                Meta baseada na média dos últimos 3 meses e previsão de conclusão.
              </p>
            </div>
          </div>
        </div>

        <p className="text-xs text-teal-200/60">
          Precisão decimal exata (R$) • Dados isolados por conta • Exportação CSV/XLSX & Importação
          OFX/CSV
        </p>
      </div>

      {/* Right Auth Form */}
      <div className="flex flex-1 items-center justify-center bg-slate-50 p-6 sm:p-10">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError(null);
              }}
              className={`rounded-lg py-2 text-sm font-semibold transition ${
                mode === "login"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Entrar
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setError(null);
              }}
              className={`rounded-lg py-2 text-sm font-semibold transition ${
                mode === "register"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Criar conta
            </button>
          </div>

          <div className="mt-6">
            <h2 className="text-xl font-bold text-slate-900">
              {mode === "login" ? "Acesse sua conta" : "Crie sua conta gratuita"}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {mode === "login"
                ? "Informe seu e-mail e senha para gerenciar suas finanças."
                : "Sua conta já inicia com categorias e meios de pagamento padrão configurados."}
            </p>
          </div>

          {error && (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {mode === "register" && (
              <div>
                <label className="block text-sm font-medium text-slate-700">Nome completo</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
                  placeholder="Seu nome"
                />
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-slate-700">E-mail</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
                placeholder="voce@exemplo.com"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">Senha</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
                placeholder="Mínimo 6 caracteres"
              />
            </div>

            {mode === "register" && (
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-teal-100 bg-teal-50/60 p-3">
                <input
                  type="checkbox"
                  checked={loadDemo}
                  onChange={(e) => setLoadDemo(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                />
                <span className="text-xs text-slate-700">
                  <span className="inline-flex items-center gap-1 font-semibold text-teal-800">
                    <Sparkles className="h-3.5 w-3.5" /> Carregar dados de exemplo
                  </span>
                  <span className="mt-0.5 block text-slate-600">
                    Explore dashboards e gráficos imediatamente. Ao lançar seus dados reais, os
                    exemplos são descartados automaticamente.
                  </span>
                </span>
              </label>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-teal-700 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-teal-800 disabled:opacity-60"
            >
              {loading
                ? "Processando..."
                : mode === "login"
                  ? "Entrar na plataforma"
                  : "Criar conta e iniciar"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
