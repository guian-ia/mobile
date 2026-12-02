"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  Lock,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserX,
  Users,
  XCircle,
} from "lucide-react";
import { Card, LoadingBlock, cn } from "@/components/ui";

interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  role: "USER" | "SUPER_ADMIN";
  status: "PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED";
  createdAt: string;
  approvedAt: string | null;
}

interface AdminCounts {
  total: number;
  pending: number;
  approved: number;
  rejected: number;
  suspended: number;
}

type FilterStatus = "ALL" | "PENDING" | "APPROVED" | "SUSPENDED" | "REJECTED";

const STATUS_META: Record<
  AdminUserRow["status"],
  { label: string; badgeClass: string; icon: React.ComponentType<{ className?: string }> }
> = {
  PENDING: {
    label: "Pendente",
    badgeClass: "bg-amber-50 text-amber-800 ring-amber-600/25",
    icon: Clock,
  },
  APPROVED: {
    label: "Aprovado",
    badgeClass: "bg-emerald-50 text-emerald-700 ring-emerald-600/25",
    icon: CheckCircle2,
  },
  SUSPENDED: {
    label: "Suspenso",
    badgeClass: "bg-orange-50 text-orange-800 ring-orange-600/25",
    icon: Lock,
  },
  REJECTED: {
    label: "Recusado",
    badgeClass: "bg-rose-50 text-rose-700 ring-rose-600/25",
    icon: XCircle,
  },
};

function formatDateTimeBR(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return d.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function SuperAdminPage() {
  const router = useRouter();
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [counts, setCounts] = useState<AdminCounts>({
    total: 0,
    pending: 0,
    approved: 0,
    rejected: 0,
    suspended: 0,
  });
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterStatus>("ALL");
  const [search, setSearch] = useState("");
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [meRes, usersRes] = await Promise.all([
        fetch("/api/auth/me", { cache: "no-store" }),
        fetch("/api/admin/users", { cache: "no-store" }),
      ]);

      if (usersRes.status === 403 || usersRes.status === 401) {
        router.replace("/");
        return;
      }

      if (meRes.ok) {
        const meData = await meRes.json();
        setCurrentUserId(meData.user?.userId ?? null);
      }

      if (usersRes.ok) {
        const data = await usersRes.json();
        setUsers(data.users ?? []);
        setCounts(
          data.counts ?? { total: 0, pending: 0, approved: 0, rejected: 0, suspended: 0 }
        );
      }
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (filter !== "ALL" && u.status !== filter) return false;
      if (!q) return true;
      return u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
    });
  }, [users, filter, search]);

  async function updateStatus(userId: string, status: AdminUserRow["status"], label: string) {
    setBusyId(userId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/users/${userId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Não foi possível atualizar o status.");
      }
      setFeedback({ type: "ok", text: `Usuário ${label} com sucesso.` });
      await loadData();
      router.refresh();
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erro ao atualizar usuário.",
      });
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(target: AdminUserRow) {
    if (!window.confirm(`Excluir permanentemente a conta de ${target.name} (${target.email})?`)) {
      return;
    }
    setBusyId(target.id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/users/${target.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Erro ao excluir usuário.");
      }
      setFeedback({ type: "ok", text: `Conta de ${target.name} removida.` });
      await loadData();
      router.refresh();
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erro ao remover usuário.",
      });
    } finally {
      setBusyId(null);
    }
  }

  if (loading && users.length === 0) {
    return <LoadingBlock text="Carregando fila de aprovações..." />;
  }

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#042F2E] via-[#064E3B] to-[#0F172A] p-6 text-white shadow-lg sm:p-8">
        <div className="pointer-events-none absolute -top-16 -right-16 h-56 w-56 rounded-full bg-amber-400/15 blur-3xl" />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/30 bg-amber-400/15 px-3 py-1 text-xs font-bold text-amber-200">
              <ShieldAlert className="h-3.5 w-3.5" />
              Área Exclusiva do SuperAdmin
            </div>
            <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
              Aprovação de Usuários e Acessos
            </h1>
            <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-emerald-100/80 sm:text-sm">
              Aprove novas solicitações de cadastro para liberar o acesso ao sistema. Por
              privacidade, cada usuário visualiza somente suas próprias finanças — este painel exibe
              apenas dados cadastrais e status de acesso.
            </p>
          </div>
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur-xs transition hover:bg-white/20 disabled:opacity-60"
          >
            <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
            Atualizar fila
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
        <button
          type="button"
          onClick={() => setFilter("PENDING")}
          className={cn(
            "rounded-2xl border p-4 text-left transition",
            filter === "PENDING"
              ? "border-amber-400 bg-amber-50/90 shadow-sm"
              : "border-slate-200/80 bg-white hover:border-amber-300"
          )}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-amber-800">Pendentes</span>
            <Clock className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-3xl font-bold tabular-nums text-amber-900">{counts.pending}</p>
          <p className="mt-0.5 text-[11px] text-amber-700/80">Aguardando sua liberação</p>
        </button>

        <button
          type="button"
          onClick={() => setFilter("APPROVED")}
          className={cn(
            "rounded-2xl border p-4 text-left transition",
            filter === "APPROVED"
              ? "border-emerald-400 bg-emerald-50/90 shadow-sm"
              : "border-slate-200/80 bg-white hover:border-emerald-300"
          )}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-800">Aprovados</span>
            <UserCheck className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-3xl font-bold tabular-nums text-emerald-900">
            {counts.approved}
          </p>
          <p className="mt-0.5 text-[11px] text-emerald-700/80">Com acesso ativo</p>
        </button>

        <button
          type="button"
          onClick={() => setFilter("SUSPENDED")}
          className={cn(
            "rounded-2xl border p-4 text-left transition",
            filter === "SUSPENDED"
              ? "border-orange-400 bg-orange-50/90 shadow-sm"
              : "border-slate-200/80 bg-white hover:border-orange-300"
          )}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-orange-800">Suspensos</span>
            <Lock className="h-4 w-4 text-orange-600" />
          </div>
          <p className="mt-2 text-3xl font-bold tabular-nums text-orange-900">
            {counts.suspended}
          </p>
          <p className="mt-0.5 text-[11px] text-orange-700/80">Acesso bloqueado</p>
        </button>

        <button
          type="button"
          onClick={() => setFilter("ALL")}
          className={cn(
            "rounded-2xl border p-4 text-left transition",
            filter === "ALL"
              ? "border-teal-400 bg-teal-50/90 shadow-sm"
              : "border-slate-200/80 bg-white hover:border-teal-300"
          )}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600">Total de Contas</span>
            <Users className="h-4 w-4 text-teal-700" />
          </div>
          <p className="mt-2 text-3xl font-bold tabular-nums text-slate-900">{counts.total}</p>
          <p className="mt-0.5 text-[11px] text-slate-500">Recusados: {counts.rejected}</p>
        </button>
      </div>

      {feedback && (
        <div
          className={cn(
            "rounded-2xl border px-4 py-3 text-sm font-medium",
            feedback.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-700"
          )}
        >
          {feedback.text}
        </div>
      )}

      {/* Filters & Search */}
      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { key: "ALL", label: `Todos (${counts.total})` },
                { key: "PENDING", label: `Pendentes (${counts.pending})` },
                { key: "APPROVED", label: `Aprovados (${counts.approved})` },
                { key: "SUSPENDED", label: `Suspensos (${counts.suspended})` },
                { key: "REJECTED", label: `Recusados (${counts.rejected})` },
              ] as Array<{ key: FilterStatus; label: string }>
            ).map((pill) => (
              <button
                key={pill.key}
                type="button"
                onClick={() => setFilter(pill.key)}
                className={cn(
                  "rounded-xl px-3 py-1.5 text-xs font-semibold transition",
                  filter === pill.key
                    ? "bg-teal-700 text-white shadow-2xs"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                )}
              >
                {pill.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nome ou e-mail..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-xs text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
            />
          </div>
        </div>
      </Card>

      {/* Users List */}
      <Card className="overflow-hidden">
        {filteredUsers.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <ShieldCheck className="h-10 w-10 text-slate-300" />
            <p className="mt-3 text-sm font-semibold text-slate-800">
              Nenhum usuário encontrado neste filtro
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Quando novos usuários solicitarem cadastro, eles aparecerão automaticamente aqui.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredUsers.map((u) => {
              const meta = STATUS_META[u.status];
              const StatusIcon = meta.icon;
              const isSelf = u.id === currentUserId;
              const isBusy = busyId === u.id;

              return (
                <div
                  key={u.id}
                  className={cn(
                    "flex flex-col gap-4 px-5 py-4 transition sm:flex-row sm:items-center sm:justify-between",
                    u.status === "PENDING" ? "bg-amber-50/35" : "hover:bg-slate-50/70"
                  )}
                >
                  <div className="flex items-start gap-3.5">
                    <div
                      className={cn(
                        "flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-sm font-bold",
                        u.role === "SUPER_ADMIN"
                          ? "bg-gradient-to-br from-amber-500 to-amber-600 text-white"
                          : u.status === "PENDING"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-teal-50 text-teal-800"
                      )}
                    >
                      {u.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-bold text-slate-900">{u.name}</p>
                        {u.role === "SUPER_ADMIN" && (
                          <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900">
                            SuperAdmin
                          </span>
                        )}
                        {isSelf && (
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                            Você
                          </span>
                        )}
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset",
                            meta.badgeClass
                          )}
                        >
                          <StatusIcon className="h-3 w-3" />
                          {meta.label}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-600">{u.email}</p>
                      <p className="mt-1 text-[11px] text-slate-400">
                        Solicitado em {formatDateTimeBR(u.createdAt)}
                        {u.approvedAt ? ` • Aprovado em ${formatDateTimeBR(u.approvedAt)}` : ""}
                      </p>
                    </div>
                  </div>

                  {/* Actions */}
                  {!isSelf && (
                    <div className="flex flex-wrap items-center gap-2">
                      {u.status === "PENDING" && (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => updateStatus(u.id, "APPROVED", "aprovado")}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-50"
                          >
                            <UserCheck className="h-3.5 w-3.5" />
                            Aprovar acesso
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => updateStatus(u.id, "REJECTED", "recusado")}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
                          >
                            <UserX className="h-3.5 w-3.5" />
                            Recusar
                          </button>
                        </>
                      )}

                      {u.status === "APPROVED" && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => updateStatus(u.id, "SUSPENDED", "suspenso")}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-orange-200 bg-orange-50 px-3 py-2 text-xs font-semibold text-orange-800 transition hover:bg-orange-100 disabled:opacity-50"
                        >
                          <Lock className="h-3.5 w-3.5" />
                          Suspender
                        </button>
                      )}

                      {(u.status === "SUSPENDED" || u.status === "REJECTED") && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => updateStatus(u.id, "APPROVED", "reativado")}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-50"
                        >
                          <UserCheck className="h-3.5 w-3.5" />
                          Aprovar / Reativar
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDelete(u)}
                        title="Excluir conta"
                        className="rounded-xl border border-slate-200 p-2 text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
