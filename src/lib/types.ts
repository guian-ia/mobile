export type CategoryType = "INCOME" | "EXPENSE" | "SAVE" | "WITHDRAW";
export type ExpenseNature = "FIXED" | "VARIABLE";
export type SavingsGoalType = "FIXED" | "PERCENT";
export type BudgetMode = "BILLS_FIRST" | "SAVINGS_FIRST";
export type OriginType = "MANUAL" | "RECURRING" | "INSTALLMENT";
export type BudgetStatus = "DENTRO" | "ATENCAO" | "ESTOUROU";
export type InstallmentStatus = "EM_ANDAMENTO" | "QUITADO";

export const CATEGORY_TYPE_LABELS: Record<CategoryType, string> = {
  INCOME: "Receita",
  EXPENSE: "Despesa",
  SAVE: "Guardar",
  WITHDRAW: "Retirar",
};

export const EXPENSE_NATURE_LABELS: Record<ExpenseNature, string> = {
  FIXED: "Fixa",
  VARIABLE: "Variável",
};

export const BUDGET_MODE_LABELS: Record<BudgetMode, string> = {
  BILLS_FIRST: "Contas primeiro",
  SAVINGS_FIRST: "Reserva primeiro",
};

export interface CategoryInput {
  id: string;
  name: string;
  type: CategoryType;
  expenseNature: ExpenseNature | null;
  defaultWeightPct: string | number;
  color: string;
  active: boolean;
}

export interface PaymentMethodInput {
  id: string;
  name: string;
  isCreditCard: boolean;
  closingDay: number | null;
  dueDay: number | null;
  active: boolean;
}

export interface UserSettingsInput {
  monthlyIncomeEstimate: string | number;
  monthlySavingsGoal: string | number;
  savingsGoalType: SavingsGoalType;
  budgetMode: BudgetMode;
  initialEmergencyFund: string | number;
  emergencyFundMonths: number;
  warningThresholdPct: string | number;
  onboardingCompleted: boolean;
  hasRealData: boolean;
}

export interface TransactionInput {
  id: string;
  categoryId: string;
  paymentMethodId: string;
  description: string;
  amount: string | number;
  transactionDate: Date | string;
  competenceYearMonth: number;
  notes: string | null;
  originType: OriginType;
  originId: string | null;
  isDemo?: boolean;
}

export interface RecurringRuleInput {
  id: string;
  categoryId: string;
  paymentMethodId: string;
  description: string;
  amount: string | number;
  dayOfMonth: number;
  startYearMonth: number;
  endYearMonth: number | null;
  active: boolean;
  isDemo?: boolean;
}

export interface InstallmentContractInput {
  id: string;
  categoryId: string;
  paymentMethodId: string;
  contractName: string;
  installmentAmount: string | number;
  totalInstallments: number;
  paidInstallmentsInitial: number;
  referenceDate: Date | string;
  firstCompetenceYearMonth: number;
  isDemo?: boolean;
}

export interface MonthlyBudgetOverrideInput {
  categoryId: string;
  yearMonth: number;
  targetAmount: string | number;
}

export interface ProjectedEntry {
  id: string;
  originType: OriginType;
  originId: string;
  description: string;
  categoryId: string;
  categoryName: string;
  categoryType: CategoryType;
  expenseNature: ExpenseNature | null;
  paymentMethodId: string;
  paymentMethodName: string;
  isCreditCard: boolean;
  amount: number;
  transactionDate: string; // YYYY-MM-DD
  competenceYearMonth: number;
  installmentLabel?: string;
  notes?: string | null;
}

export interface CategoryBudgetRow {
  categoryId: string;
  categoryName: string;
  color: string;
  expenseNature: ExpenseNature | null;
  defaultWeightPct: number;
  targetAmount: number;
  isOverridden: boolean;
  avgLast3Months: number;
  realizedAmount: number;
  consumedPct: number;
  remainingAmount: number;
  status: BudgetStatus;
}

export interface CreditCardInvoiceSummary {
  paymentMethodId: string;
  cardName: string;
  closingDay: number | null;
  dueDay: number | null;
  competenceYearMonth: number;
  dueDate: string; // YYYY-MM-DD
  totalAmount: number;
  itemsCount: number;
  items: ProjectedEntry[];
}

export interface InstallmentComputed {
  id: string;
  contractName: string;
  categoryId: string;
  categoryName: string;
  paymentMethodId: string;
  paymentMethodName: string;
  isCreditCard: boolean;
  installmentAmount: number;
  totalInstallments: number;
  paidInstallmentsInitial: number;
  referenceDate: string;
  firstCompetenceYearMonth: number;
  firstDueDate: string;
  dueCount: number;
  paidCount: number;
  remainingCount: number;
  remainingBalance: number;
  totalContractValue: number;
  nextInstallmentLabel: string | null;
  nextDueDate: string | null;
  payoffDate: string;
  payoffYearMonth: number;
  status: InstallmentStatus;
}

export interface MonthlyDashboardData {
  yearMonth: number;
  previousYearMonth: number;
  hasDemoDataActive: boolean;
  warningThresholdPct: number;
  effectiveIncome: number;
  incomeSource: "RECURRING" | "ESTIMATE";
  plannedSavings: number;
  budgetMode: BudgetMode;
  summary: {
    totalIncome: number;
    fixedIncome: number;
    variableIncome: number;
    totalExpense: number;
    fixedExpense: number;
    variableExpense: number;
    totalSaved: number;
    totalWithdrawn: number;
    balanceBeforeReserve: number;
    balanceAfterReserve: number;
    savingsRatePct: number;
    previousSavingsRatePct: number;
    savingsRateDeltaPts: number;
    totalExpenseBudget: number;
    remainingBudgetToSpend: number;
  };
  natureComparison: {
    fixed: { target: number; realized: number; pct: number };
    variable: { target: number; realized: number; pct: number };
  };
  categories: CategoryBudgetRow[];
  alerts: CategoryBudgetRow[];
  creditCardInvoices: CreditCardInvoiceSummary[];
  entries: ProjectedEntry[];
}

export interface EmergencyFundData {
  referenceYearMonth: number;
  initialBalance: number;
  totalSaved: number;
  totalWithdrawn: number;
  currentBalance: number;
  avgMonthlyExpenseLast3: number;
  last3MonthsBreakdown: Array<{ yearMonth: number; expense: number }>;
  coverageMonthsTarget: number;
  idealTarget: number;
  achievedPct: number;
  missingAmount: number;
  monthsCovered: number;
  plannedMonthlyContribution: number;
  estimatedMonthsToComplete: number | null;
  estimatedCompletionYearMonth: number | null;
  movements: ProjectedEntry[];
}

export interface AnnualReportData {
  year: number;
  months: Array<{
    yearMonth: number;
    month: number;
    label: string;
    income: number;
    expense: number;
    saved: number;
    withdrawn: number;
    balanceBeforeReserve: number;
    balanceAfterReserve: number;
    savingsRatePct: number;
    emergencyFundBalance: number;
  }>;
  totals: {
    income: number;
    expense: number;
    saved: number;
    withdrawn: number;
    balanceBeforeReserve: number;
    balanceAfterReserve: number;
    savingsRatePct: number;
    endingEmergencyFundBalance: number;
  };
  byCategory: Array<{
    categoryId: string;
    categoryName: string;
    type: CategoryType;
    expenseNature: ExpenseNature | null;
    color: string;
    monthly: number[]; // length 12 (Jan..Dec)
    total: number;
    average: number;
  }>;
}
