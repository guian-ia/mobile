import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const updateCategorySchema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  type: z.enum(["INCOME", "EXPENSE", "SAVE", "WITHDRAW"]).optional(),
  expenseNature: z.enum(["FIXED", "VARIABLE"]).nullable().optional(),
  defaultWeightPct: z.coerce.number().min(0).max(100).optional(),
  color: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  active: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireAuth();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const existing = await prisma.category.findFirst({
    where: { id, userId: user.userId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Categoria não encontrada." }, { status: 404 });
  }

  try {
    const body = await req.json();
    const parsed = updateCategorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const nextType = d.type ?? existing.type;
    const nextNature =
      nextType === "INCOME" || nextType === "EXPENSE"
        ? d.expenseNature ?? existing.expenseNature ?? "VARIABLE"
        : null;

    const updated = await prisma.category.update({
      where: { id: existing.id },
      data: {
        ...(d.name !== undefined && { name: d.name }),
        ...(d.type !== undefined && { type: d.type }),
        expenseNature: nextNature,
        ...(d.defaultWeightPct !== undefined && {
          defaultWeightPct: nextType === "EXPENSE" ? d.defaultWeightPct.toFixed(2) : "0",
        }),
        ...(d.color !== undefined && { color: d.color }),
        ...(d.active !== undefined && { active: d.active }),
      },
    });

    return NextResponse.json({
      category: { ...updated, defaultWeightPct: Number(updated.defaultWeightPct) },
    });
  } catch (err) {
    console.error("Update category error:", err);
    return NextResponse.json({ error: "Erro ao atualizar categoria." }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireAuth();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const existing = await prisma.category.findFirst({
    where: { id, userId: user.userId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Categoria não encontrada." }, { status: 404 });
  }

  // Soft-deactivate if referenced by any records; hard-delete if unused
  const [txCount, recCount, instCount] = await Promise.all([
    prisma.transaction.count({ where: { userId: user.userId, categoryId: id } }),
    prisma.recurringRule.count({ where: { userId: user.userId, categoryId: id } }),
    prisma.installmentContract.count({ where: { userId: user.userId, categoryId: id } }),
  ]);

  if (txCount + recCount + instCount > 0) {
    const deactivated = await prisma.category.update({
      where: { id },
      data: { active: false },
    });
    return NextResponse.json({
      deactivated: true,
      category: { ...deactivated, defaultWeightPct: Number(deactivated.defaultWeightPct) },
    });
  }

  await prisma.category.delete({ where: { id } });
  return NextResponse.json({ deleted: true });
}
