import { addMonths, currentYearMonth, fromYearMonth, toUTCDate } from "./date";
import { calculateCreditCardCompetence } from "./finance-engine";
import { prisma } from "./prisma";

/**
 * RF01.4 — Conjunto padrão de categorias pré-configuradas
 * RF03.3 — Pesos percentuais sugeridos (Moradia 30%, Alimentação 18%, Transporte 12%, Saúde 10%, Lazer 8%, Educação 7%, Outros 5%)
 */
export const DEFAULT_CATEGORIES = [
  // Despesas
  { name: "Moradia", type: "EXPENSE", expenseNature: "FIXED", defaultWeightPct: 30, color: "#0f766e" },
  { name: "Alimentação", type: "EXPENSE", expenseNature: "VARIABLE", defaultWeightPct: 18, color: "#ea580c" },
  { name: "Transporte", type: "EXPENSE", expenseNature: "VARIABLE", defaultWeightPct: 12, color: "#0284c7" },
  { name: "Saúde", type: "EXPENSE", expenseNature: "VARIABLE", defaultWeightPct: 10, color: "#dc2626" },
  { name: "Lazer", type: "EXPENSE", expenseNature: "VARIABLE", defaultWeightPct: 8, color: "#9333ea" },
  { name: "Educação", type: "EXPENSE", expenseNature: "FIXED", defaultWeightPct: 7, color: "#2563eb" },
  { name: "Outros", type: "EXPENSE", expenseNature: "VARIABLE", defaultWeightPct: 5, color: "#64748b" },
  // Receitas
  { name: "Salário", type: "INCOME", expenseNature: "FIXED", defaultWeightPct: 0, color: "#16a34a" },
  { name: "Freelance", type: "INCOME", expenseNature: "VARIABLE", defaultWeightPct: 0, color: "#059669" },
  { name: "Outras receitas", type: "INCOME", expenseNature: "VARIABLE", defaultWeightPct: 0, color: "#10b981" },
  // Reserva
  { name: "Reserva de emergência", type: "SAVE", expenseNature: null, defaultWeightPct: 0, color: "#0d9488" },
  { name: "Retirada da reserva", type: "WITHDRAW", expenseNature: null, defaultWeightPct: 0, color: "#d97706" },
] as const;

/**
 * RF02.1 — Formas de pagamento à vista/bancárias padrão
 */
export const DEFAULT_PAYMENT_METHODS = [
  { name: "Pix", isCreditCard: false, closingDay: null, dueDay: null },
  { name: "Débito", isCreditCard: false, closingDay: null, dueDay: null },
  { name: "Dinheiro", isCreditCard: false, closingDay: null, dueDay: null },
  { name: "Boleto", isCreditCard: false, closingDay: null, dueDay: null },
  { name: "Transferência", isCreditCard: false, closingDay: null, dueDay: null },
] as const;

/**
 * Inicializa uma nova conta de usuário com categorias, formas de pagamento e configurações padrão.
 */
export async function initializeNewUserAccount(userId: string) {
  await prisma.$transaction([
    prisma.userSettings.upsert({
      where: { userId },
      update: {},
      create: {
        userId,
        monthlyIncomeEstimate: 0,
        monthlySavingsGoal: 10,
        savingsGoalType: "PERCENT",
        budgetMode: "BILLS_FIRST",
        initialEmergencyFund: 0,
        emergencyFundMonths: 3,
        warningThresholdPct: 0.85,
        onboardingCompleted: false,
        hasRealData: false,
      },
    }),
    prisma.category.createMany({
      data: DEFAULT_CATEGORIES.map((c) => ({
        userId,
        name: c.name,
        type: c.type,
        expenseNature: c.expenseNature,
        defaultWeightPct: c.defaultWeightPct,
        color: c.color,
        active: true,
      })),
    }),
    prisma.paymentMethod.createMany({
      data: DEFAULT_PAYMENT_METHODS.map((pm) => ({
        userId,
        name: pm.name,
        isCreditCard: pm.isCreditCard,
        closingDay: pm.closingDay,
        dueDay: pm.dueDay,
        active: true,
      })),
    }),
  ]);
}

/**
 * RN03 — Carrega registros de demonstração marcados com isDemo = true para exploração rápida.
 * Assim que o usuário criar qualquer lançamento real, hasRealData = true e esses exemplos
 * deixam automaticamente de contaminar os cálculos reais.
 */
export async function seedDemoDataForUser(userId: string) {
  const categories = await prisma.category.findMany({ where: { userId } });
  const paymentMethods = await prisma.paymentMethod.findMany({ where: { userId } });

  const findCat = (name: string) => categories.find((c) => c.name === name)?.id;
  const findPm = (name: string) => paymentMethods.find((p) => p.name === name)?.id;

  let card = paymentMethods.find((p) => p.isCreditCard);
  if (!card) {
    card = await prisma.paymentMethod.create({
      data: {
        userId,
        name: "Cartão Principal (Exemplo)",
        isCreditCard: true,
        closingDay: 25,
        dueDay: 5,
        active: true,
      },
    });
  }

  const nowYM = currentYearMonth();
  const start3MonthsAgo = addMonths(nowYM, -3);

  const salarioId = findCat("Salário");
  const freelanceId = findCat("Freelance");
  const moradiaId = findCat("Moradia");
  const alimentacaoId = findCat("Alimentação");
  const transporteId = findCat("Transporte");
  const saudeId = findCat("Saúde");
  const lazerId = findCat("Lazer");
  const educacaoId = findCat("Educação");
  const outrosId = findCat("Outros");
  const reservaId = findCat("Reserva de emergência");

  const pixId = findPm("Pix") ?? paymentMethods[0]?.id;
  const debitoId = findPm("Débito") ?? pixId;
  const boletoId = findPm("Boleto") ?? pixId;
  const transfId = findPm("Transferência") ?? pixId;

  if (!salarioId || !moradiaId || !alimentacaoId || !pixId) return;

  await prisma.userSettings.update({
    where: { userId },
    data: {
      monthlyIncomeEstimate: 7500,
      monthlySavingsGoal: 15,
      savingsGoalType: "PERCENT",
      budgetMode: "BILLS_FIRST",
      initialEmergencyFund: 6500,
      emergencyFundMonths: 6,
      warningThresholdPct: 0.85,
      onboardingCompleted: true,
      hasRealData: false,
    },
  });

  // Limpa demos anteriores antes de recriar
  await clearDemoDataForUser(userId, false);

  // Recorrências (Fixos) de demonstração
  const recurringData = [
    {
      categoryId: salarioId,
      paymentMethodId: transfId!,
      description: "Salário Mensal",
      amount: 7500,
      dayOfMonth: 5,
      startYearMonth: start3MonthsAgo,
    },
    {
      categoryId: moradiaId,
      paymentMethodId: boletoId!,
      description: "Aluguel + Condomínio",
      amount: 2100,
      dayOfMonth: 10,
      startYearMonth: start3MonthsAgo,
    },
    ...(educacaoId
      ? [
          {
            categoryId: educacaoId,
            paymentMethodId: card.id,
            description: "Curso de Pós-Graduação",
            amount: 420,
            dayOfMonth: 12,
            startYearMonth: start3MonthsAgo,
          },
        ]
      : []),
    ...(saudeId
      ? [
          {
            categoryId: saudeId,
            paymentMethodId: boletoId!,
            description: "Plano de Saúde",
            amount: 490,
            dayOfMonth: 15,
            startYearMonth: start3MonthsAgo,
          },
        ]
      : []),
  ];

  await prisma.recurringRule.createMany({
    data: recurringData.map((r) => ({
      ...r,
      userId,
      endYearMonth: null,
      active: true,
      isDemo: true,
    })),
  });

  // Parcelamentos de demonstração
  const ref2Ago = fromYearMonth(addMonths(nowYM, -2));
  const notebookDate = toUTCDate(`${ref2Ago.year}-${String(ref2Ago.month).padStart(2, "0")}-14`);
  const notebookFirstComp = calculateCreditCardCompetence(notebookDate, card);

  if (outrosId) {
    await prisma.installmentContract.create({
      data: {
        userId,
        categoryId: outrosId,
        paymentMethodId: card.id,
        contractName: "Notebook Trabalho",
        installmentAmount: 389.9,
        totalInstallments: 10,
        paidInstallmentsInitial: 0,
        referenceDate: notebookDate,
        firstCompetenceYearMonth: notebookFirstComp,
        isDemo: true,
      },
    });
  }

  // Lançamentos avulsos dos últimos 3 meses + mês atual
  const txRows: Array<{
    userId: string;
    categoryId: string;
    paymentMethodId: string;
    description: string;
    amount: number;
    transactionDate: Date;
    competenceYearMonth: number;
    notes: string | null;
    originType: string;
    isDemo: boolean;
  }> = [];

  for (let offset = -3; offset <= 0; offset++) {
    const ym = addMonths(nowYM, offset);
    const { year, month } = fromYearMonth(ym);
    const makeDate = (d: number) =>
      toUTCDate(`${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`);

    const addTx = (
      categoryId: string | undefined,
      pm: { id: string; isCreditCard: boolean; closingDay: number | null; dueDay: number | null },
      description: string,
      amount: number,
      day: number,
      notes: string | null = null
    ) => {
      if (!categoryId) return;
      const dt = makeDate(day);
      txRows.push({
        userId,
        categoryId,
        paymentMethodId: pm.id,
        description,
        amount,
        transactionDate: dt,
        competenceYearMonth: calculateCreditCardCompetence(dt, pm),
        notes,
        originType: "MANUAL",
        isDemo: true,
      });
    };

    const pixPm = { id: pixId, isCreditCard: false, closingDay: null, dueDay: null };
    const debPm = { id: debitoId!, isCreditCard: false, closingDay: null, dueDay: null };

    addTx(alimentacaoId, debPm, "Supermercado Mensal", 820 + offset * 30, 8, "Compras do mês");
    addTx(alimentacaoId, card, "Restaurantes e Cafés", 340, 14, null);
    addTx(transporteId, pixPm, "Combustível / Mobilidade", 460, 11, null);
    addTx(lazerId, card, "Cinema e Streaming", 230, 18, null);
    addTx(saudeId, debPm, "Farmácia", 145, 19, null);
    addTx(reservaId, pixPm, "Aporte Mensal Tesouro Selic", 950, 6, "Reserva de emergência");
    if (offset === -1 || offset === 0) {
      addTx(freelanceId, pixPm, "Projeto Consultoria Extra", 1100, 16, null);
    }
  }

  if (txRows.length > 0) {
    await prisma.transaction.createMany({ data: txRows });
  }
}

export async function clearDemoDataForUser(userId: string, markReal = true) {
  await prisma.$transaction([
    prisma.transaction.deleteMany({ where: { userId, isDemo: true } }),
    prisma.recurringRule.deleteMany({ where: { userId, isDemo: true } }),
    prisma.installmentContract.deleteMany({ where: { userId, isDemo: true } }),
    ...(markReal
      ? [
          prisma.userSettings.updateMany({
            where: { userId },
            data: { hasRealData: true },
          }),
        ]
      : []),
  ]);
}
