import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { roundMoney } from "@/lib/money";
import { prisma } from "@/lib/prisma";

const settingsSchema = z.object({
  monthlyIncomeEstimate: z.coerce.number().min(0, "Renda estimada deve ser >= 0").optional(),
  monthlySavingsGoal: z.coerce.number().min(0, "Meta de economia deve ser >= 0").optional(),
  savingsGoalType: z.enum(["FIXED", "PERCENT"]).optional(),
  budgetMode: z.enum(["BILLS_FIRST", "SAVINGS_FIRST"]).optional(),
  initialEmergencyFund: z.coerce.number().min(0, "Saldo inicial deve ser >= 0").optional(),
  emergencyFundMonths: z.coerce.number().int().min(1).max(36).optional(),
  warningThresholdPct: z.coerce.number().min(0.1).max(1).optional(),
  onboardingCompleted: z.boolean().optional(),
});

export async function GET() {
  const { user, errorResponse } = await requireAuth();
  if (errorResponse) return errorResponse;

  const settings = await prisma.userSettings.findUnique({
    where: { userId: user.userId },
  });

  if (!settings) {
    return NextResponse.json({ error: "Configurações não encontradas" }, { status: 404 });
  }

  return NextResponse.json({
    monthlyIncomeEstimate: Number(settings.monthlyIncomeEstimate),
    monthlySavingsGoal: Number(settings.monthlySavingsGoal),
    savingsGoalType: settings.savingsGoalType,
    budgetMode: settings.budgetMode,
    initialEmergencyFund: Number(settings.initialEmergencyFund),
    emergencyFundMonths: settings.emergencyFundMonths,
    warningThresholdPct: Number(settings.warningThresholdPct),
    onboardingCompleted: settings.onboardingCompleted,
    hasRealData: settings.hasRealData,
  });
}

export async function PATCH(req: NextRequest) {
  const { user, errorResponse } = await requireAuth();
  if (errorResponse) return errorResponse;

  try {
    const body = await req.json();
    const parsed = settingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Configurações inválidas" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const updated = await prisma.userSettings.upsert({
      where: { userId: user.userId },
      create: {
        userId: user.userId,
        monthlyIncomeEstimate: roundMoney(d.monthlyIncomeEstimate ?? 0).toFixed(2),
        monthlySavingsGoal: roundMoney(d.monthlySavingsGoal ?? 10).toFixed(2),
        savingsGoalType: d.savingsGoalType ?? "PERCENT",
        budgetMode: d.budgetMode ?? "BILLS_FIRST",
        initialEmergencyFund: roundMoney(d.initialEmergencyFund ?? 0).toFixed(2),
        emergencyFundMonths: d.emergencyFundMonths ?? 3,
        warningThresholdPct: (d.warningThresholdPct ?? 0.85).toFixed(2),
        onboardingCompleted: d.onboardingCompleted ?? true,
      },
      update: {
        ...(d.monthlyIncomeEstimate !== undefined && {
          monthlyIncomeEstimate: roundMoney(d.monthlyIncomeEstimate).toFixed(2),
        }),
        ...(d.monthlySavingsGoal !== undefined && {
          monthlySavingsGoal: roundMoney(d.monthlySavingsGoal).toFixed(2),
        }),
        ...(d.savingsGoalType !== undefined && { savingsGoalType: d.savingsGoalType }),
        ...(d.budgetMode !== undefined && { budgetMode: d.budgetMode }),
        ...(d.initialEmergencyFund !== undefined && {
          initialEmergencyFund: roundMoney(d.initialEmergencyFund).toFixed(2),
        }),
        ...(d.emergencyFundMonths !== undefined && {
          emergencyFundMonths: d.emergencyFundMonths,
        }),
        ...(d.warningThresholdPct !== undefined && {
          warningThresholdPct: d.warningThresholdPct.toFixed(2),
        }),
        ...(d.onboardingCompleted !== undefined && {
          onboardingCompleted: d.onboardingCompleted,
        }),
      },
    });

    return NextResponse.json({
      monthlyIncomeEstimate: Number(updated.monthlyIncomeEstimate),
      monthlySavingsGoal: Number(updated.monthlySavingsGoal),
      savingsGoalType: updated.savingsGoalType,
      budgetMode: updated.budgetMode,
      initialEmergencyFund: Number(updated.initialEmergencyFund),
      emergencyFundMonths: updated.emergencyFundMonths,
      warningThresholdPct: Number(updated.warningThresholdPct),
      onboardingCompleted: updated.onboardingCompleted,
      hasRealData: updated.hasRealData,
    });
  } catch (err) {
    console.error("Update settings error:", err);
    return NextResponse.json({ error: "Erro ao atualizar configurações." }, { status: 500 });
  }
}
