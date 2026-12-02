import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { parseYearMonthParam } from "@/lib/date";
import { getAnnualReportForUser, getMonthlyDashboardForUser } from "@/lib/finance-service";
import {
  buildAnnualReportCSV,
  buildAnnualReportXLSX,
  buildTransactionsCSV,
  buildTransactionsXLSX,
} from "@/lib/import-export";

export async function GET(req: NextRequest) {
  const { user, errorResponse } = await requireAuth();
  if (errorResponse) return errorResponse;

  const type = req.nextUrl.searchParams.get("type") ?? "transactions";
  const format = req.nextUrl.searchParams.get("format") ?? "csv";

  if (type === "annual") {
    const rawYear = req.nextUrl.searchParams.get("year");
    const year = rawYear ? Number(rawYear) : new Date().getFullYear();
    const report = await getAnnualReportForUser(user.userId, year);

    if (format === "xlsx") {
      const buf = await buildAnnualReportXLSX(report);
      return new NextResponse(new Uint8Array(buf), {
        headers: {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="relatorio-anual-${year}.xlsx"`,
        },
      });
    }

    const csv = buildAnnualReportCSV(report);
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="relatorio-anual-${year}.csv"`,
      },
    });
  }

  const yearMonth = parseYearMonthParam(req.nextUrl.searchParams.get("yearMonth"));
  const dashboard = await getMonthlyDashboardForUser(user.userId, yearMonth);

  if (format === "xlsx") {
    const buf = await buildTransactionsXLSX(dashboard.entries);
    return new NextResponse(new Uint8Array(buf), {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="lancamentos-${yearMonth}.xlsx"`,
      },
    });
  }

  const csv = buildTransactionsCSV(dashboard.entries);
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="lancamentos-${yearMonth}.csv"`,
    },
  });
}
