import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const createPmSchema = z.object({
  name: z.string().trim().min(2, "Nome obrigatório").max(60),
  isCreditCard: z.boolean().default(false),
  closingDay: z.coerce.number().int().min(1).max(31).nullable().optional(),
  dueDay: z.coerce.number().int().min(1).max(31).nullable().optional(),
});

export async function GET() {
  const { user, errorResponse } = await requireAuth();
  if (errorResponse) return errorResponse;

  const paymentMethods = await prisma.paymentMethod.findMany({
    where: { userId: user.userId },
    orderBy: [{ isCreditCard: "asc" }, { active: "desc" }, { name: "asc" }],
  });

  return NextResponse.json({ paymentMethods });
}

export async function POST(req: NextRequest) {
  const { user, errorResponse } = await requireAuth();
  if (errorResponse) return errorResponse;

  try {
    const body = await req.json();
    const parsed = createPmSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos" },
        { status: 400 }
      );
    }

    const { name, isCreditCard, closingDay, dueDay } = parsed.data;
    const created = await prisma.paymentMethod.create({
      data: {
        userId: user.userId,
        name,
        isCreditCard,
        closingDay: isCreditCard ? (closingDay ?? null) : null,
        dueDay: isCreditCard ? (dueDay ?? null) : null,
        active: true,
      },
    });

    return NextResponse.json({ paymentMethod: created }, { status: 201 });
  } catch (err) {
    console.error("Create payment method error:", err);
    return NextResponse.json({ error: "Erro ao criar forma de pagamento." }, { status: 500 });
  }
}
