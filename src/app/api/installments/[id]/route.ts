import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { toUTCDate } from "@/lib/date";
import { calculateCreditCardCompetence } from "@/lib/finance-engine";
import { roundMoney } from "@/lib/money";
import { prisma } from "@/lib/prisma";

const updateInstallmentSchema = z.object({
  contractName: z.string().trim().min(1).max(140).optional(),
  categoryId: z.string().min(1).optional(),
  paymentMethodId: z.string().min(1).optional(),
  installmentAmount: z.coerce.number().positive().optional(),
  totalInstallments: z.coerce.number().int().min(2).max(480).optional(),
  paidInstallmentsInitial: z.coerce.number().int().min(0).optional(),
  referenceDate: z.string().min(8).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireAuth();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const existing = await prisma.installmentContract.findFirst({
    where: { id, userId: user.userId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Parcelamento não encontrado." }, { status: 404 });
  }

  try {
    const body = await req.json();
    const parsed = updateInstallmentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const nextTotal = d.totalInstallments ?? existing.totalInstallments;
    const nextPaid = d.paidInstallmentsInitial ?? existing.paidInstallmentsInitial;
    if (nextPaid > nextTotal) {
      return NextResponse.json(
        { error: "Parcelas pagas não pode exceder o total de parcelas." },
        { status: 400 }
      );
    }

    const nextPmId = d.paymentMethodId ?? existing.paymentMethodId;
    const nextCatId = d.categoryId ?? existing.categoryId;
    const nextRefDate = d.referenceDate ? toUTCDate(d.referenceDate) : existing.referenceDate;

    const [cat, pm] = await Promise.all([
      prisma.category.findFirst({ where: { id: nextCatId, userId: user.userId } }),
      prisma.paymentMethod.findFirst({ where: { id: nextPmId, userId: user.userId } }),
    ]);
    if (!cat || !pm) {
      return NextResponse.json({ error: "Categoria ou pagamento inválido." }, { status: 400 });
    }

    const firstCompetenceYearMonth = calculateCreditCardCompetence(nextRefDate, pm);

    const updated = await prisma.installmentContract.update({
      where: { id: existing.id },
      data: {
        categoryId: cat.id,
        paymentMethodId: pm.id,
        referenceDate: nextRefDate,
        firstCompetenceYearMonth,
        totalInstallments: nextTotal,
        paidInstallmentsInitial: nextPaid,
        ...(d.contractName !== undefined && { contractName: d.contractName }),
        ...(d.installmentAmount !== undefined && {
          installmentAmount: roundMoney(d.installmentAmount).toFixed(2),
        }),
      },
    });

    return NextResponse.json({
      contract: { ...updated, installmentAmount: Number(updated.installmentAmount) },
    });
  } catch (err) {
    console.error("Update installment error:", err);
    return NextResponse.json({ error: "Erro ao atualizar parcelamento." }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireAuth();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const deleted = await prisma.installmentContract.deleteMany({
    where: { id, userId: user.userId },
  });
  if (deleted.count === 0) {
    return NextResponse.json({ error: "Parcelamento não encontrado." }, { status: 404 });
  }
  return NextResponse.json({ deleted: true });
}
