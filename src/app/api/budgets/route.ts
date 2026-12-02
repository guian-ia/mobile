import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { parseYearMonthParam } from "@/lib/date";
import { getMonthlyDashboardForUser } from "@/lib/finance-service";
import { roundMoney } from "@/lib/money";
import { prisma } from "@/lib/prisma";

const upsertBudgetSchema = z.object({
  categoryId: z.string().min(1),
  yearMonth: z.coerce.number().int().min(197001).max(210012),
  targetAmount: z.coerce.number().min(0, "Meta deve ser >= 0"),
});

export async function GET(req: NextRequest) {
  const { user, errorResponse } = await requireAuth();
  if (errorResponse) return errorResponse;

  const yearMonth = parseYearMonthParam(req.nextUrl.searchParams.get("yearMonth"));
  const dashboard = await getMonthlyDashboardForUser(user.userId, yearMonth);

  return NextResponse.json({
    yearMonth: dashboard.yearMonth,
    effectiveIncome: dashboard.effectiveIncome,
    incomeSource: dashboard.incomeSource,
    plannedSavings: dashboard.plannedSavings,
    budgetMode: dashboard.budgetMode,
    warningThresholdPct: dashboard.warningThresholdPct,
    totalExpenseBudget: dashboard.summary.totalExpenseBudget,
    categories: dashboard.categories,
  });
}

export async function PUT(req: NextRequest) {
  const { user, errorResponse } = await requireAuth();
  if (errorResponse) return errorResponse;

  try {
    const body = await req.json();
    const parsed = upsertBudgetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos" },
        { status: 400 }
      );
    }

    const { categoryId, yearMonth, targetAmount } = parsed.data;
    const cat = await prisma.category.findFirst({
      where: { id: categoryId, userId: user.userId, type: "EXPENSE" },
    });
    if (!cat) {
      return NextResponse.json({ error: "Categoria de despesa não encontrada." }, { status: 404 });
    }

    const saved = await prisma.monthlyBudget.upsert({
      where: {
        userId_categoryId_yearMonth: {
          userId: user.userId,
          categoryId,
          yearMonth,
        },
      },
      create: {
        userId: user.userId,
        categoryId,
        yearMonth,
        targetAmount: roundMoney(targetAmount).toFixed(2),
      },
      update: {
        targetAmount: roundMoney(targetAmount).toFixed(2),
      },
    });

    return NextResponse.json({
      budget: { ...saved, targetAmount: Number(saved.targetAmount) },
    });
  } catch (err) {
    console.error("Upsert budget error:", err);
    return NextResponse.json({ error: "Erro ao salvar meta mensal." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const { user, errorResponse } = await requireAuth();
  if (errorResponse) return errorResponse;

  const categoryId = req.nextUrl.searchParams.get("categoryId");
  const yearMonth = parseYearMonthParam(req.nextUrl.searchParams.get("yearMonth"));
  if (!categoryId) {
    return NextResponse.json({ error: "categoryId obrigatório" }, { status: 400 });
  }

  await prisma.monthlyBudget.deleteMany({
    where: {
      userId: user.userId,
      categoryId,
      yearMonth,
    },
  });

  return NextResponse.json({ ok: true });
}
