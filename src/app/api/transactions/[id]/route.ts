import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { toIsoDateString, toUTCDate } from "@/lib/date";
import { calculateCreditCardCompetence } from "@/lib/finance-engine";
import { roundMoney } from "@/lib/money";
import { prisma } from "@/lib/prisma";

const updateTxSchema = z.object({
  transactionDate: z.string().min(8).optional(),
  description: z.string().trim().min(1).max(140).optional(),
  categoryId: z.string().min(1).optional(),
  paymentMethodId: z.string().min(1).optional(),
  amount: z.coerce.number().positive("O valor deve ser maior que zero").optional(),
  notes: z.string().trim().max(400).nullable().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireAuth();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const existing = await prisma.transaction.findFirst({
    where: { id, userId: user.userId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Lançamento não encontrado." }, { status: 404 });
  }

  try {
    const body = await req.json();
    const parsed = updateTxSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const nextCategoryId = d.categoryId ?? existing.categoryId;
    const nextPmId = d.paymentMethodId ?? existing.paymentMethodId;
    const nextDate = d.transactionDate ? toUTCDate(d.transactionDate) : existing.transactionDate;

    const [cat, pm] = await Promise.all([
      prisma.category.findFirst({ where: { id: nextCategoryId, userId: user.userId } }),
      prisma.paymentMethod.findFirst({ where: { id: nextPmId, userId: user.userId } }),
    ]);
    if (!cat || !pm) {
      return NextResponse.json({ error: "Categoria ou forma de pagamento inválida." }, { status: 400 });
    }

    const competenceYearMonth = calculateCreditCardCompetence(nextDate, pm);

    const updated = await prisma.transaction.update({
      where: { id: existing.id },
      data: {
        categoryId: cat.id,
        paymentMethodId: pm.id,
        transactionDate: nextDate,
        competenceYearMonth,
        ...(d.description !== undefined && { description: d.description }),
        ...(d.amount !== undefined && { amount: roundMoney(d.amount).toFixed(2) }),
        ...(d.notes !== undefined && { notes: d.notes || null }),
      },
    });

    return NextResponse.json({
      transaction: {
        ...updated,
        amount: Number(updated.amount),
        transactionDate: toIsoDateString(updated.transactionDate),
      },
    });
  } catch (err) {
    console.error("Update transaction error:", err);
    return NextResponse.json({ error: "Erro ao atualizar lançamento." }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireAuth();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const deleted = await prisma.transaction.deleteMany({
    where: { id, userId: user.userId },
  });

  if (deleted.count === 0) {
    return NextResponse.json({ error: "Lançamento não encontrado." }, { status: 404 });
  }

  return NextResponse.json({ deleted: true });
}
