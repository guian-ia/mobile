import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  getActiveLocalUser,
  loadLocalFinancialDataset,
  logoutLocalUser,
  updateLocalUserRole,
  type MobileUser,
} from "../db/local-db";
import {
  disconnectWebServer,
  pullFromWebToMobile,
  pushFromMobileToWeb,
  verifyOnlineSession,
} from "../sync/web-sync";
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
  hideValues: boolean;
  toggleHideValues: () => void;
  pendingUsersCount: number;
  syncing: boolean;
  syncWithCloud: () => Promise<void>;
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
  const [hideValues, setHideValues] = useState(false);
  const [pendingUsersCount, setPendingUsersCount] = useState(0);
  const [syncing, setSyncing] = useState(false);

  const [dataset, setDataset] = useState<Awaited<
    ReturnType<typeof loadLocalFinancialDataset>
  > | null>(null);

  const pushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const logout = useCallback(async () => {
    if (pushTimerRef.current) {
      clearTimeout(pushTimerRef.current);
      pushTimerRef.current = null;
    }
    await Promise.all([logoutLocalUser(), disconnectWebServer()]);
    setUser(null);
    setDataset(null);
    setPendingUsersCount(0);
  }, []);

  const toggleHideValues = useCallback(() => {
    setHideValues((prev) => !prev);
  }, []);

  const scheduleCloudPush = useCallback((userId: string) => {
    if (pushTimerRef.current) {
      clearTimeout(pushTimerRef.current);
    }
    pushTimerRef.current = setTimeout(() => {
      pushFromMobileToWeb(userId).catch(() => {});
    }, 900);
  }, []);

  const refreshData = useCallback(async () => {
    if (!user) {
      setDataset(null);
      return;
    }
    const loaded = await loadLocalFinancialDataset(user.id);
    setDataset(loaded);
    // Sincronização silenciosa em segundo plano com a nuvem para manter Web e Mobile alinhados
    scheduleCloudPush(user.id);
  }, [user, scheduleCloudPush]);

  const syncWithCloud = useCallback(async () => {
    if (!user) return;
    setSyncing(true);
    try {
      const session = await verifyOnlineSession();
      if (session.status === "revoked") {
        await logout();
        return;
      }
      if (session.status === "ok") {
        setPendingUsersCount(session.pendingUsersCount);
        if (session.role !== user.role) {
          await updateLocalUserRole(user.id, session.role);
          setUser((prev) => (prev ? { ...prev, role: session.role } : prev));
        }
        await pushFromMobileToWeb(user.id).catch(() => {});
        await pullFromWebToMobile(user.id);
        const reloaded = await loadLocalFinancialDataset(user.id);
        setDataset(reloaded);
      }
    } finally {
      setSyncing(false);
    }
  }, [user, logout]);

  // Boot inicial: carrega usuário local e valida em segundo plano se continua aprovado
  useEffect(() => {
    let activeFlag = true;
    (async () => {
      try {
        const active = await getActiveLocalUser();
        if (active && activeFlag) {
          const loaded = await loadLocalFinancialDataset(active.id);
          setUser(active);
          setDataset(loaded);

          // Verifica status online (revoga imediatamente se SuperAdmin suspendeu)
          const check = await verifyOnlineSession();
          if (!activeFlag) return;
          if (check.status === "revoked") {
            await Promise.all([logoutLocalUser(), disconnectWebServer()]);
            setUser(null);
            setDataset(null);
            setPendingUsersCount(0);
          } else if (check.status === "ok") {
            setPendingUsersCount(check.pendingUsersCount);
            if (check.role !== active.role) {
              await updateLocalUserRole(active.id, check.role);
              setUser({ ...active, role: check.role });
            }
            // Puxa atualizações mais recentes da conta
            pullFromWebToMobile(active.id)
              .then(() => loadLocalFinancialDataset(active.id))
              .then((fresh) => {
                if (activeFlag) setDataset(fresh);
              })
              .catch(() => {});
          }
        }
      } finally {
        if (activeFlag) setBooting(false);
      }
    })();
    return () => {
      activeFlag = false;
    };
  }, []);

  useEffect(() => {
    if (user) {
      loadLocalFinancialDataset(user.id).then((loaded) => setDataset(loaded));
      verifyOnlineSession()
        .then((res) => {
          if (res.status === "ok") {
            setPendingUsersCount(res.pendingUsersCount);
          }
        })
        .catch(() => {});
    }
  }, [user]);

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
      hideValues,
      toggleHideValues,
      pendingUsersCount,
      syncing,
      syncWithCloud,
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
      hideValues,
      toggleHideValues,
      pendingUsersCount,
      syncing,
      syncWithCloud,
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
