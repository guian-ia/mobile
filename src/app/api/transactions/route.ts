import Decimal from "decimal.js";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { toIsoDateString, toUTCDate } from "@/lib/date";
import { calculateCreditCardCompetence } from "@/lib/finance-engine";
import { markUserHasRealData } from "@/lib/finance-service";
import { dec, roundMoney, toMoneyNumber } from "@/lib/money";
import { prisma } from "@/lib/prisma";

const createTxSchema = z.object({
  transactionDate: z.string().min(8, "Informe a data do lançamento"),
  description: z.string().trim().min(1, "Informe uma descrição").max(140),
  categoryId: z.string().min(1, "Selecione uma categoria"),
  paymentMethodId: z.string().min(1, "Selecione uma forma de pagamento"),
  amount: z.coerce.number().positive("O valor deve ser maior que zero"),
  notes: z.string().trim().max(400).nullable().optional(),
});

export async function GET(req: NextRequest) {
  const { user, errorResponse } = await requireAuth();
  if (errorResponse) return errorResponse;

  const params = req.nextUrl.searchParams;
  const yearMonth = params.get("yearMonth");
  const startDate = params.get("startDate");
  const endDate = params.get("endDate");
  const categoryId = params.get("categoryId");
  const paymentMethodId = params.get("paymentMethodId");
  const type = params.get("type");
  const q = params.get("q")?.trim();

  const settings = await prisma.userSettings.findUnique({ where: { userId: user.userId } });
  const hasRealData = settings?.hasRealData ?? false;

  const where: Record<string, unknown> = {
    userId: user.userId,
    ...(hasRealData ? { isDemo: false } : {}),
  };

  if (yearMonth && /^\d{6}$/.test(yearMonth)) {
    where.competenceYearMonth = Number(yearMonth);
  }
  if (startDate || endDate) {
    where.transactionDate = {
      ...(startDate ? { gte: toUTCDate(startDate) } : {}),
      ...(endDate ? { lte: toUTCDate(endDate) } : {}),
    };
  }
  if (categoryId) where.categoryId = categoryId;
  if (paymentMethodId) where.paymentMethodId = paymentMethodId;
  if (type) where.category = { type };
  if (q) {
    where.OR = [
      { description: { contains: q } },
      { notes: { contains: q } },
    ];
  }

  const rows = await prisma.transaction.findMany({
    where,
    include: {
      category: true,
      paymentMethod: true,
    },
    orderBy: [{ transactionDate: "desc" }, { createdAt: "desc" }],
  });

  let totalIncome = new Decimal(0);
  let totalExpense = new Decimal(0);
  let totalSaved = new Decimal(0);
  let totalWithdrawn = new Decimal(0);

  const transactions = rows.map((t) => {
    const amt = dec(t.amount.toString());
    if (t.category.type === "INCOME") totalIncome = totalIncome.plus(amt);
    else if (t.category.type === "EXPENSE") totalExpense = totalExpense.plus(amt);
    else if (t.category.type === "SAVE") totalSaved = totalSaved.plus(amt);
    else if (t.category.type === "WITHDRAW") totalWithdrawn = totalWithdrawn.plus(amt);

    return {
      id: t.id,
      description: t.description,
      amount: toMoneyNumber(amt),
      transactionDate: toIsoDateString(t.transactionDate),
      competenceYearMonth: t.competenceYearMonth,
      notes: t.notes,
      originType: t.originType,
      isDemo: t.isDemo,
      categoryId: t.categoryId,
      categoryName: t.category.name,
      categoryType: t.category.type,
      categoryColor: t.category.color,
      expenseNature: t.category.expenseNature,
      paymentMethodId: t.paymentMethodId,
      paymentMethodName: t.paymentMethod.name,
      isCreditCard: t.paymentMethod.isCreditCard,
    };
  });

  return NextResponse.json({
    transactions,
    totals: {
      count: transactions.length,
      income: toMoneyNumber(totalIncome),
      expense: toMoneyNumber(totalExpense),
      saved: toMoneyNumber(totalSaved),
      withdrawn: toMoneyNumber(totalWithdrawn),
      net: toMoneyNumber(totalIncome.minus(totalExpense)),
    },
  });
}

export async function POST(req: NextRequest) {
  const { user, errorResponse } = await requireAuth();
  if (errorResponse) return errorResponse;

  try {
    const body = await req.json();
    const parsed = createTxSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Preencha todos os campos obrigatórios." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const [category, pm] = await Promise.all([
      prisma.category.findFirst({ where: { id: d.categoryId, userId: user.userId } }),
      prisma.paymentMethod.findFirst({ where: { id: d.paymentMethodId, userId: user.userId } }),
    ]);

    if (!category) {
      return NextResponse.json({ error: "Categoria inválida." }, { status: 400 });
    }
    if (!pm) {
      return NextResponse.json({ error: "Forma de pagamento inválida." }, { status: 400 });
    }

    const txDate = toUTCDate(d.transactionDate);
    const competenceYearMonth = calculateCreditCardCompetence(txDate, pm);

    const created = await prisma.transaction.create({
      data: {
        userId: user.userId,
        categoryId: category.id,
        paymentMethodId: pm.id,
        description: d.description,
        amount: roundMoney(d.amount).toFixed(2),
        transactionDate: txDate,
        competenceYearMonth,
        notes: d.notes || null,
        originType: "MANUAL",
        isDemo: false,
      },
      include: { category: true, paymentMethod: true },
    });

    await markUserHasRealData(user.userId);

    return NextResponse.json(
      {
        transaction: {
          ...created,
          amount: Number(created.amount),
          transactionDate: toIsoDateString(created.transactionDate),
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Create transaction error:", err);
    return NextResponse.json({ error: "Erro ao registrar lançamento." }, { status: 500 });
  }
}
