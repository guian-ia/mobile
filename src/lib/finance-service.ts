import {
  computeAnnualReport,
  computeEmergencyFund,
  computeInstallmentContract,
  computeMonthlyDashboard,
  filterEffectiveRecords,
} from "./finance-engine";
import { prisma } from "./prisma";
import type {
  AnnualReportData,
  BudgetMode,
  CategoryInput,
  CategoryType,
  EmergencyFundData,
  ExpenseNature,
  InstallmentComputed,
  InstallmentContractInput,
  MonthlyBudgetOverrideInput,
  MonthlyDashboardData,
  OriginType,
  PaymentMethodInput,
  RecurringRuleInput,
  SavingsGoalType,
  TransactionInput,
  UserSettingsInput,
} from "./types";

export interface UserFinancialDataset {
  settings: UserSettingsInput;
  categories: CategoryInput[];
  paymentMethods: PaymentMethodInput[];
  transactions: TransactionInput[];
  recurringRules: RecurringRuleInput[];
  installmentContracts: InstallmentContractInput[];
  overrides: MonthlyBudgetOverrideInput[];
}

export async function loadUserFinancialDataset(userId: string): Promise<UserFinancialDataset> {
  const [
    rawSettings,
    rawCategories,
    rawPaymentMethods,
    rawTransactions,
    rawRecurring,
    rawInstallments,
    rawOverrides,
  ] = await Promise.all([
    prisma.userSettings.findUnique({ where: { userId } }),
    prisma.category.findMany({ where: { userId }, orderBy: [{ type: "asc" }, { name: "asc" }] }),
    prisma.paymentMethod.findMany({
      where: { userId },
      orderBy: [{ isCreditCard: "asc" }, { name: "asc" }],
    }),
    prisma.transaction.findMany({
      where: { userId },
      orderBy: [{ transactionDate: "desc" }, { createdAt: "desc" }],
    }),
    prisma.recurringRule.findMany({
      where: { userId },
      orderBy: [{ active: "desc" }, { dayOfMonth: "asc" }],
    }),
    prisma.installmentContract.findMany({
      where: { userId },
      orderBy: [{ firstCompetenceYearMonth: "desc" }, { contractName: "asc" }],
    }),
    prisma.monthlyBudget.findMany({ where: { userId } }),
  ]);

  const settings: UserSettingsInput = rawSettings
    ? {
        monthlyIncomeEstimate: rawSettings.monthlyIncomeEstimate.toString(),
        monthlySavingsGoal: rawSettings.monthlySavingsGoal.toString(),
        savingsGoalType: rawSettings.savingsGoalType as SavingsGoalType,
        budgetMode: rawSettings.budgetMode as BudgetMode,
        initialEmergencyFund: rawSettings.initialEmergencyFund.toString(),
        emergencyFundMonths: rawSettings.emergencyFundMonths,
        warningThresholdPct: rawSettings.warningThresholdPct.toString(),
        onboardingCompleted: rawSettings.onboardingCompleted,
        hasRealData: rawSettings.hasRealData,
      }
    : {
        monthlyIncomeEstimate: "0",
        monthlySavingsGoal: "10",
        savingsGoalType: "PERCENT",
        budgetMode: "BILLS_FIRST",
        initialEmergencyFund: "0",
        emergencyFundMonths: 3,
        warningThresholdPct: "0.85",
        onboardingCompleted: false,
        hasRealData: false,
      };

  const categories: CategoryInput[] = rawCategories.map((c) => ({
    id: c.id,
    name: c.name,
    type: c.type as CategoryType,
    expenseNature: (c.expenseNature as ExpenseNature | null) ?? null,
    defaultWeightPct: c.defaultWeightPct.toString(),
    color: c.color,
    active: c.active,
  }));

  const paymentMethods: PaymentMethodInput[] = rawPaymentMethods.map((p) => ({
    id: p.id,
    name: p.name,
    isCreditCard: p.isCreditCard,
    closingDay: p.closingDay,
    dueDay: p.dueDay,
    active: p.active,
  }));

  const transactions: TransactionInput[] = rawTransactions.map((t) => ({
    id: t.id,
    categoryId: t.categoryId,
    paymentMethodId: t.paymentMethodId,
    description: t.description,
    amount: t.amount.toString(),
    transactionDate: t.transactionDate,
    competenceYearMonth: t.competenceYearMonth,
    notes: t.notes,
    originType: t.originType as OriginType,
    originId: t.originId,
    isDemo: t.isDemo,
  }));

  const recurringRules: RecurringRuleInput[] = rawRecurring.map((r) => ({
    id: r.id,
    categoryId: r.categoryId,
    paymentMethodId: r.paymentMethodId,
    description: r.description,
    amount: r.amount.toString(),
    dayOfMonth: r.dayOfMonth,
    startYearMonth: r.startYearMonth,
    endYearMonth: r.endYearMonth,
    active: r.active,
    isDemo: r.isDemo,
  }));

  const installmentContracts: InstallmentContractInput[] = rawInstallments.map((c) => ({
    id: c.id,
    categoryId: c.categoryId,
    paymentMethodId: c.paymentMethodId,
    contractName: c.contractName,
    installmentAmount: c.installmentAmount.toString(),
    totalInstallments: c.totalInstallments,
    paidInstallmentsInitial: c.paidInstallmentsInitial,
    referenceDate: c.referenceDate,
    firstCompetenceYearMonth: c.firstCompetenceYearMonth,
    isDemo: c.isDemo,
  }));

  const overrides: MonthlyBudgetOverrideInput[] = rawOverrides.map((o) => ({
    categoryId: o.categoryId,
    yearMonth: o.yearMonth,
    targetAmount: o.targetAmount.toString(),
  }));

  return {
    settings,
    categories,
    paymentMethods,
    transactions,
    recurringRules,
    installmentContracts,
    overrides,
  };
}

export async function getMonthlyDashboardForUser(
  userId: string,
  yearMonth: number
): Promise<MonthlyDashboardData> {
  const data = await loadUserFinancialDataset(userId);
  return computeMonthlyDashboard({
    yearMonth,
    ...data,
  });
}

export async function getEmergencyFundForUser(
  userId: string,
  referenceYearMonth: number
): Promise<EmergencyFundData> {
  const data = await loadUserFinancialDataset(userId);
  return computeEmergencyFund({
    referenceYearMonth,
    ...data,
  });
}

export async function getAnnualReportForUser(
  userId: string,
  year: number
): Promise<AnnualReportData> {
  const data = await loadUserFinancialDataset(userId);
  return computeAnnualReport({
    year,
    ...data,
  });
}

export async function getComputedInstallmentsForUser(
  userId: string
): Promise<InstallmentComputed[]> {
  const data = await loadUserFinancialDataset(userId);
  const categoryMap = new Map(data.categories.map((c) => [c.id, c]));
  const pmMap = new Map(data.paymentMethods.map((p) => [p.id, p]));
  const effectiveContracts = filterEffectiveRecords(
    data.installmentContracts,
    data.settings.hasRealData
  );
  return effectiveContracts.map((c) => computeInstallmentContract(c, categoryMap, pmMap));
}

/**
 * RN03: Marca que o usuário iniciou o uso real (impede dados de demo de contaminar cálculos).
 */
export async function markUserHasRealData(userId: string): Promise<void> {
  await prisma.userSettings.updateMany({
    where: { userId, hasRealData: false },
    data: { hasRealData: true },
  });
}
