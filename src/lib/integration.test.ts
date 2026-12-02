import { afterAll, describe, expect, it } from "vitest";
import { hashPassword, isUserAllowedAccess, verifyPassword } from "./auth";
import { toUTCDate } from "./date";
import { calculateCreditCardCompetence } from "./finance-engine";
import {
  getAnnualReportForUser,
  getComputedInstallmentsForUser,
  getEmergencyFundForUser,
  getMonthlyDashboardForUser,
  markUserHasRealData,
} from "./finance-service";
import { prisma } from "./prisma";
import { initializeNewUserAccount, seedDemoDataForUser } from "./seed-user";

const createdUserIds: string[] = [];

afterAll(async () => {
  if (createdUserIds.length > 0) {
    await prisma.user.deleteMany({
      where: { id: { in: createdUserIds } },
    });
  }
  await prisma.$disconnect();
});

describe("Integração End-to-End com SQLite + Prisma", () => {
  it("valida cadastro, isolamento multi-usuário, regras RN01-RN04, dashboard, reserva e relatório anual", async () => {
    const suffix = `${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const hash = await hashPassword("SenhaForte123!");
    expect(await verifyPassword("SenhaForte123!", hash)).toBe(true);

    const userA = await prisma.user.create({
      data: {
        name: "Usuário A",
        email: `user_a_${suffix}@test.local`,
        passwordHash: hash,
      },
    });
    const userB = await prisma.user.create({
      data: {
        name: "Usuário B",
        email: `user_b_${suffix}@test.local`,
        passwordHash: hash,
      },
    });
    createdUserIds.push(userA.id, userB.id);

    await initializeNewUserAccount(userA.id);
    await initializeNewUserAccount(userB.id);

    // RF01.4 e RF02.1
    const catsA = await prisma.category.findMany({ where: { userId: userA.id } });
    const pmsA = await prisma.paymentMethod.findMany({ where: { userId: userA.id } });
    expect(catsA).toHaveLength(12);
    expect(pmsA).toHaveLength(5);

    // Carrega dados de demonstração (RN03) e confirma que aparecem antes do uso real
    await seedDemoDataForUser(userA.id);
    const demoDash = await getMonthlyDashboardForUser(userA.id, 202612);
    expect(demoDash.hasDemoDataActive).toBe(true);

    const catMoradia = catsA.find((c) => c.name === "Moradia")!;
    const catAlim = catsA.find((c) => c.name === "Alimentação")!;
    const catSalario = catsA.find((c) => c.name === "Salário")!;
    const catSave = catsA.find((c) => c.name === "Reserva de emergência")!;
    const pmPix = pmsA.find((p) => p.name === "Pix")!;

    // RF02.2: Cartão fecha dia 25, vence dia 05 (V <= F => +1 adicional)
    const card = await prisma.paymentMethod.create({
      data: {
        userId: userA.id,
        name: "Cartão Black",
        isCreditCard: true,
        closingDay: 25,
        dueDay: 5,
      },
    });

    // RF05: Receita e despesa fixas reais
    await prisma.recurringRule.createMany({
      data: [
        {
          userId: userA.id,
          categoryId: catSalario.id,
          paymentMethodId: pmPix.id,
          description: "Salário Real",
          amount: "8000.00",
          dayOfMonth: 5,
          startYearMonth: 202601,
          isDemo: false,
        },
        {
          userId: userA.id,
          categoryId: catMoradia.id,
          paymentMethodId: pmPix.id,
          description: "Aluguel Real",
          amount: "2200.00",
          dayOfMonth: 10,
          startYearMonth: 202601,
          isDemo: false,
        },
      ],
    });

    // RF06: Parcelamento no cartão comprado em 26/01/2026 => 1ª parcela em 202603
    const purchaseDate = toUTCDate("2026-01-26");
    const firstComp = calculateCreditCardCompetence(purchaseDate, card);
    expect(firstComp).toBe(202603);

    await prisma.installmentContract.create({
      data: {
        userId: userA.id,
        categoryId: catAlim.id,
        paymentMethodId: card.id,
        contractName: "Compra Parcelada",
        installmentAmount: "300.00",
        totalInstallments: 6,
        paidInstallmentsInitial: 0,
        referenceDate: purchaseDate,
        firstCompetenceYearMonth: firstComp,
        isDemo: false,
      },
    });

    // RF04 + RN02: Avulso no cartão + Aporte na reserva
    await prisma.transaction.createMany({
      data: [
        {
          userId: userA.id,
          categoryId: catAlim.id,
          paymentMethodId: card.id,
          description: "Restaurante",
          amount: "200.00",
          transactionDate: purchaseDate,
          competenceYearMonth: firstComp, // 202603
          originType: "MANUAL",
          isDemo: false,
        },
        {
          userId: userA.id,
          categoryId: catSave.id,
          paymentMethodId: pmPix.id,
          description: "Aporte Reserva",
          amount: "1200.00",
          transactionDate: toUTCDate("2026-03-06"),
          competenceYearMonth: 202603,
          originType: "MANUAL",
          isDemo: false,
        },
      ],
    });
    await markUserHasRealData(userA.id);

    // RNF02: Medir latência da consulta do dashboard
    const t0 = performance.now();
    const dashA = await getMonthlyDashboardForUser(userA.id, 202603);
    const elapsedMs = performance.now() - t0;
    expect(elapsedMs).toBeLessThan(300);

    // RN03: Dados de demonstração ignorados automaticamente
    expect(dashA.hasDemoDataActive).toBe(false);
    // RF03.4: Receita fixa (8000) prevalece sobre renda estimada
    expect(dashA.incomeSource).toBe("RECURRING");
    expect(dashA.summary.totalIncome).toBe(8000);
    // RN02: Despesas = 2200 + 300 + 200 = 2700 (Aporte de 1200 NÃO entra em despesa)
    expect(dashA.summary.totalExpense).toBe(2700);
    expect(dashA.summary.totalSaved).toBe(1200);
    expect(dashA.summary.balanceAfterReserve).toBe(4100);

    // RF02.3: Fatura consolidada do cartão Black em 202603 = 300 + 200 = 500
    const blackInvoice = dashA.creditCardInvoices.find((i) => i.paymentMethodId === card.id);
    expect(blackInvoice?.totalAmount).toBe(500);

    // RF06: Parcelamento computado
    const insts = await getComputedInstallmentsForUser(userA.id);
    expect(insts).toHaveLength(1);
    expect(insts[0].firstCompetenceYearMonth).toBe(202603);

    // RF08: Reserva de emergência (6500 inicial do demo settings + 1200 aporte = 7700)
    const efA = await getEmergencyFundForUser(userA.id, 202603);
    expect(efA.currentBalance).toBe(7700);

    // RF09: Relatório anual
    const annualA = await getAnnualReportForUser(userA.id, 2026);
    expect(annualA.months).toHaveLength(12);
    expect(annualA.totals.income).toBe(96000);

    // Isolamento estrito: Usuário B não vê nenhum dado do Usuário A
    const dashB = await getMonthlyDashboardForUser(userB.id, 202603);
    expect(dashB.summary.totalIncome).toBe(0);
    expect(dashB.summary.totalExpense).toBe(0);
    expect(dashB.creditCardInvoices).toHaveLength(0);
  });

  it("valida fluxo de SuperAdmin, aprovação de cadastro e bloqueio de usuários pendentes/suspensos", async () => {
    const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const hash = await hashPassword("AdminPass123!");

    const admin = await prisma.user.create({
      data: {
        name: "Super Admin",
        email: `admin_${suffix}@test.local`,
        passwordHash: hash,
        role: "SUPER_ADMIN",
        status: "APPROVED",
        approvedAt: new Date(),
      },
    });
    const pendingUser = await prisma.user.create({
      data: {
        name: "Novo Usuário",
        email: `pending_${suffix}@test.local`,
        passwordHash: hash,
      },
    });
    createdUserIds.push(admin.id, pendingUser.id);

    // Novo usuário nasce USER + PENDING e NÃO tem permissão de acesso
    expect(pendingUser.role).toBe("USER");
    expect(pendingUser.status).toBe("PENDING");
    expect(isUserAllowedAccess(pendingUser.role, pendingUser.status)).toBe(false);
    expect(isUserAllowedAccess(admin.role, admin.status)).toBe(true);

    // SuperAdmin aprova o usuário
    const approved = await prisma.user.update({
      where: { id: pendingUser.id },
      data: {
        status: "APPROVED",
        approvedAt: new Date(),
        approvedById: admin.id,
      },
    });
    expect(approved.status).toBe("APPROVED");
    expect(approved.approvedById).toBe(admin.id);
    expect(isUserAllowedAccess(approved.role, approved.status)).toBe(true);

    // SuperAdmin suspende o usuário -> acesso bloqueado imediatamente
    const suspended = await prisma.user.update({
      where: { id: pendingUser.id },
      data: { status: "SUSPENDED" },
    });
    expect(isUserAllowedAccess(suspended.role, suspended.status)).toBe(false);
  });
});
