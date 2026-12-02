"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Wallet,
  ShieldCheck,
  CreditCard,
  TrendingUp,
  Sparkles,
  Clock,
  Lock,
  CheckCircle2,
  Mail,
  User,
  KeyRound,
  AlertTriangle,
} from "lucide-react";

type ErrorTone = "error" | "pending" | "suspended";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loadDemo, setLoadDemo] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorTone, setErrorTone] = useState<ErrorTone>("error");
  const [pendingRequest, setPendingRequest] = useState<{
    name: string;
    email: string;
    message: string;
  } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setErrorTone("error");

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
        if (data.code === "ACCOUNT_PENDING") {
          setErrorTone("pending");
        } else if (data.code === "ACCOUNT_SUSPENDED" || data.code === "ACCOUNT_REJECTED") {
          setErrorTone("suspended");
        }
        throw new Error(data.error || "Não foi possível autenticar.");
      }

      if (data.pendingApproval) {
        setPendingRequest({
          name: data.user?.name || name,
          email: data.user?.email || email,
          message:
            data.message ||
            "Solicitação enviada! Aguarde a aprovação do SuperAdmin para entrar no sistema.",
        });
        setPassword("");
        return;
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
    <div className="flex min-h-screen flex-col bg-[#F4F7F9] lg:flex-row">
      {/* Left Hero */}
      <div className="relative flex flex-col justify-between overflow-hidden bg-gradient-to-br from-[#042F2E] via-[#064E3B] to-[#0F172A] p-8 text-white lg:w-[52%] lg:p-14">
        <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-teal-400/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-emerald-400/10 blur-3xl" />

        <div className="relative flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/15 bg-white/10 shadow-lg backdrop-blur-md">
            <Wallet className="h-6 w-6 text-emerald-300" />
          </div>
          <div>
            <p className="text-lg font-bold tracking-tight">Controle Financeiro Pro</p>
            <p className="text-xs font-medium text-emerald-200/80">
              Gestão Financeira Pessoal • Acesso Privado
            </p>
          </div>
        </div>

        <div className="relative my-10 space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3.5 py-1.5 text-xs font-semibold text-emerald-200">
            <Lock className="h-3.5 w-3.5" />
            Ambiente privado com aprovação pelo SuperAdmin
          </div>

          <h1 className="text-3xl font-bold leading-tight tracking-tight sm:text-4xl lg:text-[42px]">
            Suas finanças sob controle total, com privacidade absoluta.
          </h1>
          <p className="max-w-lg text-sm leading-relaxed text-emerald-100/80 sm:text-base">
            Cada usuário enxerga exclusivamente suas próprias receitas, despesas, faturas de cartão
            e reserva de emergência — em um painel moderno, rápido e sincronizado com o app Android.
          </p>

          <div className="grid grid-cols-1 gap-3.5 pt-2 sm:grid-cols-3">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-xs">
              <CreditCard className="h-5 w-5 text-emerald-300" />
              <p className="mt-2.5 text-xs font-bold">Ciclo de Cartões</p>
              <p className="mt-1 text-[11px] leading-relaxed text-emerald-100/75">
                Faturas automáticas por fechamento e vencimento real.
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-xs">
              <TrendingUp className="h-5 w-5 text-emerald-300" />
              <p className="mt-2.5 text-xs font-bold">Metas Inteligentes</p>
              <p className="mt-1 text-[11px] leading-relaxed text-emerald-100/75">
                Alertas automáticos de orçamento e modo Reserva Primeiro.
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-xs">
              <ShieldCheck className="h-5 w-5 text-emerald-300" />
              <p className="mt-2.5 text-xs font-bold">100% Isolado</p>
              <p className="mt-1 text-[11px] leading-relaxed text-emerald-100/75">
                Acesso liberado mediante aprovação e dados exclusivos da sua conta.
              </p>
            </div>
          </div>
        </div>

        <p className="relative text-xs text-emerald-200/60">
          Precisão decimal exata (R$) • Aprovação controlada por SuperAdmin • Web + App Android
        </p>
      </div>

      {/* Right Auth Form */}
      <div className="flex flex-1 items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md rounded-3xl border border-slate-200/80 bg-white p-7 shadow-xl shadow-slate-900/5 sm:p-9">
          {pendingRequest ? (
            <div className="space-y-5 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 ring-1 ring-amber-200">
                <Clock className="h-8 w-8" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-900">Solicitação Enviada!</h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {pendingRequest.message}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4 text-left text-xs text-slate-600">
                <p className="font-semibold text-slate-900">{pendingRequest.name}</p>
                <p className="mt-0.5 text-slate-500">{pendingRequest.email}</p>
                <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                  <Clock className="h-3 w-3" />
                  Status: Aguardando aprovação do SuperAdmin
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPendingRequest(null);
                  setMode("login");
                  setError(null);
                }}
                className="w-full rounded-2xl bg-gradient-to-r from-emerald-700 to-teal-700 py-3 text-sm font-semibold text-white shadow-sm transition hover:from-emerald-800 hover:to-teal-800"
              >
                Voltar para o login
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 rounded-2xl bg-slate-100/90 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    setError(null);
                  }}
                  className={`rounded-xl py-2.5 text-sm font-semibold transition ${
                    mode === "login"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-500 hover:text-slate-900"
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
                  className={`rounded-xl py-2.5 text-sm font-semibold transition ${
                    mode === "register"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  Solicitar cadastro
                </button>
              </div>

              <div className="mt-6">
                <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                  {mode === "login" ? "Bem-vindo de volta" : "Solicite seu acesso"}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {mode === "login"
                    ? "Acesse sua conta privada com seu e-mail e senha."
                    : "Preencha seus dados. Seu acesso será liberado assim que o SuperAdmin aprovar."}
                </p>
              </div>

              {error && (
                <div
                  className={`mt-4 flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-sm ${
                    errorTone === "pending"
                      ? "border-amber-200 bg-amber-50 text-amber-900"
                      : errorTone === "suspended"
                        ? "border-orange-200 bg-orange-50 text-orange-900"
                        : "border-rose-200 bg-rose-50 text-rose-700"
                  }`}
                >
                  {errorTone === "pending" ? (
                    <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  ) : (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  )}
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                {mode === "register" && (
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Nome completo
                    </label>
                    <div className="relative mt-1.5">
                      <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pr-3.5 pl-10 text-sm text-slate-900 transition focus:border-teal-600 focus:bg-white focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
                        placeholder="Seu nome completo"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    E-mail
                  </label>
                  <div className="relative mt-1.5">
                    <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pr-3.5 pl-10 text-sm text-slate-900 transition focus:border-teal-600 focus:bg-white focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
                      placeholder="voce@exemplo.com"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Senha
                  </label>
                  <div className="relative mt-1.5">
                    <KeyRound className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pr-3.5 pl-10 text-sm text-slate-900 transition focus:border-teal-600 focus:bg-white focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
                      placeholder="Mínimo 6 caracteres"
                    />
                  </div>
                </div>

                {mode === "register" && (
                  <>
                    <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl border border-teal-100 bg-teal-50/60 p-3.5">
                      <input
                        type="checkbox"
                        checked={loadDemo}
                        onChange={(e) => setLoadDemo(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                      />
                      <span className="text-xs text-slate-700">
                        <span className="inline-flex items-center gap-1 font-semibold text-teal-900">
                          <Sparkles className="h-3.5 w-3.5" /> Iniciar com dados de exemplo
                        </span>
                        <span className="mt-0.5 block text-slate-600">
                          Ao lançar seus dados reais, os exemplos são substituídos automaticamente.
                        </span>
                      </span>
                    </label>

                    <div className="flex items-start gap-2 rounded-2xl border border-slate-200/80 bg-slate-50 px-3.5 py-2.5 text-[11px] leading-relaxed text-slate-600">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
                      <span>
                        A primeira conta criada no sistema torna-se automaticamente{" "}
                        <strong className="text-slate-800">SuperAdmin</strong>. Os demais cadastros
                        ficam pendentes até a aprovação.
                      </span>
                    </div>
                  </>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-2xl bg-gradient-to-r from-emerald-700 to-teal-700 py-3 text-sm font-semibold text-white shadow-md shadow-teal-900/15 transition hover:from-emerald-800 hover:to-teal-800 disabled:opacity-60"
                >
                  {loading
                    ? "Processando..."
                    : mode === "login"
                      ? "Entrar na minha conta"
                      : "Enviar solicitação de cadastro"}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
