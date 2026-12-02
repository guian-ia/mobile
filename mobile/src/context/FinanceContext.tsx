import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  getActiveLocalUser,
  loadLocalFinancialDataset,
  logoutLocalUser,
  type MobileUser,
} from "../db/local-db";
import { currentYearMonth } from "../lib/date";
import {
  computeAnnualReport,
  computeEmergencyFund,
  computeInstallmentContract,
  computeMonthlyDashboard,
  filterEffectiveRecords,
} from "../lib/finance-engine";
import type {
  AnnualReportData,
  CategoryInput,
  EmergencyFundData,
  InstallmentComputed,
  MonthlyBudgetOverrideInput,
  MonthlyDashboardData,
  PaymentMethodInput,
  RecurringRuleInput,
  TransactionInput,
  UserSettingsInput,
} from "../lib/types";

interface FinanceContextValue {
  booting: boolean;
  user: MobileUser | null;
  setUser: (u: MobileUser | null) => void;
  logout: () => Promise<void>;
  yearMonth: number;
  setYearMonth: (ym: number) => void;
  settings: UserSettingsInput | null;
  categories: CategoryInput[];
  paymentMethods: PaymentMethodInput[];
  transactions: TransactionInput[];
  recurringRules: RecurringRuleInput[];
  installmentContracts: InstallmentComputed[];
  overrides: MonthlyBudgetOverrideInput[];
  dashboard: MonthlyDashboardData | null;
  emergencyFund: EmergencyFundData | null;
  getAnnualReport: (year: number) => AnnualReportData | null;
  refreshData: () => Promise<void>;
}

const FinanceContext = createContext<FinanceContextValue | null>(null);

export function FinanceProvider({ children }: { children: React.ReactNode }) {
  const [booting, setBooting] = useState(true);
  const [user, setUser] = useState<MobileUser | null>(null);
  const [yearMonth, setYearMonth] = useState<number>(() => currentYearMonth());

  const [dataset, setDataset] = useState<Awaited<
    ReturnType<typeof loadLocalFinancialDataset>
  > | null>(null);

  const refreshData = useCallback(async () => {
    if (!user) {
      setDataset(null);
      return;
    }
    const loaded = await loadLocalFinancialDataset(user.id);
    setDataset(loaded);
  }, [user]);

  useEffect(() => {
    (async () => {
      try {
        const active = await getActiveLocalUser();
        if (active) {
          setUser(active);
          const loaded = await loadLocalFinancialDataset(active.id);
          setDataset(loaded);
        }
      } finally {
        setBooting(false);
      }
    })();
  }, []);

  useEffect(() => {
    if (user) {
      refreshData();
    }
  }, [user, refreshData]);

  const logout = useCallback(async () => {
    await logoutLocalUser();
    setUser(null);
    setDataset(null);
  }, []);

  const dashboard = useMemo(() => {
    if (!dataset) return null;
    return computeMonthlyDashboard({
      yearMonth,
      ...dataset,
    });
  }, [dataset, yearMonth]);

  const emergencyFund = useMemo(() => {
    if (!dataset) return null;
    return computeEmergencyFund({
      referenceYearMonth: yearMonth,
      ...dataset,
    });
  }, [dataset, yearMonth]);

  const installmentContracts = useMemo(() => {
    if (!dataset) return [];
    const catMap = new Map(dataset.categories.map((c) => [c.id, c]));
    const pmMap = new Map(dataset.paymentMethods.map((p) => [p.id, p]));
    const effective = filterEffectiveRecords(
      dataset.installmentContracts,
      dataset.settings.hasRealData
    );
    return effective.map((c) => computeInstallmentContract(c, catMap, pmMap));
  }, [dataset]);

  const getAnnualReport = useCallback(
    (year: number): AnnualReportData | null => {
      if (!dataset) return null;
      return computeAnnualReport({
        year,
        ...dataset,
      });
    },
    [dataset]
  );

  const effectiveTransactions = useMemo(() => {
    if (!dataset) return [];
    return filterEffectiveRecords(dataset.transactions, dataset.settings.hasRealData);
  }, [dataset]);

  const effectiveRecurring = useMemo(() => {
    if (!dataset) return [];
    return filterEffectiveRecords(dataset.recurringRules, dataset.settings.hasRealData);
  }, [dataset]);

  const value = useMemo<FinanceContextValue>(
    () => ({
      booting,
      user,
      setUser,
      logout,
      yearMonth,
      setYearMonth,
      settings: dataset?.settings ?? null,
      categories: dataset?.categories ?? [],
      paymentMethods: dataset?.paymentMethods ?? [],
      transactions: effectiveTransactions,
      recurringRules: effectiveRecurring,
      installmentContracts,
      overrides: dataset?.overrides ?? [],
      dashboard,
      emergencyFund,
      getAnnualReport,
      refreshData,
    }),
    [
      booting,
      user,
      logout,
      yearMonth,
      dataset,
      effectiveTransactions,
      effectiveRecurring,
      installmentContracts,
      dashboard,
      emergencyFund,
      getAnnualReport,
      refreshData,
    ]
  );

  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>;
}

export function useFinance(): FinanceContextValue {
  const ctx = useContext(FinanceContext);
  if (!ctx) {
    throw new Error("useFinance must be used inside FinanceProvider");
  }
  return ctx;
}
