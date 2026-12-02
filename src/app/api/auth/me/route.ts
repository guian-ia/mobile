import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const { user, errorResponse } = await requireAuth();
  if (errorResponse) return errorResponse;

  const settings = await prisma.userSettings.findUnique({
    where: { userId: user.userId },
  });

  return NextResponse.json({
    user,
    settings: settings
      ? {
          monthlyIncomeEstimate: Number(settings.monthlyIncomeEstimate),
          monthlySavingsGoal: Number(settings.monthlySavingsGoal),
          savingsGoalType: settings.savingsGoalType,
          budgetMode: settings.budgetMode,
          initialEmergencyFund: Number(settings.initialEmergencyFund),
          emergencyFundMonths: settings.emergencyFundMonths,
          warningThresholdPct: Number(settings.warningThresholdPct),
          onboardingCompleted: settings.onboardingCompleted,
          hasRealData: settings.hasRealData,
        }
      : null,
  });
}
