import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { markUserHasRealData } from "@/lib/finance-service";
import { roundMoney } from "@/lib/money";
import { prisma } from "@/lib/prisma";

const createRecurringSchema = z.object({
  description: z.string().trim().min(1, "Informe a descrição").max(140),
  categoryId: z.string().min(1, "Selecione a categoria"),
  paymentMethodId: z.string().min(1, "Selecione a forma de pagamento"),
  amount: z.coerce.number().positive("O valor mensal deve ser maior que zero"),
  dayOfMonth: z.coerce.number().int().min(1).max(31),
  startYearMonth: z.coerce.number().int().min(197001).max(210012),
  endYearMonth: z.coerce.number().int().min(197001).max(210012).nullable().optional(),
});

export async function GET() {
  const { user, errorResponse } = await requireAuth();
  if (errorResponse) return errorResponse;

  const settings = await prisma.userSettings.findUnique({ where: { userId: user.userId } });
  const hasRealData = settings?.hasRealData ?? false;

  const rules = await prisma.recurringRule.findMany({
    where: {
      userId: user.userId,
      ...(hasRealData ? { isDemo: false } : {}),
    },
    include: { category: true, paymentMethod: true },
    orderBy: [{ active: "desc" }, { dayOfMonth: "asc" }, { description: "asc" }],
  });

  return NextResponse.json({
    recurringRules: rules.map((r) => ({
      id: r.id,
      description: r.description,
      amount: Number(r.amount),
      dayOfMonth: r.dayOfMonth,
      startYearMonth: r.startYearMonth,
      endYearMonth: r.endYearMonth,
      active: r.active,
      isDemo: r.isDemo,
      categoryId: r.categoryId,
      categoryName: r.category.name,
      categoryType: r.category.type,
      expenseNature: r.category.expenseNature,
      paymentMethodId: r.paymentMethodId,
      paymentMethodName: r.paymentMethod.name,
      isCreditCard: r.paymentMethod.isCreditCard,
    })),
  });
}

export async function POST(req: NextRequest) {
  const { user, errorResponse } = await requireAuth();
  if (errorResponse) return errorResponse;

  try {
    const body = await req.json();
    const parsed = createRecurringSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    if (d.endYearMonth && d.endYearMonth < d.startYearMonth) {
      return NextResponse.json(
        { error: "O mês de término não pode ser anterior ao mês de início." },
        { status: 400 }
      );
    }

    const [cat, pm] = await Promise.all([
      prisma.category.findFirst({ where: { id: d.categoryId, userId: user.userId } }),
      prisma.paymentMethod.findFirst({ where: { id: d.paymentMethodId, userId: user.userId } }),
    ]);
    if (!cat || !pm) {
      return NextResponse.json(
        { error: "Categoria ou forma de pagamento inválida." },
        { status: 400 }
      );
    }

    const created = await prisma.recurringRule.create({
      data: {
        userId: user.userId,
        categoryId: cat.id,
        paymentMethodId: pm.id,
        description: d.description,
        amount: roundMoney(d.amount).toFixed(2),
        dayOfMonth: d.dayOfMonth,
        startYearMonth: d.startYearMonth,
        endYearMonth: d.endYearMonth ?? null,
        active: true,
        isDemo: false,
      },
    });

    await markUserHasRealData(user.userId);

    return NextResponse.json(
      { recurringRule: { ...created, amount: Number(created.amount) } },
      { status: 201 }
    );
  } catch (err) {
    console.error("Create recurring rule error:", err);
    return NextResponse.json({ error: "Erro ao criar lançamento fixo." }, { status: 500 });
  }
}
