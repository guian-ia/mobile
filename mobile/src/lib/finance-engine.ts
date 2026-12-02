import Decimal from "decimal.js";
import {
  addMonths,
  buildIsoDate,
  diffMonths,
  fromYearMonth,
  MONTH_SHORT_PT,
  parseDateParts,
  toIsoDateString,
  toYearMonth,
} from "./date";
import { dec, pctOf, roundMoney, sumDec, toMoneyNumber } from "./money";
import type {
  AnnualReportData,
  BudgetStatus,
  CategoryBudgetRow,
  CategoryInput,
  CreditCardInvoiceSummary,
  EmergencyFundData,
  InstallmentComputed,
  InstallmentContractInput,
  MonthlyBudgetOverrideInput,
  MonthlyDashboardData,
  PaymentMethodInput,
  ProjectedEntry,
  RecurringRuleInput,
  TransactionInput,
  UserSettingsInput,
} from "./types";

export function calculateCreditCardCompetence(
  transactionDate: Date | string,
  paymentMethod: Pick<PaymentMethodInput, "isCreditCard" | "closingDay" | "dueDay">
): number {
  const { year, month, day } = parseDateParts(transactionDate);
  let ym = toYearMonth(year, month);

  if (
    !paymentMethod.isCreditCard ||
    paymentMethod.closingDay === null ||
    paymentMethod.closingDay === undefined ||
    paymentMethod.dueDay === null ||
    paymentMethod.dueDay === undefined
  ) {
    return ym;
  }

  const F = paymentMethod.closingDay;
  const V = paymentMethod.dueDay;

  if (day >= F) {
    ym = addMonths(ym, 1);
  }
  if (V <= F) {
    ym = addMonths(ym, 1);
  }

  return ym;
}

export function filterEffectiveRecords<T extends { isDemo?: boolean }>(
  records: T[],
  hasRealData: boolean
): T[] {
  if (!hasRealData) return records;
  return records.filter((r) => !r.isDemo);
}

export function projectRecurringForMonth(
  rules: RecurringRuleInput[],
  targetYearMonth: number,
  categoryMap: Map<string, CategoryInput>,
  paymentMethodMap: Map<string, PaymentMethodInput>
): ProjectedEntry[] {
  const entries: ProjectedEntry[] = [];
  const candidateMonths = [
    addMonths(targetYearMonth, -2),
    addMonths(targetYearMonth, -1),
    targetYearMonth,
  ];

  for (const rule of rules) {
    if (!rule.active) continue;
    const category = categoryMap.get(rule.categoryId);
    const pm = paymentMethodMap.get(rule.paymentMethodId);
    if (!category || !pm) continue;

    for (const candidateYM of candidateMonths) {
      if (candidateYM < rule.startYearMonth) continue;
      if (rule.endYearMonth !== null && candidateYM > rule.endYearMonth) continue;

      const { year, month } = fromYearMonth(candidateYM);
      const txDate = buildIsoDate(year, month, rule.dayOfMonth);
      const competence = calculateCreditCardCompetence(txDate, pm);

      if (competence === targetYearMonth) {
        entries.push({
          id: `rec_${rule.id}_${candidateYM}`,
          originType: "RECURRING",
          originId: rule.id,
          description: rule.description,
          categoryId: category.id,
          categoryName: category.name,
          categoryType: category.type,
          expenseNature: category.expenseNature,
          paymentMethodId: pm.id,
          paymentMethodName: pm.name,
          isCreditCard: pm.isCreditCard,
          amount: toMoneyNumber(rule.amount),
          transactionDate: txDate,
          competenceYearMonth: targetYearMonth,
        });
      }
    }
  }

  return entries;
}

export function computeInstallmentContract(
  contract: InstallmentContractInput,
  categoryMap: Map<string, CategoryInput>,
  paymentMethodMap: Map<string, PaymentMethodInput>,
  today: Date = new Date()
): InstallmentComputed {
  const category = categoryMap.get(contract.categoryId);
  const pm = paymentMethodMap.get(contract.paymentMethodId);
  const isCard = pm?.isCreditCard ?? false;
  const refParts = parseDateParts(contract.referenceDate);
  const dueDay = isCard && pm?.dueDay ? pm.dueDay : refParts.day;
  const todayIso = toIsoDateString(today);

  const installmentDueDate = (installmentNumber: number): string => {
    const ym = addMonths(contract.firstCompetenceYearMonth, installmentNumber - 1);
    const { year, month } = fromYearMonth(ym);
    return buildIsoDate(year, month, dueDay);
  };

  let dueCount = 0;
  for (let i = 1; i <= contract.totalInstallments; i++) {
    if (installmentDueDate(i) <= todayIso) {
      dueCount++;
    }
  }

  const paidCount = Math.min(
    contract.totalInstallments,
    Math.max(contract.paidInstallmentsInitial, dueCount)
  );
  const remainingCount = Math.max(0, contract.totalInstallments - paidCount);
  const installmentAmt = roundMoney(contract.installmentAmount);
  const remainingBalance = toMoneyNumber(installmentAmt.mul(remainingCount));
  const totalContractValue = toMoneyNumber(installmentAmt.mul(contract.totalInstallments));

  const nextInstallmentNumber = remainingCount > 0 ? paidCount + 1 : null;
  const nextInstallmentLabel =
    nextInstallmentNumber !== null
      ? `${nextInstallmentNumber}/${contract.totalInstallments}`
      : null;
  const nextDueDate =
    nextInstallmentNumber !== null ? installmentDueDate(nextInstallmentNumber) : null;

  const payoffYearMonth = addMonths(
    contract.firstCompetenceYearMonth,
    contract.totalInstallments - 1
  );
  const payoffDate = installmentDueDate(contract.totalInstallments);
  const firstDueDate = installmentDueDate(1);

  return {
    id: contract.id,
    contractName: contract.contractName,
    categoryId: contract.categoryId,
    categoryName: category?.name ?? "Categoria",
    paymentMethodId: contract.paymentMethodId,
    paymentMethodName: pm?.name ?? "Pagamento",
    isCreditCard: isCard,
    installmentAmount: toMoneyNumber(installmentAmt),
    totalInstallments: contract.totalInstallments,
    paidInstallmentsInitial: contract.paidInstallmentsInitial,
    referenceDate: toIsoDateString(contract.referenceDate),
    firstCompetenceYearMonth: contract.firstCompetenceYearMonth,
    firstDueDate,
    dueCount,
    paidCount,
    remainingCount,
    remainingBalance,
    totalContractValue,
    nextInstallmentLabel,
    nextDueDate,
    payoffDate,
    payoffYearMonth,
    status: remainingCount === 0 ? "QUITADO" : "EM_ANDAMENTO",
  };
}

export function projectInstallmentsForMonth(
  contracts: InstallmentContractInput[],
  targetYearMonth: number,
  categoryMap: Map<string, CategoryInput>,
  paymentMethodMap: Map<string, PaymentMethodInput>
): ProjectedEntry[] {
  const entries: ProjectedEntry[] = [];

  for (const contract of contracts) {
    const installmentIndex = diffMonths(contract.firstCompetenceYearMonth, targetYearMonth) + 1;
    if (installmentIndex < 1 || installmentIndex > contract.totalInstallments) continue;

    const category = categoryMap.get(contract.categoryId);
    const pm = paymentMethodMap.get(contract.paymentMethodId);
    if (!category || !pm) continue;

    const refParts = parseDateParts(contract.referenceDate);
    const dueDay = pm.isCreditCard && pm.dueDay ? pm.dueDay : refParts.day;
    const { year, month } = fromYearMonth(targetYearMonth);
    const txDate = buildIsoDate(year, month, dueDay);
    const label = `${installmentIndex}/${contract.totalInstallments}`;

    entries.push({
      id: `inst_${contract.id}_${installmentIndex}`,
      originType: "INSTALLMENT",
      originId: contract.id,
      description: `${contract.contractName} (${label})`,
      categoryId: category.id,
      categoryName: category.name,
      categoryType: category.type,
      expenseNature: category.expenseNature,
      paymentMethodId: pm.id,
      paymentMethodName: pm.name,
      isCreditCard: pm.isCreditCard,
      amount: toMoneyNumber(contract.installmentAmount),
      transactionDate: txDate,
      competenceYearMonth: targetYearMonth,
      installmentLabel: label,
    });
  }

  return entries;
}

export function getAllEntriesForMonth(params: {
  yearMonth: number;
  transactions: TransactionInput[];
  recurringRules: RecurringRuleInput[];
  installmentContracts: InstallmentContractInput[];
  categoryMap: Map<string, CategoryInput>;
  paymentMethodMap: Map<string, PaymentMethodInput>;
}): ProjectedEntry[] {
  const {
    yearMonth,
    transactions,
    recurringRules,
    installmentContracts,
    categoryMap,
    paymentMethodMap,
  } = params;

  const manualEntries: ProjectedEntry[] = [];
  for (const tx of transactions) {
    if (tx.competenceYearMonth !== yearMonth) continue;
    const category = categoryMap.get(tx.categoryId);
    const pm = paymentMethodMap.get(tx.paymentMethodId);
    if (!category || !pm) continue;

    manualEntries.push({
      id: tx.id,
      originType: tx.originType,
      originId: tx.originId ?? tx.id,
      description: tx.description,
      categoryId: category.id,
      categoryName: category.name,
      categoryType: category.type,
      expenseNature: category.expenseNature,
      paymentMethodId: pm.id,
      paymentMethodName: pm.name,
      isCreditCard: pm.isCreditCard,
      amount: toMoneyNumber(tx.amount),
      transactionDate: toIsoDateString(tx.transactionDate),
      competenceYearMonth: tx.competenceYearMonth,
      notes: tx.notes,
    });
  }

  const recurringEntries = projectRecurringForMonth(
    recurringRules,
    yearMonth,
    categoryMap,
    paymentMethodMap
  );
  const installmentEntries = projectInstallmentsForMonth(
    installmentContracts,
    yearMonth,
    categoryMap,
    paymentMethodMap
  );

  return [...manualEntries, ...recurringEntries, ...installmentEntries].sort((a, b) =>
    b.transactionDate.localeCompare(a.transactionDate)
  );
}

export function computeMonthlyBudgets(params: {
  yearMonth: number;
  settings: UserSettingsInput;
  categories: CategoryInput[];
  overrides: MonthlyBudgetOverrideInput[];
  recurringIncomeSum: Decimal;
}) {
  const { yearMonth, settings, categories, overrides, recurringIncomeSum } = params;

  const hasRecurringIncome = recurringIncomeSum.gt(0);
  const effectiveIncome = hasRecurringIncome
    ? roundMoney(recurringIncomeSum)
    : roundMoney(settings.monthlyIncomeEstimate);
  const incomeSource: "RECURRING" | "ESTIMATE" = hasRecurringIncome ? "RECURRING" : "ESTIMATE";

  const plannedSavings =
    settings.savingsGoalType === "PERCENT"
      ? roundMoney(effectiveIncome.mul(dec(settings.monthlySavingsGoal)).div(100))
      : roundMoney(settings.monthlySavingsGoal);

  const overrideMap = new Map<string, Decimal>();
  for (const ov of overrides) {
    if (ov.yearMonth === yearMonth) {
      overrideMap.set(ov.categoryId, roundMoney(ov.targetAmount));
    }
  }

  const activeExpenseCategories = categories.filter((c) => c.type === "EXPENSE" && c.active);
  const totalWeight = sumDec(activeExpenseCategories.map((c) => c.defaultWeightPct));
  const targetsByCategory = new Map<string, { target: Decimal; isOverridden: boolean }>();
  const distributableForSavingsFirst = Decimal.max(
    new Decimal(0),
    effectiveIncome.minus(plannedSavings)
  );

  for (const cat of categories.filter((c) => c.type === "EXPENSE")) {
    const manualOverride = overrideMap.get(cat.id);
    if (manualOverride !== undefined) {
      targetsByCategory.set(cat.id, { target: manualOverride, isOverridden: true });
      continue;
    }

    if (!cat.active) {
      targetsByCategory.set(cat.id, { target: new Decimal(0), isOverridden: false });
      continue;
    }

    const weight = dec(cat.defaultWeightPct);
    const computed =
      settings.budgetMode === "SAVINGS_FIRST"
        ? totalWeight.gt(0)
          ? roundMoney(distributableForSavingsFirst.mul(weight).div(totalWeight))
          : new Decimal(0)
        : roundMoney(effectiveIncome.mul(weight).div(100));

    targetsByCategory.set(cat.id, { target: computed, isOverridden: false });
  }

  return { effectiveIncome, incomeSource, plannedSavings, targetsByCategory };
}

export function computeMonthlyDashboard(params: {
  yearMonth: number;
  settings: UserSettingsInput;
  categories: CategoryInput[];
  paymentMethods: PaymentMethodInput[];
  transactions: TransactionInput[];
  recurringRules: RecurringRuleInput[];
  installmentContracts: InstallmentContractInput[];
  overrides: MonthlyBudgetOverrideInput[];
}): MonthlyDashboardData {
  const { yearMonth, settings, categories, paymentMethods, overrides } = params;

  const hasDemoDataActive =
    !settings.hasRealData &&
    (params.transactions.some((t) => t.isDemo) ||
      params.recurringRules.some((r) => r.isDemo) ||
      params.installmentContracts.some((c) => c.isDemo));

  const transactions = filterEffectiveRecords(params.transactions, settings.hasRealData);
  const recurringRules = filterEffectiveRecords(params.recurringRules, settings.hasRealData);
  const installmentContracts = filterEffectiveRecords(
    params.installmentContracts,
    settings.hasRealData
  );

  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const paymentMethodMap = new Map(paymentMethods.map((p) => [p.id, p]));

  const currentEntries = getAllEntriesForMonth({
    yearMonth,
    transactions,
    recurringRules,
    installmentContracts,
    categoryMap,
    paymentMethodMap,
  });

  const previousYearMonth = addMonths(yearMonth, -1);
  const prevEntries = getAllEntriesForMonth({
    yearMonth: previousYearMonth,
    transactions,
    recurringRules,
    installmentContracts,
    categoryMap,
    paymentMethodMap,
  });

  const last3Months = [
    addMonths(yearMonth, -3),
    addMonths(yearMonth, -2),
    addMonths(yearMonth, -1),
  ];
  const last3EntriesByCat = new Map<string, Decimal>();
  for (const m of last3Months) {
    const entriesM =
      m === previousYearMonth
        ? prevEntries
        : getAllEntriesForMonth({
            yearMonth: m,
            transactions,
            recurringRules,
            installmentContracts,
            categoryMap,
            paymentMethodMap,
          });
    for (const e of entriesM) {
      if (e.categoryType === "EXPENSE") {
        const cur = last3EntriesByCat.get(e.categoryId) ?? new Decimal(0);
        last3EntriesByCat.set(e.categoryId, cur.plus(dec(e.amount)));
      }
    }
  }

  const recurringIncomeSum = sumDec(
    currentEntries
      .filter((e) => e.originType === "RECURRING" && e.categoryType === "INCOME")
      .map((e) => e.amount)
  );

  const budgetResult = computeMonthlyBudgets({
    yearMonth,
    settings,
    categories,
    overrides,
    recurringIncomeSum,
  });

  let totalIncome = new Decimal(0);
  let fixedIncome = new Decimal(0);
  let variableIncome = new Decimal(0);
  let totalExpense = new Decimal(0);
  let fixedExpense = new Decimal(0);
  let variableExpense = new Decimal(0);
  let totalSaved = new Decimal(0);
  let totalWithdrawn = new Decimal(0);
  const realizedByCategory = new Map<string, Decimal>();

  for (const e of currentEntries) {
    const amt = dec(e.amount);
    if (e.categoryType === "INCOME") {
      totalIncome = totalIncome.plus(amt);
      if (e.expenseNature === "FIXED") fixedIncome = fixedIncome.plus(amt);
      else variableIncome = variableIncome.plus(amt);
    } else if (e.categoryType === "EXPENSE") {
      totalExpense = totalExpense.plus(amt);
      if (e.expenseNature === "FIXED") fixedExpense = fixedExpense.plus(amt);
      else variableExpense = variableExpense.plus(amt);
      const prevCat = realizedByCategory.get(e.categoryId) ?? new Decimal(0);
      realizedByCategory.set(e.categoryId, prevCat.plus(amt));
    } else if (e.categoryType === "SAVE") {
      totalSaved = totalSaved.plus(amt);
    } else if (e.categoryType === "WITHDRAW") {
      totalWithdrawn = totalWithdrawn.plus(amt);
    }
  }

  const prevIncome = sumDec(
    prevEntries.filter((e) => e.categoryType === "INCOME").map((e) => e.amount)
  );
  const prevExpense = sumDec(
    prevEntries.filter((e) => e.categoryType === "EXPENSE").map((e) => e.amount)
  );
  const prevBalanceBeforeReserve = prevIncome.minus(prevExpense);
  const previousSavingsRatePct = prevIncome.gt(0)
    ? prevBalanceBeforeReserve.div(prevIncome).mul(100).toDecimalPlaces(2).toNumber()
    : 0;

  const balanceBeforeReserve = totalIncome.minus(totalExpense);
  const balanceAfterReserve = totalIncome
    .minus(totalExpense)
    .minus(totalSaved)
    .plus(totalWithdrawn);

  const savingsRatePct = totalIncome.gt(0)
    ? balanceBeforeReserve.div(totalIncome).mul(100).toDecimalPlaces(2).toNumber()
    : 0;
  const savingsRateDeltaPts = new Decimal(savingsRatePct)
    .minus(previousSavingsRatePct)
    .toDecimalPlaces(2)
    .toNumber();

  const warningThresholdDec = dec(settings.warningThresholdPct);
  const warningThresholdPct = warningThresholdDec.mul(100).toDecimalPlaces(2).toNumber();

  const categoryRows: CategoryBudgetRow[] = [];
  let totalExpenseBudget = new Decimal(0);
  let fixedTargetSum = new Decimal(0);
  let variableTargetSum = new Decimal(0);

  for (const cat of categories.filter((c) => c.type === "EXPENSE")) {
    const budgetInfo = budgetResult.targetsByCategory.get(cat.id) ?? {
      target: new Decimal(0),
      isOverridden: false,
    };
    const realized = realizedByCategory.get(cat.id) ?? new Decimal(0);
    if (!cat.active && realized.eq(0) && budgetInfo.target.eq(0)) continue;

    totalExpenseBudget = totalExpenseBudget.plus(budgetInfo.target);
    if (cat.expenseNature === "FIXED") fixedTargetSum = fixedTargetSum.plus(budgetInfo.target);
    else variableTargetSum = variableTargetSum.plus(budgetInfo.target);

    const avg3 = roundMoney((last3EntriesByCat.get(cat.id) ?? new Decimal(0)).div(3));
    let consumedPct = 0;
    let status: BudgetStatus = "DENTRO";

    if (budgetInfo.target.gt(0)) {
      consumedPct = realized.div(budgetInfo.target).mul(100).toDecimalPlaces(2).toNumber();
      if (realized.gt(budgetInfo.target)) status = "ESTOUROU";
      else if (realized.div(budgetInfo.target).gte(warningThresholdDec)) status = "ATENCAO";
      else status = "DENTRO";
    } else if (realized.gt(0)) {
      consumedPct = 100;
      status = "ESTOUROU";
    }

    categoryRows.push({
      categoryId: cat.id,
      categoryName: cat.name,
      color: cat.color,
      expenseNature: cat.expenseNature,
      defaultWeightPct: dec(cat.defaultWeightPct).toNumber(),
      targetAmount: toMoneyNumber(budgetInfo.target),
      isOverridden: budgetInfo.isOverridden,
      avgLast3Months: toMoneyNumber(avg3),
      realizedAmount: toMoneyNumber(realized),
      consumedPct,
      remainingAmount: toMoneyNumber(budgetInfo.target.minus(realized)),
      status,
    });
  }

  categoryRows.sort((a, b) => b.realizedAmount - a.realizedAmount || b.targetAmount - a.targetAmount);
  const alerts = categoryRows.filter((r) => r.status === "ATENCAO" || r.status === "ESTOUROU");

  const creditCardInvoices: CreditCardInvoiceSummary[] = [];
  const { year: compYear, month: compMonth } = fromYearMonth(yearMonth);

  for (const pm of paymentMethods.filter((p) => p.isCreditCard)) {
    const cardItems = currentEntries.filter((e) => e.paymentMethodId === pm.id);
    if (!pm.active && cardItems.length === 0) continue;

    const totalCard = cardItems.reduce((acc, item) => {
      if (item.categoryType === "INCOME") return acc.minus(dec(item.amount));
      return acc.plus(dec(item.amount));
    }, new Decimal(0));

    creditCardInvoices.push({
      paymentMethodId: pm.id,
      cardName: pm.name,
      closingDay: pm.closingDay,
      dueDay: pm.dueDay,
      competenceYearMonth: yearMonth,
      dueDate: buildIsoDate(compYear, compMonth, pm.dueDay ?? 10),
      totalAmount: toMoneyNumber(totalCard),
      itemsCount: cardItems.length,
      items: cardItems,
    });
  }

  return {
    yearMonth,
    previousYearMonth,
    hasDemoDataActive,
    warningThresholdPct,
    effectiveIncome: toMoneyNumber(budgetResult.effectiveIncome),
    incomeSource: budgetResult.incomeSource,
    plannedSavings: toMoneyNumber(budgetResult.plannedSavings),
    budgetMode: settings.budgetMode,
    summary: {
      totalIncome: toMoneyNumber(totalIncome),
      fixedIncome: toMoneyNumber(fixedIncome),
      variableIncome: toMoneyNumber(variableIncome),
      totalExpense: toMoneyNumber(totalExpense),
      fixedExpense: toMoneyNumber(fixedExpense),
      variableExpense: toMoneyNumber(variableExpense),
      totalSaved: toMoneyNumber(totalSaved),
      totalWithdrawn: toMoneyNumber(totalWithdrawn),
      balanceBeforeReserve: toMoneyNumber(balanceBeforeReserve),
      balanceAfterReserve: toMoneyNumber(balanceAfterReserve),
      savingsRatePct,
      previousSavingsRatePct,
      savingsRateDeltaPts,
      totalExpenseBudget: toMoneyNumber(totalExpenseBudget),
      remainingBudgetToSpend: toMoneyNumber(totalExpenseBudget.minus(totalExpense)),
    },
    natureComparison: {
      fixed: {
        target: toMoneyNumber(fixedTargetSum),
        realized: toMoneyNumber(fixedExpense),
        pct: pctOf(fixedExpense, fixedTargetSum),
      },
      variable: {
        target: toMoneyNumber(variableTargetSum),
        realized: toMoneyNumber(variableExpense),
        pct: pctOf(variableExpense, variableTargetSum),
      },
    },
    categories: categoryRows,
    alerts,
    creditCardInvoices,
    entries: currentEntries,
  };
}

export function computeEmergencyFund(params: {
  referenceYearMonth: number;
  settings: UserSettingsInput;
  categories: CategoryInput[];
  paymentMethods: PaymentMethodInput[];
  transactions: TransactionInput[];
  recurringRules: RecurringRuleInput[];
  installmentContracts: InstallmentContractInput[];
  overrides: MonthlyBudgetOverrideInput[];
}): EmergencyFundData {
  const { referenceYearMonth, settings, categories, paymentMethods, overrides } = params;

  const transactions = filterEffectiveRecords(params.transactions, settings.hasRealData);
  const recurringRules = filterEffectiveRecords(params.recurringRules, settings.hasRealData);
  const installmentContracts = filterEffectiveRecords(
    params.installmentContracts,
    settings.hasRealData
  );

  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const paymentMethodMap = new Map(paymentMethods.map((p) => [p.id, p]));

  const trailing3 = [
    addMonths(referenceYearMonth, -3),
    addMonths(referenceYearMonth, -2),
    addMonths(referenceYearMonth, -1),
  ];

  const expenseForMonth = (ym: number): Decimal => {
    const entries = getAllEntriesForMonth({
      yearMonth: ym,
      transactions,
      recurringRules,
      installmentContracts,
      categoryMap,
      paymentMethodMap,
    });
    return sumDec(entries.filter((e) => e.categoryType === "EXPENSE").map((e) => e.amount));
  };

  let breakdown = trailing3.map((ym) => ({
    yearMonth: ym,
    expense: toMoneyNumber(expenseForMonth(ym)),
  }));

  const sumLast3 = sumDec(breakdown.map((b) => b.expense));
  let avgMonthlyExpense = roundMoney(sumLast3.div(3));

  if (sumLast3.eq(0)) {
    const currentExpense = expenseForMonth(referenceYearMonth);
    if (currentExpense.gt(0)) {
      avgMonthlyExpense = roundMoney(currentExpense);
      breakdown = [
        { yearMonth: addMonths(referenceYearMonth, -2), expense: 0 },
        { yearMonth: addMonths(referenceYearMonth, -1), expense: 0 },
        { yearMonth: referenceYearMonth, expense: toMoneyNumber(currentExpense) },
      ];
    }
  }

  const coverageMonthsTarget = Math.max(1, settings.emergencyFundMonths || 3);
  const idealTarget = roundMoney(avgMonthlyExpense.mul(coverageMonthsTarget));

  const movements: ProjectedEntry[] = [];
  let totalSaved = new Decimal(0);
  let totalWithdrawn = new Decimal(0);

  for (const tx of transactions) {
    if (tx.competenceYearMonth > referenceYearMonth) continue;
    const cat = categoryMap.get(tx.categoryId);
    const pm = paymentMethodMap.get(tx.paymentMethodId);
    if (!cat || !pm) continue;
    if (cat.type !== "SAVE" && cat.type !== "WITHDRAW") continue;

    const amt = dec(tx.amount);
    if (cat.type === "SAVE") totalSaved = totalSaved.plus(amt);
    else totalWithdrawn = totalWithdrawn.plus(amt);

    movements.push({
      id: tx.id,
      originType: tx.originType,
      originId: tx.originId ?? tx.id,
      description: tx.description,
      categoryId: cat.id,
      categoryName: cat.name,
      categoryType: cat.type,
      expenseNature: cat.expenseNature,
      paymentMethodId: pm.id,
      paymentMethodName: pm.name,
      isCreditCard: pm.isCreditCard,
      amount: toMoneyNumber(amt),
      transactionDate: toIsoDateString(tx.transactionDate),
      competenceYearMonth: tx.competenceYearMonth,
      notes: tx.notes,
    });
  }

  for (const rule of recurringRules) {
    if (!rule.active) continue;
    const cat = categoryMap.get(rule.categoryId);
    const pm = paymentMethodMap.get(rule.paymentMethodId);
    if (!cat || !pm) continue;
    if (cat.type !== "SAVE" && cat.type !== "WITHDRAW") continue;

    const maxYM =
      rule.endYearMonth !== null
        ? Math.min(rule.endYearMonth, referenceYearMonth)
        : referenceYearMonth;

    let cursor = rule.startYearMonth;
    let safety = 0;
    while (cursor <= maxYM && safety < 240) {
      safety++;
      const { year, month } = fromYearMonth(cursor);
      const txDate = buildIsoDate(year, month, rule.dayOfMonth);
      const competence = calculateCreditCardCompetence(txDate, pm);
      if (competence <= referenceYearMonth) {
        const amt = dec(rule.amount);
        if (cat.type === "SAVE") totalSaved = totalSaved.plus(amt);
        else totalWithdrawn = totalWithdrawn.plus(amt);

        movements.push({
          id: `rec_${rule.id}_${cursor}`,
          originType: "RECURRING",
          originId: rule.id,
          description: rule.description,
          categoryId: cat.id,
          categoryName: cat.name,
          categoryType: cat.type,
          expenseNature: cat.expenseNature,
          paymentMethodId: pm.id,
          paymentMethodName: pm.name,
          isCreditCard: pm.isCreditCard,
          amount: toMoneyNumber(amt),
          transactionDate: txDate,
          competenceYearMonth: competence,
        });
      }
      cursor = addMonths(cursor, 1);
    }
  }

  movements.sort((a, b) => b.transactionDate.localeCompare(a.transactionDate));

  const initialBalance = roundMoney(settings.initialEmergencyFund);
  const currentBalance = roundMoney(initialBalance.plus(totalSaved).minus(totalWithdrawn));
  const missingAmount = Decimal.max(new Decimal(0), idealTarget.minus(currentBalance));
  const achievedPct = idealTarget.gt(0)
    ? currentBalance.div(idealTarget).mul(100).toDecimalPlaces(2).toNumber()
    : currentBalance.gt(0)
      ? 100
      : 0;
  const monthsCovered = avgMonthlyExpense.gt(0)
    ? currentBalance.div(avgMonthlyExpense).toDecimalPlaces(2).toNumber()
    : 0;

  const currentEntries = getAllEntriesForMonth({
    yearMonth: referenceYearMonth,
    transactions,
    recurringRules,
    installmentContracts,
    categoryMap,
    paymentMethodMap,
  });
  const recurringIncomeSum = sumDec(
    currentEntries
      .filter((e) => e.originType === "RECURRING" && e.categoryType === "INCOME")
      .map((e) => e.amount)
  );
  const budget = computeMonthlyBudgets({
    yearMonth: referenceYearMonth,
    settings,
    categories,
    overrides,
    recurringIncomeSum,
  });

  const totalExpenseTarget = sumDec(
    Array.from(budget.targetsByCategory.values()).map((v) => v.target)
  );
  const billsFirstLeftover = Decimal.max(
    new Decimal(0),
    budget.effectiveIncome.minus(totalExpenseTarget)
  );

  const plannedMonthlyContribution =
    settings.budgetMode === "SAVINGS_FIRST"
      ? budget.plannedSavings
      : billsFirstLeftover.gt(0)
        ? billsFirstLeftover
        : budget.plannedSavings;

  let estimatedMonthsToComplete: number | null = null;
  let estimatedCompletionYearMonth: number | null = null;

  if (missingAmount.eq(0) && idealTarget.gt(0)) {
    estimatedMonthsToComplete = 0;
    estimatedCompletionYearMonth = referenceYearMonth;
  } else if (missingAmount.gt(0) && plannedMonthlyContribution.gt(0)) {
    estimatedMonthsToComplete = Math.ceil(
      missingAmount.div(plannedMonthlyContribution).toNumber()
    );
    estimatedCompletionYearMonth = addMonths(referenceYearMonth, estimatedMonthsToComplete);
  }

  return {
    referenceYearMonth,
    initialBalance: toMoneyNumber(initialBalance),
    totalSaved: toMoneyNumber(totalSaved),
    totalWithdrawn: toMoneyNumber(totalWithdrawn),
    currentBalance: toMoneyNumber(currentBalance),
    avgMonthlyExpenseLast3: toMoneyNumber(avgMonthlyExpense),
    last3MonthsBreakdown: breakdown,
    coverageMonthsTarget,
    idealTarget: toMoneyNumber(idealTarget),
    achievedPct,
    missingAmount: toMoneyNumber(missingAmount),
    monthsCovered,
    plannedMonthlyContribution: toMoneyNumber(plannedMonthlyContribution),
    estimatedMonthsToComplete,
    estimatedCompletionYearMonth,
    movements,
  };
}

export function computeAnnualReport(params: {
  year: number;
  settings: UserSettingsInput;
  categories: CategoryInput[];
  paymentMethods: PaymentMethodInput[];
  transactions: TransactionInput[];
  recurringRules: RecurringRuleInput[];
  installmentContracts: InstallmentContractInput[];
}): AnnualReportData {
  const { year, settings, categories, paymentMethods } = params;

  const transactions = filterEffectiveRecords(params.transactions, settings.hasRealData);
  const recurringRules = filterEffectiveRecords(params.recurringRules, settings.hasRealData);
  const installmentContracts = filterEffectiveRecords(
    params.installmentContracts,
    settings.hasRealData
  );

  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const paymentMethodMap = new Map(paymentMethods.map((p) => [p.id, p]));

  const startOfYearYM = toYearMonth(year, 1);
  let runningEmergencyBalance = roundMoney(settings.initialEmergencyFund);

  for (const tx of transactions) {
    if (tx.competenceYearMonth >= startOfYearYM) continue;
    const cat = categoryMap.get(tx.categoryId);
    if (!cat) continue;
    if (cat.type === "SAVE") runningEmergencyBalance = runningEmergencyBalance.plus(dec(tx.amount));
    if (cat.type === "WITHDRAW")
      runningEmergencyBalance = runningEmergencyBalance.minus(dec(tx.amount));
  }

  for (const rule of recurringRules) {
    if (!rule.active) continue;
    const cat = categoryMap.get(rule.categoryId);
    const pm = paymentMethodMap.get(rule.paymentMethodId);
    if (!cat || !pm) continue;
    if (cat.type !== "SAVE" && cat.type !== "WITHDRAW") continue;

    const priorEndYM = addMonths(startOfYearYM, -1);
    const maxYM =
      rule.endYearMonth !== null ? Math.min(rule.endYearMonth, priorEndYM) : priorEndYM;
    let cursor = rule.startYearMonth;
    let safety = 0;
    while (cursor <= maxYM && safety < 240) {
      safety++;
      const { year: cy, month: cm } = fromYearMonth(cursor);
      const txDate = buildIsoDate(cy, cm, rule.dayOfMonth);
      const competence = calculateCreditCardCompetence(txDate, pm);
      if (competence < startOfYearYM) {
        if (cat.type === "SAVE")
          runningEmergencyBalance = runningEmergencyBalance.plus(dec(rule.amount));
        else runningEmergencyBalance = runningEmergencyBalance.minus(dec(rule.amount));
      }
      cursor = addMonths(cursor, 1);
    }
  }

  const catMonthlyMap = new Map<string, Decimal[]>();
  for (const c of categories) {
    catMonthlyMap.set(
      c.id,
      Array.from({ length: 12 }, () => new Decimal(0))
    );
  }

  const months: AnnualReportData["months"] = [];
  let sumIncome = new Decimal(0);
  let sumExpense = new Decimal(0);
  let sumSaved = new Decimal(0);
  let sumWithdrawn = new Decimal(0);

  for (let m = 1; m <= 12; m++) {
    const ym = toYearMonth(year, m);
    const entries = getAllEntriesForMonth({
      yearMonth: ym,
      transactions,
      recurringRules,
      installmentContracts,
      categoryMap,
      paymentMethodMap,
    });

    let inc = new Decimal(0);
    let exp = new Decimal(0);
    let sav = new Decimal(0);
    let wit = new Decimal(0);

    for (const e of entries) {
      const amt = dec(e.amount);
      const arr = catMonthlyMap.get(e.categoryId);
      if (arr) arr[m - 1] = arr[m - 1].plus(amt);

      if (e.categoryType === "INCOME") inc = inc.plus(amt);
      else if (e.categoryType === "EXPENSE") exp = exp.plus(amt);
      else if (e.categoryType === "SAVE") sav = sav.plus(amt);
      else if (e.categoryType === "WITHDRAW") wit = wit.plus(amt);
    }

    runningEmergencyBalance = runningEmergencyBalance.plus(sav).minus(wit);
    const balBefore = inc.minus(exp);
    const balAfter = inc.minus(exp).minus(sav).plus(wit);
    const savRate = inc.gt(0) ? balBefore.div(inc).mul(100).toDecimalPlaces(2).toNumber() : 0;

    sumIncome = sumIncome.plus(inc);
    sumExpense = sumExpense.plus(exp);
    sumSaved = sumSaved.plus(sav);
    sumWithdrawn = sumWithdrawn.plus(wit);

    months.push({
      yearMonth: ym,
      month: m,
      label: MONTH_SHORT_PT[m - 1],
      income: toMoneyNumber(inc),
      expense: toMoneyNumber(exp),
      saved: toMoneyNumber(sav),
      withdrawn: toMoneyNumber(wit),
      balanceBeforeReserve: toMoneyNumber(balBefore),
      balanceAfterReserve: toMoneyNumber(balAfter),
      savingsRatePct: savRate,
      emergencyFundBalance: toMoneyNumber(runningEmergencyBalance),
    });
  }

  const totalBalanceBefore = sumIncome.minus(sumExpense);
  const totalBalanceAfter = sumIncome.minus(sumExpense).minus(sumSaved).plus(sumWithdrawn);
  const totalSavingsRate = sumIncome.gt(0)
    ? totalBalanceBefore.div(sumIncome).mul(100).toDecimalPlaces(2).toNumber()
    : 0;

  const byCategory: AnnualReportData["byCategory"] = [];
  for (const cat of categories) {
    const arr = catMonthlyMap.get(cat.id) ?? [];
    const total = sumDec(arr);
    if (!cat.active && total.eq(0)) continue;
    byCategory.push({
      categoryId: cat.id,
      categoryName: cat.name,
      type: cat.type,
      expenseNature: cat.expenseNature,
      color: cat.color,
      monthly: arr.map((v) => toMoneyNumber(v)),
      total: toMoneyNumber(total),
      average: toMoneyNumber(total.div(12)),
    });
  }

  const typeOrder = { INCOME: 0, EXPENSE: 1, SAVE: 2, WITHDRAW: 3 };
  byCategory.sort((a, b) => typeOrder[a.type] - typeOrder[b.type] || b.total - a.total);

  return {
    year,
    months,
    totals: {
      income: toMoneyNumber(sumIncome),
      expense: toMoneyNumber(sumExpense),
      saved: toMoneyNumber(sumSaved),
      withdrawn: toMoneyNumber(sumWithdrawn),
      balanceBeforeReserve: toMoneyNumber(totalBalanceBefore),
      balanceAfterReserve: toMoneyNumber(totalBalanceAfter),
      savingsRatePct: totalSavingsRate,
      endingEmergencyFundBalance: toMoneyNumber(runningEmergencyBalance),
    },
    byCategory,
  };
}
