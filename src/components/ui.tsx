"use client";

import React from "react";
import { X } from "lucide-react";
import type { BudgetStatus, CategoryType } from "@/lib/types";
import { CATEGORY_TYPE_LABELS } from "@/lib/types";

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

export function Card({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-slate-200/80 bg-white shadow-xs",
        className
      )}
    >
      {children}
    </div>
  );
}

export function StatusBadge({ status }: { status: BudgetStatus }) {
  const styles: Record<BudgetStatus, string> = {
    DENTRO: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
    ATENCAO: "bg-amber-50 text-amber-800 ring-amber-600/25",
    ESTOUROU: "bg-rose-50 text-rose-700 ring-rose-600/25",
  };
  const labels: Record<BudgetStatus, string> = {
    DENTRO: "Dentro",
    ATENCAO: "Atenção",
    ESTOUROU: "Estourou",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset",
        styles[status]
      )}
    >
      {labels[status]}
    </span>
  );
}

export function TypeBadge({ type }: { type: CategoryType }) {
  const styles: Record<CategoryType, string> = {
    INCOME: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
    EXPENSE: "bg-rose-50 text-rose-700 ring-rose-600/20",
    SAVE: "bg-teal-50 text-teal-700 ring-teal-600/20",
    WITHDRAW: "bg-amber-50 text-amber-800 ring-amber-600/20",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset",
        styles[type]
      )}
    >
      {CATEGORY_TYPE_LABELS[type]}
    </span>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = "max-w-lg",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div
        className={cn(
          "max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl",
          maxWidth
        )}
      >
        <div className="sticky top-0 z-10 flex items-start justify-between border-b border-slate-100 bg-white px-5 py-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label="Fechar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function LoadingBlock({ text = "Carregando dados..." }: { text?: string }) {
  return (
    <div className="flex min-h-[240px] flex-col items-center justify-center gap-3 text-slate-500">
      <div className="h-8 w-8 animate-spin rounded-full border-3 border-teal-600 border-t-transparent" />
      <p className="text-sm">{text}</p>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white/70 px-6 py-12 text-center">
      <p className="text-base font-semibold text-slate-800">{title}</p>
      <p className="mt-1 max-w-md text-sm text-slate-500">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
