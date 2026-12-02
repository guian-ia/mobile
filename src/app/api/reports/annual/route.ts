import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { getAnnualReportForUser } from "@/lib/finance-service";

export async function GET(req: NextRequest) {
  const { user, errorResponse } = await requireAuth();
  if (errorResponse) return errorResponse;

  const rawYear = req.nextUrl.searchParams.get("year");
  const parsedYear = rawYear ? Number(rawYear) : new Date().getFullYear();
  const year =
    Number.isInteger(parsedYear) && parsedYear >= 1970 && parsedYear <= 2100
      ? parsedYear
      : new Date().getFullYear();

  const data = await getAnnualReportForUser(user.userId, year);
  return NextResponse.json(data);
}
