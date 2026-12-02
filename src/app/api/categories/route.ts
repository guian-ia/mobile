import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const createCategorySchema = z.object({
  name: z.string().trim().min(2, "Nome da categoria obrigatório").max(60),
  type: z.enum(["INCOME", "EXPENSE", "SAVE", "WITHDRAW"]),
  expenseNature: z.enum(["FIXED", "VARIABLE"]).nullable().optional(),
  defaultWeightPct: z.coerce.number().min(0).max(100).optional().default(0),
  color: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).optional().default("#0f766e"),
});

export async function GET() {
  const { user, errorResponse } = await requireAuth();
  if (errorResponse) return errorResponse;

  const categories = await prisma.category.findMany({
    where: { userId: user.userId },
    orderBy: [{ type: "asc" }, { active: "desc" }, { name: "asc" }],
  });

  return NextResponse.json({
    categories: categories.map((c) => ({
      ...c,
      defaultWeightPct: Number(c.defaultWeightPct),
    })),
  });
}

export async function POST(req: NextRequest) {
  const { user, errorResponse } = await requireAuth();
  if (errorResponse) return errorResponse;

  try {
    const body = await req.json();
    const parsed = createCategorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos" },
        { status: 400 }
      );
    }

    const { name, type, expenseNature, defaultWeightPct, color } = parsed.data;
    // RF01.3: Receita e Despesa exigem previsibilidade (Fixa ou Variável)
    if ((type === "INCOME" || type === "EXPENSE") && !expenseNature) {
      return NextResponse.json(
        { error: "Categorias de Receita ou Despesa devem informar se são Fixas ou Variáveis." },
        { status: 400 }
      );
    }

    const created = await prisma.category.create({
      data: {
        userId: user.userId,
        name,
        type,
        expenseNature: type === "INCOME" || type === "EXPENSE" ? expenseNature! : null,
        defaultWeightPct: type === "EXPENSE" ? defaultWeightPct.toFixed(2) : "0",
        color,
        active: true,
      },
    });

    return NextResponse.json(
      { category: { ...created, defaultWeightPct: Number(created.defaultWeightPct) } },
      { status: 201 }
    );
  } catch (err) {
    console.error("Create category error:", err);
    return NextResponse.json({ error: "Erro ao criar categoria." }, { status: 500 });
  }
}
