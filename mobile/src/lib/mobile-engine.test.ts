import Decimal from "decimal.js";
import { describe, expect, it } from "vitest";
import { buildTransactionsCSV, parseCSVTransactions, parseOFX } from "./csv-ofx";
import {
  calculateCreditCardCompetence,
  computeAnnualReport,
  computeEmergencyFund,
  computeInstallmentContract,
  computeMonthlyBudgets,
  computeMonthlyDashboard,
} from "./finance-engine";
import { parseMoneyInput, roundMoney } from "./money";
import type { CategoryInput, PaymentMethodInput, UserSettingsInput } from "./types";

const cats: CategoryInput[] = [
  { id: "c1", name: "Moradia", type: "EXPENSE", expenseNature: "FIXED", defaultWeightPct: 30, color: "#0f766e", active: true },
  { id: "c2", name: "Alimentação", type: "EXPENSE", expenseNature: "VARIABLE", defaultWeightPct: 20, color: "#ea580c", active: true },
  { id: "c3", name: "Salário", type: "INCOME", expenseNature: "FIXED", defaultWeightPct: 0, color: "#16a34a", active: true },
  { id: "c4", name: "Reserva de emergência", type: "SAVE", expenseNature: null, defaultWeightPct: 0, color: "#0d9488", active: true },
];

const pms: PaymentMethodInput[] = [
  { id: "p1", name: "Pix", isCreditCard: false, closingDay: null, dueDay: null, active: true },
  { id: "p2", name: "Cartão F25/V05", isCreditCard: true, closingDay: 25, dueDay: 5, active: true },
];

const settings: UserSettingsInput = {
  monthlyIncomeEstimate: 5000,
  monthlySavingsGoal: 20,
  savingsGoalType: "PERCENT",
  budgetMode: "SAVINGS_FIRST",
  initialEmergencyFund: 2000,
  emergencyFundMonths: 6,
  warningThresholdPct: 0.85,
  onboardingCompleted: true,
  hasRealData: true,
};

describe("Mobile Finance Engine & CSV/OFX", () => {
  it("mantém precisão exata com decimal.js (RNF01)", () => {
    expect(roundMoney(parseMoneyInput("0,10").plus(parseMoneyInput("0,20"))).toFixed(2)).toBe("0.30");
  });

  it("aplica regra de competência de cartão RN01", () => {
    expect(calculateCreditCardCompetence("2026-06-24", pms[1])).toBe(202607);
    expect(calculateCreditCardCompetence("2026-06-25", pms[1])).toBe(202608);
  });

  it("calcula modo Reserva Primeiro e precedência de receita fixa (RF03)", () => {
    const res = computeMonthlyBudgets({
      yearMonth: 202607,
      settings,
      categories: cats,
      overrides: [],
      recurringIncomeSum: new Decimal(10000),
    });
    expect(res.effectiveIncome.toNumber()).toBe(10000);
    expect(res.plannedSavings.toNumber()).toBe(2000);
    // 8000 distribuídos em pesos 30 e 20 (soma 50): Moradia = 4800, Alimentação = 3200
    expect(res.targetsByCategory.get("c1")?.target.toNumber()).toBe(4800);
    expect(res.targetsByCategory.get("c2")?.target.toNumber()).toBe(3200);
  });

  it("calcula dashboard, parcelamentos, reserva e relatório anual no mobile", () => {
    const catMap = new Map(cats.map((c) => [c.id, c]));
    const pmMap = new Map(pms.map((p) => [p.id, p]));
    const inst = computeInstallmentContract(
      {
        id: "i1",
        categoryId: "c2",
        paymentMethodId: "p2",
        contractName: "Celular",
        installmentAmount: 300,
        totalInstallments: 10,
        paidInstallmentsInitial: 3,
        referenceDate: "2026-01-10",
        firstCompetenceYearMonth: 202602,
      },
      catMap,
      pmMap,
      new Date("2026-03-01T12:00:00Z")
    );
    expect(inst.paidCount).toBe(3);
    expect(inst.remainingBalance).toBe(2100);

    const dash = computeMonthlyDashboard({
      yearMonth: 202607,
      settings,
      categories: cats,
      paymentMethods: pms,
      transactions: [
        {
          id: "t1",
          categoryId: "c4",
          paymentMethodId: "p1",
          description: "Aporte",
          amount: 1000,
          transactionDate: "2026-07-05",
          competenceYearMonth: 202607,
          notes: null,
          originType: "MANUAL",
          originId: null,
        },
      ],
      recurringRules: [
        {
          id: "r1",
          categoryId: "c3",
          paymentMethodId: "p1",
          description: "Salário",
          amount: 6000,
          dayOfMonth: 5,
          startYearMonth: 202601,
          endYearMonth: null,
          active: true,
        },
        {
          id: "r2",
          categoryId: "c1",
          paymentMethodId: "p1",
          description: "Aluguel",
          amount: 1800,
          dayOfMonth: 10,
          startYearMonth: 202601,
          endYearMonth: null,
          active: true,
        },
      ],
      installmentContracts: [],
      overrides: [],
    });

    expect(dash.summary.totalIncome).toBe(6000);
    expect(dash.summary.totalExpense).toBe(1800);
    expect(dash.summary.totalSaved).toBe(1000);

    const ef = computeEmergencyFund({
      referenceYearMonth: 202607,
      settings,
      categories: cats,
      paymentMethods: pms,
      transactions: [
        {
          id: "t1",
          categoryId: "c4",
          paymentMethodId: "p1",
          description: "Aporte",
          amount: 1000,
          transactionDate: "2026-07-05",
          competenceYearMonth: 202607,
          notes: null,
          originType: "MANUAL",
          originId: null,
        },
      ],
      recurringRules: [
        {
          id: "r2",
          categoryId: "c1",
          paymentMethodId: "p1",
          description: "Aluguel",
          amount: 1800,
          dayOfMonth: 10,
          startYearMonth: 202601,
          endYearMonth: null,
          active: true,
        },
      ],
      installmentContracts: [],
      overrides: [],
    });
    expect(ef.currentBalance).toBe(3000);
    expect(ef.idealTarget).toBe(10800); // 1800 * 6

    const annual = computeAnnualReport({
      year: 2026,
      settings,
      categories: cats,
      paymentMethods: pms,
      transactions: [],
      recurringRules: [],
      installmentContracts: [],
    });
    expect(annual.months).toHaveLength(12);
  });

  it("processa OFX e CSV no mobile", () => {
    const ofx = `<OFX><STMTTRN><TRNTYPE>DEBIT<DTPOSTED>20260510<TRNAMT>-89.90<MEMO>PADARIA</STMTTRN></OFX>`;
    const parsedOfx = parseOFX(ofx);
    expect(parsedOfx).toHaveLength(1);
    expect(parsedOfx[0].amount).toBe(89.9);

    const csv = `Data;Descrição;Valor\n12/05/2026;Farmácia;45,00`;
    const parsedCsv = parseCSVTransactions(csv);
    expect(parsedCsv).toHaveLength(1);
    expect(parsedCsv[0].amount).toBe(45);

    const out = buildTransactionsCSV([]);
    expect(out).toContain("Competência");
  });
});
