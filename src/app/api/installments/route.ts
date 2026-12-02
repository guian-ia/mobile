import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { toUTCDate } from "@/lib/date";
import { calculateCreditCardCompetence } from "@/lib/finance-engine";
import { getComputedInstallmentsForUser, markUserHasRealData } from "@/lib/finance-service";
import { roundMoney } from "@/lib/money";
import { prisma } from "@/lib/prisma";

const createInstallmentSchema = z.object({
  contractName: z.string().trim().min(1, "Informe o nome do contrato").max(140),
  categoryId: z.string().min(1, "Selecione a categoria"),
  paymentMethodId: z.string().min(1, "Selecione a forma de pagamento"),
  installmentAmount: z.coerce.number().positive("O valor da parcela deve ser maior que zero"),
  totalInstallments: z.coerce.number().int().min(2, "Mínimo de 2 parcelas").max(480),
  paidInstallmentsInitial: z.coerce.number().int().min(0).optional().default(0),
  referenceDate: z.string().min(8, "Informe a data da compra ou 1º vencimento"),
});

export async function GET() {
  const { user, errorResponse } = await requireAuth();
  if (errorResponse) return errorResponse;

  const contracts = await getComputedInstallmentsForUser(user.userId);
  const totalRemainingBalance = contracts.reduce((acc, c) => acc + c.remainingBalance, 0);
  const activeCount = contracts.filter((c) => c.status === "EM_ANDAMENTO").length;

  return NextResponse.json({
    contracts,
    summary: {
      totalContracts: contracts.length,
      activeCount,
      paidOffCount: contracts.length - activeCount,
      totalRemainingBalance: Number(totalRemainingBalance.toFixed(2)),
    },
  });
}

export async function POST(req: NextRequest) {
  const { user, errorResponse } = await requireAuth();
  if (errorResponse) return errorResponse;

  try {
    const body = await req.json();
    const parsed = createInstallmentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    if (d.paidInstallmentsInitial > d.totalInstallments) {
      return NextResponse.json(
        { error: "Parcelas já pagas não pode exceder o total de parcelas." },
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

    const refDate = toUTCDate(d.referenceDate);
    const firstCompetenceYearMonth = calculateCreditCardCompetence(refDate, pm);

    const created = await prisma.installmentContract.create({
      data: {
        userId: user.userId,
        categoryId: cat.id,
        paymentMethodId: pm.id,
        contractName: d.contractName,
        installmentAmount: roundMoney(d.installmentAmount).toFixed(2),
        totalInstallments: d.totalInstallments,
        paidInstallmentsInitial: d.paidInstallmentsInitial,
        referenceDate: refDate,
        firstCompetenceYearMonth,
        isDemo: false,
      },
    });

    await markUserHasRealData(user.userId);

    return NextResponse.json(
      {
        contract: {
          ...created,
          installmentAmount: Number(created.installmentAmount),
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Create installment error:", err);
    return NextResponse.json({ error: "Erro ao criar parcelamento." }, { status: 500 });
  }
}
