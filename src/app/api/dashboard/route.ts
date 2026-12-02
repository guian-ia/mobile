import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { parseYearMonthParam } from "@/lib/date";
import { getMonthlyDashboardForUser } from "@/lib/finance-service";

export async function GET(req: NextRequest) {
  const { user, errorResponse } = await requireAuth();
  if (errorResponse) return errorResponse;

  const yearMonth = parseYearMonthParam(req.nextUrl.searchParams.get("yearMonth"));
  const data = await getMonthlyDashboardForUser(user.userId, yearMonth);
  return NextResponse.json(data);
}
