import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { roundMoney } from "@/lib/money";
import { prisma } from "@/lib/prisma";

const updateRecurringSchema = z.object({
  description: z.string().trim().min(1).max(140).optional(),
  categoryId: z.string().min(1).optional(),
  paymentMethodId: z.string().min(1).optional(),
  amount: z.coerce.number().positive().optional(),
  dayOfMonth: z.coerce.number().int().min(1).max(31).optional(),
  startYearMonth: z.coerce.number().int().min(197001).max(210012).optional(),
  endYearMonth: z.coerce.number().int().min(197001).max(210012).nullable().optional(),
  active: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireAuth();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const existing = await prisma.recurringRule.findFirst({
    where: { id, userId: user.userId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Lançamento fixo não encontrado." }, { status: 404 });
  }

  try {
    const body = await req.json();
    const parsed = updateRecurringSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const nextStart = d.startYearMonth ?? existing.startYearMonth;
    const nextEnd = d.endYearMonth !== undefined ? d.endYearMonth : existing.endYearMonth;
    if (nextEnd !== null && nextEnd < nextStart) {
      return NextResponse.json(
        { error: "O mês de término não pode ser anterior ao mês de início." },
        { status: 400 }
      );
    }

    if (d.categoryId) {
      const cat = await prisma.category.findFirst({
        where: { id: d.categoryId, userId: user.userId },
      });
      if (!cat) return NextResponse.json({ error: "Categoria inválida." }, { status: 400 });
    }
    if (d.paymentMethodId) {
      const pm = await prisma.paymentMethod.findFirst({
        where: { id: d.paymentMethodId, userId: user.userId },
      });
      if (!pm) return NextResponse.json({ error: "Forma de pagamento inválida." }, { status: 400 });
    }

    const updated = await prisma.recurringRule.update({
      where: { id: existing.id },
      data: {
        ...(d.description !== undefined && { description: d.description }),
        ...(d.categoryId !== undefined && { categoryId: d.categoryId }),
        ...(d.paymentMethodId !== undefined && { paymentMethodId: d.paymentMethodId }),
        ...(d.amount !== undefined && { amount: roundMoney(d.amount).toFixed(2) }),
        ...(d.dayOfMonth !== undefined && { dayOfMonth: d.dayOfMonth }),
        startYearMonth: nextStart,
        endYearMonth: nextEnd,
        ...(d.active !== undefined && { active: d.active }),
      },
    });

    return NextResponse.json({
      recurringRule: { ...updated, amount: Number(updated.amount) },
    });
  } catch (err) {
    console.error("Update recurring rule error:", err);
    return NextResponse.json({ error: "Erro ao atualizar lançamento fixo." }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireAuth();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const deleted = await prisma.recurringRule.deleteMany({
    where: { id, userId: user.userId },
  });
  if (deleted.count === 0) {
    return NextResponse.json({ error: "Lançamento fixo não encontrado." }, { status: 404 });
  }
  return NextResponse.json({ deleted: true });
}
