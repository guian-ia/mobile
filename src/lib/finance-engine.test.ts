import Decimal from "decimal.js";
import { describe, expect, it } from "vitest";
import {
  calculateCreditCardCompetence,
  computeAnnualReport,
  computeEmergencyFund,
  computeInstallmentContract,
  computeMonthlyBudgets,
  computeMonthlyDashboard,
} from "./finance-engine";
import { parseMoneyInput, roundMoney } from "./money";
import type {
  CategoryInput,
  InstallmentContractInput,
  PaymentMethodInput,
  RecurringRuleInput,
  TransactionInput,
  UserSettingsInput,
} from "./types";

const categories: CategoryInput[] = [
  { id: "c_moradia", name: "Moradia", type: "EXPENSE", expenseNature: "FIXED", defaultWeightPct: 30, color: "#0f766e", active: true },
  { id: "c_alim", name: "Alimentação", type: "EXPENSE", expenseNature: "VARIABLE", defaultWeightPct: 18, color: "#ea580c", active: true },
  { id: "c_transp", name: "Transporte", type: "EXPENSE", expenseNature: "VARIABLE", defaultWeightPct: 12, color: "#0284c7", active: true },
  { id: "c_sal", name: "Salário", type: "INCOME", expenseNature: "FIXED", defaultWeightPct: 0, color: "#16a34a", active: true },
  { id: "c_free", name: "Freelance", type: "INCOME", expenseNature: "VARIABLE", defaultWeightPct: 0, color: "#059669", active: true },
  { id: "c_save", name: "Reserva de emergência", type: "SAVE", expenseNature: null, defaultWeightPct: 0, color: "#0d9488", active: true },
  { id: "c_with", name: "Retirada da reserva", type: "WITHDRAW", expenseNature: null, defaultWeightPct: 0, color: "#d97706", active: true },
];

const paymentMethods: PaymentMethodInput[] = [
  { id: "pm_pix", name: "Pix", isCreditCard: false, closingDay: null, dueDay: null, active: true },
  { id: "pm_card_next", name: "Nubank (F25/V05)", isCreditCard: true, closingDay: 25, dueDay: 5, active: true },
  { id: "pm_card_same", name: "Itaú (F10/V17)", isCreditCard: true, closingDay: 10, dueDay: 17, active: true },
  { id: "pm_card_nocfg", name: "Cartão Sem Datas", isCreditCard: true, closingDay: null, dueDay: null, active: true },
];

const baseSettings: UserSettingsInput = {
  monthlyIncomeEstimate: 5000,
  monthlySavingsGoal: 20,
  savingsGoalType: "PERCENT",
  budgetMode: "BILLS_FIRST",
  initialEmergencyFund: 1000,
  emergencyFundMonths: 3,
  warningThresholdPct: 0.85,
  onboardingCompleted: true,
  hasRealData: true,
};

describe("RNF01 — Precisão Numérica", () => {
  it("evita erros de ponto flutuante em somas e parsing BRL", () => {
    const a = parseMoneyInput("0,10");
    const b = parseMoneyInput("0,20");
    expect(roundMoney(a.plus(b)).toFixed(2)).toBe("0.30");
    expect(parseMoneyInput("R$ 1.234,56").toFixed(2)).toBe("1234.56");
  });
});

describe("RN01 — Regra de Competência de Cartão de Crédito", () => {
  const cardNext = paymentMethods[1]; // F=25, V=5 (V <= F => +1 adicional)
  const cardSame = paymentMethods[2]; // F=10, V=17 (V > F => +0 adicional)
  const cardNoCfg = paymentMethods[3];
  const pix = paymentMethods[0];

  it("aloca corretamente cartão que vence no mês seguinte (F=25, V=5)", () => {
    // Dia 10 < 25 => ciclo Jan + 1 (V<=F) => Fev
    expect(calculateCreditCardCompetence("2026-01-10", cardNext)).toBe(202602);
    // Dia 25 >= 25 => ciclo Fev (+1) + 1 (V<=F) => Mar
    expect(calculateCreditCardCompetence("2026-01-25", cardNext)).toBe(202603);
    // Virada de ano: 26/12/2026 => ciclo Jan/2027 + 1 => Fev/2027
    expect(calculateCreditCardCompetence("2026-12-26", cardNext)).toBe(202702);
  });

  it("aloca corretamente cartão que fecha e vence no mesmo mês (F=10, V=17)", () => {
    expect(calculateCreditCardCompetence("2026-03-09", cardSame)).toBe(202603);
    expect(calculateCreditCardCompetence("2026-03-10", cardSame)).toBe(202604);
  });

  it("usa o mês da compra para não-cartão ou cartão sem fechamento/vencimento", () => {
    expect(calculateCreditCardCompetence("2026-05-28", pix)).toBe(202605);
    expect(calculateCreditCardCompetence("2026-05-28", cardNoCfg)).toBe(202605);
  });
});

describe("RF03 — Motor de Metas e Orçamento", () => {
  it("RF03.4: receitas recorrentes prevalecem sobre a renda estimada", () => {
    const res = computeMonthlyBudgets({
      yearMonth: 202606,
      settings: baseSettings,
      categories,
      overrides: [],
      recurringIncomeSum: new Decimal(8000),
    });
    expect(res.incomeSource).toBe("RECURRING");
    expect(res.effectiveIncome.toNumber()).toBe(8000);
    // Moradia 30% de 8000 = 2400
    expect(res.targetsByCategory.get("c_moradia")?.target.toNumber()).toBe(2400);
  });

  it("RF03.2: Reserva primeiro subtrai meta de economia antes de distribuir categorias", () => {
    const res = computeMonthlyBudgets({
      yearMonth: 202606,
      settings: {
        ...baseSettings,
        budgetMode: "SAVINGS_FIRST",
        monthlyIncomeEstimate: 10000,
        monthlySavingsGoal: 2000,
        savingsGoalType: "FIXED",
      },
      categories,
      overrides: [],
      recurringIncomeSum: new Decimal(0),
    });
    // Sobram 8000 distribuídos proporcionalmente entre pesos 30, 18, 12 (soma = 60)
    // Moradia: 8000 * 30 / 60 = 4000
    expect(res.plannedSavings.toNumber()).toBe(2000);
    expect(res.targetsByCategory.get("c_moradia")?.target.toNumber()).toBe(4000);
    expect(res.targetsByCategory.get("c_alim")?.target.toNumber()).toBe(2400);
    expect(res.targetsByCategory.get("c_transp")?.target.toNumber()).toBe(1600);
  });

  it("RF03.3: sobrescrita manual prevalece no mês especificado", () => {
    const res = computeMonthlyBudgets({
      yearMonth: 202606,
      settings: baseSettings,
      categories,
      overrides: [{ categoryId: "c_moradia", yearMonth: 202606, targetAmount: 1950 }],
      recurringIncomeSum: new Decimal(0),
    });
    expect(res.targetsByCategory.get("c_moradia")?.target.toNumber()).toBe(1950);
    expect(res.targetsByCategory.get("c_moradia")?.isOverridden).toBe(true);
  });
});

describe("RF06 — Parcelamentos e Financiamentos", () => {
  it("calcula saldo devedor, parcelas restantes, próxima parcela e quitação", () => {
    const catMap = new Map(categories.map((c) => [c.id, c]));
    const pmMap = new Map(paymentMethods.map((p) => [p.id, p]));
    const contract: InstallmentContractInput = {
      id: "inst1",
      categoryId: "c_alim",
      paymentMethodId: "pm_card_next",
      contractName: "Geladeira",
      installmentAmount: 250,
      totalInstallments: 10,
      paidInstallmentsInitial: 2,
      referenceDate: "2026-01-26", // F=25, V=5 => 1ª parcela em 202603 (05/03/2026)
      firstCompetenceYearMonth: 202603,
    };

    const computed = computeInstallmentContract(
      contract,
      catMap,
      pmMap,
      new Date("2026-04-10T12:00:00Z")
    );
    expect(computed.dueCount).toBe(2); // 05/03 e 05/04
    expect(computed.paidCount).toBe(2);
    expect(computed.remainingCount).toBe(8);
    expect(computed.remainingBalance).toBe(2000);
    expect(computed.nextInstallmentLabel).toBe("3/10");
    expect(computed.nextDueDate).toBe("2026-05-05");
    expect(computed.payoffYearMonth).toBe(202612);
    expect(computed.status).toBe("EM_ANDAMENTO");
  });
});

describe("RN02, RN03, RN04, RF07, RF08 e RF09 — Dashboard, Reserva e Anual", () => {
  const recurring: RecurringRuleInput[] = [
    {
      id: "r1",
      categoryId: "c_sal",
      paymentMethodId: "pm_pix",
      description: "Salário",
      amount: 6000,
      dayOfMonth: 5,
      startYearMonth: 202601,
      endYearMonth: null,
      active: true,
      isDemo: false,
    },
    {
      id: "r2",
      categoryId: "c_moradia",
      paymentMethodId: "pm_pix",
      description: "Aluguel",
      amount: 1600,
      dayOfMonth: 10,
      startYearMonth: 202601,
      endYearMonth: null,
      active: true,
      isDemo: false,
    },
  ];

  const transactions: TransactionInput[] = [
    {
      id: "t_demo",
      categoryId: "c_alim",
      paymentMethodId: "pm_pix",
      description: "Exemplo que deve ser ignorado",
      amount: 9999,
      transactionDate: "2026-04-02",
      competenceYearMonth: 202604,
      notes: null,
      originType: "MANUAL",
      originId: null,
      isDemo: true,
    },
    {
      id: "t1",
      categoryId: "c_alim",
      paymentMethodId: "pm_card_same",
      description: "Mercado",
      amount: 1200, // Meta alimentação = 18% de 6000 = 1080 => ESTOUROU!
      transactionDate: "2026-04-05",
      competenceYearMonth: 202604,
      notes: null,
      originType: "MANUAL",
      originId: null,
      isDemo: false,
    },
    {
      id: "t_save",
      categoryId: "c_save",
      paymentMethodId: "pm_pix",
      description: "Aporte Reserva",
      amount: 1000,
      transactionDate: "2026-04-06",
      competenceYearMonth: 202604,
      notes: null,
      originType: "MANUAL",
      originId: null,
      isDemo: false,
    },
    {
      id: "t_with",
      categoryId: "c_with",
      paymentMethodId: "pm_pix",
      description: "Resgate Emergência",
      amount: 200,
      transactionDate: "2026-04-20",
      competenceYearMonth: 202604,
      notes: null,
      originType: "MANUAL",
      originId: null,
      isDemo: false,
    },
  ];

  it("RN02 & RN03 & RN04: separa reserva de despesas/receitas, ignora demo e dispara alertas", () => {
    const dash = computeMonthlyDashboard({
      yearMonth: 202604,
      settings: baseSettings,
      categories,
      paymentMethods,
      transactions,
      recurringRules: recurring,
      installmentContracts: [],
      overrides: [],
    });

    // t_demo (9999) ignorado porque hasRealData = true
    expect(dash.summary.totalIncome).toBe(6000);
    // Despesas: 1600 (Aluguel) + 1200 (Mercado) = 2800 (NÃO inclui Guardar 1000 nem Retirar 200)
    expect(dash.summary.totalExpense).toBe(2800);
    expect(dash.summary.totalSaved).toBe(1000);
    expect(dash.summary.totalWithdrawn).toBe(200);
    expect(dash.summary.balanceBeforeReserve).toBe(3200);
    expect(dash.summary.balanceAfterReserve).toBe(2400);

    // Status Moradia: 1600 / 1800 = 88.89% >= 85% => ATENCAO
    const moradia = dash.categories.find((c) => c.categoryId === "c_moradia");
    expect(moradia?.status).toBe("ATENCAO");

    // Status Alimentação: 1200 / 1080 = 111.11% > 100% => ESTOUROU
    const alim = dash.categories.find((c) => c.categoryId === "c_alim");
    expect(alim?.status).toBe("ESTOUROU");
    expect(dash.alerts.length).toBe(2);

    // Fatura cartão Itaú em 202604 = 1200
    const itauInvoice = dash.creditCardInvoices.find((i) => i.paymentMethodId === "pm_card_same");
    expect(itauInvoice?.totalAmount).toBe(1200);
  });

  it("RF08: calcula corretamente reserva de emergência com saldo inicial + guardar - retirar", () => {
    const ef = computeEmergencyFund({
      referenceYearMonth: 202604,
      settings: baseSettings,
      categories,
      paymentMethods,
      transactions,
      recurringRules: recurring,
      installmentContracts: [],
      overrides: [],
    });

    // Últimos 3 meses (Jan, Fev, Mar): apenas Aluguel 1600/mês => média = 1600
    expect(ef.avgMonthlyExpenseLast3).toBe(1600);
    // Meta ideal = 1600 * 3 = 4800
    expect(ef.idealTarget).toBe(4800);
    // Saldo = 1000 (inicial) + 1000 (guardar) - 200 (retirar) = 1800
    expect(ef.currentBalance).toBe(1800);
    expect(ef.missingAmount).toBe(3000);
    expect(ef.monthsCovered).toBe(1.13);
  });

  it("RF09: gera relatório anual de 12 meses com evolução da reserva acumulada", () => {
    const annual = computeAnnualReport({
      year: 2026,
      settings: baseSettings,
      categories,
      paymentMethods,
      transactions,
      recurringRules: recurring,
      installmentContracts: [],
    });

    expect(annual.months).toHaveLength(12);
    expect(annual.totals.income).toBe(72000); // 6000 * 12
    expect(annual.totals.expense).toBe(20400); // 1600*12 + 1200
    // Antes de abril reserva = 1000; a partir de abril = 1800
    expect(annual.months[2].emergencyFundBalance).toBe(1000);
    expect(annual.months[3].emergencyFundBalance).toBe(1800);
    expect(annual.totals.endingEmergencyFundBalance).toBe(1800);
  });
});
