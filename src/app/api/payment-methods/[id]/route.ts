import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { calculateCreditCardCompetence } from "@/lib/finance-engine";
import { prisma } from "@/lib/prisma";

const updatePmSchema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  isCreditCard: z.boolean().optional(),
  closingDay: z.coerce.number().int().min(1).max(31).nullable().optional(),
  dueDay: z.coerce.number().int().min(1).max(31).nullable().optional(),
  active: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireAuth();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const existing = await prisma.paymentMethod.findFirst({
    where: { id, userId: user.userId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Forma de pagamento não encontrada." }, { status: 404 });
  }

  try {
    const body = await req.json();
    const parsed = updatePmSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const isCard = d.isCreditCard ?? existing.isCreditCard;
    const nextClosing = isCard
      ? d.closingDay !== undefined
        ? d.closingDay
        : existing.closingDay
      : null;
    const nextDue = isCard ? (d.dueDay !== undefined ? d.dueDay : existing.dueDay) : null;

    const updated = await prisma.paymentMethod.update({
      where: { id: existing.id },
      data: {
        ...(d.name !== undefined && { name: d.name }),
        isCreditCard: isCard,
        closingDay: nextClosing,
        dueDay: nextDue,
        ...(d.active !== undefined && { active: d.active }),
      },
    });

    // Se alterou dias de fechamento/vencimento do cartão, recalcula competência das transações e parcelamentos vinculados
    if (
      updated.isCreditCard !== existing.isCreditCard ||
      updated.closingDay !== existing.closingDay ||
      updated.dueDay !== existing.dueDay
    ) {
      const [txs, contracts] = await Promise.all([
        prisma.transaction.findMany({
          where: { userId: user.userId, paymentMethodId: updated.id },
        }),
        prisma.installmentContract.findMany({
          where: { userId: user.userId, paymentMethodId: updated.id },
        }),
      ]);

      const updates = [
        ...txs.map((tx) =>
          prisma.transaction.update({
            where: { id: tx.id },
            data: {
              competenceYearMonth: calculateCreditCardCompetence(tx.transactionDate, updated),
            },
          })
        ),
        ...contracts.map((c) =>
          prisma.installmentContract.update({
            where: { id: c.id },
            data: {
              firstCompetenceYearMonth: calculateCreditCardCompetence(c.referenceDate, updated),
            },
          })
        ),
      ];

      if (updates.length > 0) {
        await prisma.$transaction(updates);
      }
    }

    return NextResponse.json({ paymentMethod: updated });
  } catch (err) {
    console.error("Update payment method error:", err);
    return NextResponse.json({ error: "Erro ao atualizar forma de pagamento." }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireAuth();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const existing = await prisma.paymentMethod.findFirst({
    where: { id, userId: user.userId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Forma de pagamento não encontrada." }, { status: 404 });
  }

  const [txCount, recCount, instCount] = await Promise.all([
    prisma.transaction.count({ where: { userId: user.userId, paymentMethodId: id } }),
    prisma.recurringRule.count({ where: { userId: user.userId, paymentMethodId: id } }),
    prisma.installmentContract.count({ where: { userId: user.userId, paymentMethodId: id } }),
  ]);

  if (txCount + recCount + instCount > 0) {
    const deactivated = await prisma.paymentMethod.update({
      where: { id },
      data: { active: false },
    });
    return NextResponse.json({ deactivated: true, paymentMethod: deactivated });
  }

  await prisma.paymentMethod.delete({ where: { id } });
  return NextResponse.json({ deleted: true });
}
