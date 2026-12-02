"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  ArrowLeftRight,
  Repeat,
  Layers,
  CreditCard,
  Target,
  ShieldCheck,
  BarChart3,
  Settings2,
  FileSpreadsheet,
  LogOut,
  Menu,
  X,
  Wallet,
  Plus,
  ShieldAlert,
} from "lucide-react";
import { cn } from "./ui";
import { OnboardingModal } from "./onboarding-modal";

interface NavItem {
  href: string;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
  adminOnly?: boolean;
}

const BASE_NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Visão Geral", shortLabel: "Painel", icon: LayoutDashboard },
  { href: "/lancamentos", label: "Lançamentos Diários", shortLabel: "Lançar", icon: ArrowLeftRight },
  { href: "/fixos", label: "Fixos (Recorrências)", shortLabel: "Fixos", icon: Repeat },
  { href: "/parcelamentos", label: "Parcelamentos", shortLabel: "Parcelas", icon: Layers },
  { href: "/cartoes", label: "Cartões e Faturas", shortLabel: "Cartões", icon: CreditCard },
  { href: "/metas", label: "Metas e Orçamento", shortLabel: "Metas", icon: Target },
  { href: "/reserva", label: "Reserva de Emergência", shortLabel: "Reserva", icon: ShieldCheck },
  { href: "/relatorios", label: "Relatório Anual", shortLabel: "Anual", icon: BarChart3 },
  { href: "/cadastros", label: "Categorias e Meios", shortLabel: "Cadastros", icon: Settings2 },
  {
    href: "/importar-exportar",
    label: "Importar / Exportar",
    shortLabel: "Arquivos",
    icon: FileSpreadsheet,
  },
];

const MOBILE_BOTTOM_HREFS = ["/", "/lancamentos", "/cartoes", "/reserva"];

export function AppShell({
  user,
  pendingUsersCount = 0,
  onboardingCompleted,
  children,
}: {
  user: { name: string; email: string; role: "USER" | "SUPER_ADMIN" };
  pendingUsersCount?: number;
  onboardingCompleted: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(!onboardingCompleted);

  const isSuperAdmin = user.role === "SUPER_ADMIN";
  const navItems: NavItem[] = isSuperAdmin
    ? [
        ...BASE_NAV_ITEMS,
        {
          href: "/admin",
          label: "SuperAdmin • Aprovações",
          shortLabel: "Admin",
          icon: ShieldAlert,
          badge: pendingUsersCount,
          adminOnly: true,
        },
      ]
    : BASE_NAV_ITEMS;

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="flex min-h-screen bg-[#F4F7F9]">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-68 flex-col border-r border-slate-200/80 bg-white/95 backdrop-blur-md lg:flex">
        <div className="flex h-18 items-center gap-3 border-b border-slate-100 px-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-800 to-teal-600 text-white shadow-sm shadow-teal-900/20">
            <Wallet className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold tracking-tight text-slate-900">
              Controle Financeiro
            </p>
            <p className="text-[11px] font-semibold text-teal-700">
              {isSuperAdmin ? "Pro • SuperAdmin" : "Pro • Privado"}
            </p>
          </div>
        </div>

        <div className="p-3.5">
          <Link
            href="/lancamentos?novo=1"
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-700 to-teal-700 px-4 py-3 text-sm font-semibold text-white shadow-sm shadow-teal-900/15 transition hover:from-emerald-800 hover:to-teal-800"
          >
            <Plus className="h-4 w-4" />
            Novo Lançamento
          </Link>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "group flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all",
                  item.adminOnly && !active
                    ? "mt-3 border border-amber-200/70 bg-amber-50/60 text-amber-900 hover:bg-amber-100/70"
                    : active
                      ? "bg-teal-50/90 font-semibold text-teal-900 shadow-2xs ring-1 ring-teal-200/60"
                      : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
                )}
              >
                <span className="flex min-w-0 items-center gap-3">
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0 transition-colors",
                      item.adminOnly && !active
                        ? "text-amber-600"
                        : active
                          ? "text-teal-700"
                          : "text-slate-400 group-hover:text-slate-600"
                    )}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.badge === "number" && item.badge > 0 && (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-500 px-1.5 text-[11px] font-bold text-white shadow-2xs">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-100 p-3.5">
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200/70 bg-slate-50/90 px-3.5 py-2.5">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="truncate text-xs font-bold text-slate-900">{user.name}</p>
                {isSuperAdmin && (
                  <span className="shrink-0 rounded-md bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-amber-800">
                    Admin
                  </span>
                )}
              </div>
              <p className="truncate text-[11px] text-slate-500">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Sair"
              aria-label="Sair"
              className="rounded-xl p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-68">
        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-20 flex h-15 items-center justify-between border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-md lg:hidden">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-800 to-teal-600 text-white">
              <Wallet className="h-4 w-4" />
            </div>
            <div>
              <span className="block text-sm font-bold leading-tight text-slate-900">
                Financeiro Pro
              </span>
              {isSuperAdmin && (
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700">
                  SuperAdmin
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {isSuperAdmin && pendingUsersCount > 0 && (
              <Link
                href="/admin"
                className="inline-flex items-center gap-1 rounded-xl bg-amber-100 px-2.5 py-1.5 text-xs font-bold text-amber-900"
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                {pendingUsersCount}
              </Link>
            )}
            <Link
              href="/lancamentos?novo=1"
              className="inline-flex items-center gap-1 rounded-xl bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white shadow-2xs"
            >
              <Plus className="h-3.5 w-3.5" />
              Lançar
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-xl p-2 text-slate-600 hover:bg-slate-100"
              aria-label="Abrir menu"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 pb-24 sm:px-6 lg:px-8 lg:py-8 lg:pb-12">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-slate-200/80 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden">
        {BASE_NAV_ITEMS.filter((i) => MOBILE_BOTTOM_HREFS.includes(i.href)).map((item) => {
          const Icon = item.icon;
          const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center justify-center gap-1 py-2.5 text-[10px] font-semibold transition",
                active ? "text-teal-700" : "text-slate-500"
              )}
            >
              <Icon className="h-5 w-5" />
              <span>{item.shortLabel}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="relative flex flex-col items-center justify-center gap-1 py-2.5 text-[10px] font-semibold text-slate-500"
        >
          <Menu className="h-5 w-5" />
          <span>Mais</span>
          {isSuperAdmin && pendingUsersCount > 0 && (
            <span className="absolute top-1.5 right-4 h-2.5 w-2.5 rounded-full bg-amber-500 ring-2 ring-white" />
          )}
        </button>
      </nav>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-xs lg:hidden">
          <div className="flex h-full w-76 flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-4">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="truncate text-sm font-bold text-slate-900">{user.name}</p>
                  {isSuperAdmin && (
                    <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold uppercase text-amber-800">
                      Admin
                    </span>
                  )}
                </div>
                <p className="truncate text-xs text-slate-500">{user.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-xl p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 overflow-y-auto p-3">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={cn(
                      "flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium",
                      active
                        ? "bg-teal-50 font-semibold text-teal-800"
                        : item.adminOnly
                          ? "bg-amber-50/70 text-amber-900"
                          : "text-slate-700 hover:bg-slate-100"
                    )}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="h-4 w-4" />
                      <span>{item.label}</span>
                    </span>
                    {typeof item.badge === "number" && item.badge > 0 && (
                      <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[11px] font-bold text-white">
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
            <div className="border-t border-slate-100 p-3">
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm font-semibold text-rose-700"
              >
                <LogOut className="h-4 w-4" />
                Sair da conta
              </button>
            </div>
          </div>
        </div>
      )}

      <OnboardingModal
        open={showOnboarding}
        onCompleted={() => {
          setShowOnboarding(false);
          router.refresh();
          window.location.reload();
        }}
      />
    </div>
  );
}
