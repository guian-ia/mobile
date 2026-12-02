import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { toIsoDateString, toUTCDate } from "@/lib/date";
import { loadUserFinancialDataset } from "@/lib/finance-service";
import { roundMoney } from "@/lib/money";
import { prisma } from "@/lib/prisma";

/**
 * Endpoint de sincronização bidirecional entre o Aplicativo Mobile (SQLite local) e a Web.
 * Suporta autenticação via Authorization: Bearer <accessToken>.
 */
export async function GET() {
  const { user, errorResponse } = await requireAuth();
  if (errorResponse) return errorResponse;

  const dataset = await loadUserFinancialDataset(user.userId);

  return NextResponse.json({
    user,
    settings: {
      monthlyIncomeEstimate: Number(dataset.settings.monthlyIncomeEstimate),
      monthlySavingsGoal: Number(dataset.settings.monthlySavingsGoal),
      savingsGoalType: dataset.settings.savingsGoalType,
      budgetMode: dataset.settings.budgetMode,
      initialEmergencyFund: Number(dataset.settings.initialEmergencyFund),
      emergencyFundMonths: dataset.settings.emergencyFundMonths,
      warningThresholdPct: Number(dataset.settings.warningThresholdPct),
      onboardingCompleted: dataset.settings.onboardingCompleted,
      hasRealData: dataset.settings.hasRealData,
    },
    categories: dataset.categories.map((c) => ({
      ...c,
      defaultWeightPct: Number(c.defaultWeightPct),
    })),
    paymentMethods: dataset.paymentMethods,
    overrides: dataset.overrides.map((o) => ({
      ...o,
      targetAmount: Number(o.targetAmount),
    })),
    transactions: dataset.transactions.map((t) => ({
      ...t,
      amount: Number(t.amount),
      transactionDate: toIsoDateString(t.transactionDate),
    })),
    recurringRules: dataset.recurringRules.map((r) => ({
      ...r,
      amount: Number(r.amount),
    })),
    installmentContracts: dataset.installmentContracts.map((c) => ({
      ...c,
      installmentAmount: Number(c.installmentAmount),
      referenceDate: toIsoDateString(c.referenceDate),
    })),
  });
}

export async function POST(req: NextRequest) {
  const { user, errorResponse } = await requireAuth();
  if (errorResponse) return errorResponse;

  try {
    const body = await req.json();

    // 1. Atualiza configurações se enviadas
    if (body.settings) {
      const s = body.settings;
      await prisma.userSettings.upsert({
        where: { userId: user.userId },
        create: {
          userId: user.userId,
          monthlyIncomeEstimate: roundMoney(s.monthlyIncomeEstimate ?? 0).toFixed(2),
          monthlySavingsGoal: roundMoney(s.monthlySavingsGoal ?? 10).toFixed(2),
          savingsGoalType: s.savingsGoalType ?? "PERCENT",
          budgetMode: s.budgetMode ?? "BILLS_FIRST",
          initialEmergencyFund: roundMoney(s.initialEmergencyFund ?? 0).toFixed(2),
          emergencyFundMonths: Number(s.emergencyFundMonths ?? 3),
          warningThresholdPct: Number(s.warningThresholdPct ?? 0.85).toFixed(2),
          onboardingCompleted: Boolean(s.onboardingCompleted ?? true),
          hasRealData: Boolean(s.hasRealData ?? true),
        },
        update: {
          monthlyIncomeEstimate: roundMoney(s.monthlyIncomeEstimate ?? 0).toFixed(2),
          monthlySavingsGoal: roundMoney(s.monthlySavingsGoal ?? 10).toFixed(2),
          savingsGoalType: s.savingsGoalType ?? "PERCENT",
          budgetMode: s.budgetMode ?? "BILLS_FIRST",
          initialEmergencyFund: roundMoney(s.initialEmergencyFund ?? 0).toFixed(2),
          emergencyFundMonths: Number(s.emergencyFundMonths ?? 3),
          warningThresholdPct: Number(s.warningThresholdPct ?? 0.85).toFixed(2),
          onboardingCompleted: Boolean(s.onboardingCompleted ?? true),
          hasRealData: Boolean(s.hasRealData ?? true),
        },
      });
    }

    // 2. Mapeia categorias locais para IDs da conta Web (por id ou por nome+tipo)
    const webCategories = await prisma.category.findMany({ where: { userId: user.userId } });
    const catIdMap = new Map<string, string>();
    for (const c of webCategories) {
      catIdMap.set(c.id, c.id);
    }

    if (Array.isArray(body.categories)) {
      for (const localCat of body.categories) {
        const byId = webCategories.find((w) => w.id === localCat.id);
        if (byId) {
          catIdMap.set(localCat.id, byId.id);
          continue;
        }
        const byName = webCategories.find(
          (w) =>
            w.name.toLowerCase() === String(localCat.name).toLowerCase() &&
            w.type === localCat.type
        );
        if (byName) {
          catIdMap.set(localCat.id, byName.id);
          continue;
        }
        const created = await prisma.category.create({
          data: {
            userId: user.userId,
            name: String(localCat.name),
            type: String(localCat.type),
            expenseNature: localCat.expenseNature ?? null,
            defaultWeightPct: roundMoney(localCat.defaultWeightPct ?? 0).toFixed(2),
            color: localCat.color ?? "#0f766e",
            active: Boolean(localCat.active ?? true),
          },
        });
        catIdMap.set(localCat.id, created.id);
      }
    }

    // 3. Mapeia formas de pagamento locais para IDs da conta Web
    const webPms = await prisma.paymentMethod.findMany({ where: { userId: user.userId } });
    const pmIdMap = new Map<string, string>();
    for (const p of webPms) {
      pmIdMap.set(p.id, p.id);
    }

    if (Array.isArray(body.paymentMethods)) {
      for (const localPm of body.paymentMethods) {
        const byId = webPms.find((w) => w.id === localPm.id);
        if (byId) {
          pmIdMap.set(localPm.id, byId.id);
          continue;
        }
        const byName = webPms.find(
          (w) =>
            w.name.toLowerCase() === String(localPm.name).toLowerCase() &&
            w.isCreditCard === Boolean(localPm.isCreditCard)
        );
        if (byName) {
          pmIdMap.set(localPm.id, byName.id);
          continue;
        }
        const created = await prisma.paymentMethod.create({
          data: {
            userId: user.userId,
            name: String(localPm.name),
            isCreditCard: Boolean(localPm.isCreditCard),
            closingDay: localPm.closingDay ?? null,
            dueDay: localPm.dueDay ?? null,
            active: Boolean(localPm.active ?? true),
          },
        });
        pmIdMap.set(localPm.id, created.id);
      }
    }

    // 4. Sincroniza transações (evita duplicar pelo id)
    let syncedTx = 0;
    if (Array.isArray(body.transactions)) {
      for (const tx of body.transactions) {
        if (tx.isDemo) continue;
        const mappedCat = catIdMap.get(tx.categoryId);
        const mappedPm = pmIdMap.get(tx.paymentMethodId);
        if (!mappedCat || !mappedPm) continue;

        const existing = await prisma.transaction.findFirst({
          where: { id: tx.id, userId: user.userId },
        });
        if (!existing) {
          await prisma.transaction.create({
            data: {
              id: String(tx.id),
              userId: user.userId,
              categoryId: mappedCat,
              paymentMethodId: mappedPm,
              description: String(tx.description),
              amount: roundMoney(tx.amount).toFixed(2),
              transactionDate: toUTCDate(tx.transactionDate),
              competenceYearMonth: Number(tx.competenceYearMonth),
              notes: tx.notes ?? null,
              originType: "MANUAL",
              isDemo: false,
            },
          });
          syncedTx++;
        }
      }
    }

    // 5. Sincroniza recorrências
    if (Array.isArray(body.recurringRules)) {
      for (const r of body.recurringRules) {
        if (r.isDemo) continue;
        const mappedCat = catIdMap.get(r.categoryId);
        const mappedPm = pmIdMap.get(r.paymentMethodId);
        if (!mappedCat || !mappedPm) continue;

        const existing = await prisma.recurringRule.findFirst({
          where: { id: r.id, userId: user.userId },
        });
        if (!existing) {
          await prisma.recurringRule.create({
            data: {
              id: String(r.id),
              userId: user.userId,
              categoryId: mappedCat,
              paymentMethodId: mappedPm,
              description: String(r.description),
              amount: roundMoney(r.amount).toFixed(2),
              dayOfMonth: Number(r.dayOfMonth),
              startYearMonth: Number(r.startYearMonth),
              endYearMonth: r.endYearMonth ? Number(r.endYearMonth) : null,
              active: Boolean(r.active ?? true),
              isDemo: false,
            },
          });
        }
      }
    }

    // 6. Sincroniza parcelamentos
    if (Array.isArray(body.installmentContracts)) {
      for (const c of body.installmentContracts) {
        if (c.isDemo) continue;
        const mappedCat = catIdMap.get(c.categoryId);
        const mappedPm = pmIdMap.get(c.paymentMethodId);
        if (!mappedCat || !mappedPm) continue;

        const existing = await prisma.installmentContract.findFirst({
          where: { id: c.id, userId: user.userId },
        });
        if (!existing) {
          await prisma.installmentContract.create({
            data: {
              id: String(c.id),
              userId: user.userId,
              categoryId: mappedCat,
              paymentMethodId: mappedPm,
              contractName: String(c.contractName),
              installmentAmount: roundMoney(c.installmentAmount).toFixed(2),
              totalInstallments: Number(c.totalInstallments),
              paidInstallmentsInitial: Number(c.paidInstallmentsInitial ?? 0),
              referenceDate: toUTCDate(c.referenceDate),
              firstCompetenceYearMonth: Number(c.firstCompetenceYearMonth),
              isDemo: false,
            },
          });
        }
      }
    }

    return NextResponse.json({ ok: true, syncedTransactions: syncedTx });
  } catch (err) {
    console.error("Mobile sync push error:", err);
    return NextResponse.json({ error: "Erro ao sincronizar dados." }, { status: 500 });
  }
}
