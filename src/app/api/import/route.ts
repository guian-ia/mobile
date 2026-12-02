import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { toUTCDate } from "@/lib/date";
import { calculateCreditCardCompetence } from "@/lib/finance-engine";
import { markUserHasRealData } from "@/lib/finance-service";
import { parseCSVTransactions, parseOFX } from "@/lib/import-export";
import { roundMoney } from "@/lib/money";
import { prisma } from "@/lib/prisma";

const commitSchema = z.object({
  action: z.literal("commit"),
  items: z
    .array(
      z.object({
        date: z.string().min(8),
        description: z.string().trim().min(1).max(140),
        amount: z.coerce.number().positive(),
        categoryId: z.string().min(1),
        paymentMethodId: z.string().min(1),
        notes: z.string().max(400).optional(),
      })
    )
    .min(1, "Nenhum item selecionado para importação")
    .max(500),
});

export async function POST(req: NextRequest) {
  const { user, errorResponse } = await requireAuth();
  if (errorResponse) return errorResponse;

  try {
    const contentType = req.headers.get("content-type") ?? "";

    // Preview mode via multipart/form-data or JSON text
    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file");
      if (!(file instanceof File)) {
        return NextResponse.json({ error: "Envie um arquivo CSV ou OFX." }, { status: 400 });
      }
      const text = await file.text();
      const fileName = file.name.toLowerCase();
      const isOfx = fileName.endsWith(".ofx") || text.includes("<OFX>") || text.includes("<STMTTRN>");
      const rows = isOfx ? parseOFX(text) : parseCSVTransactions(text);

      return NextResponse.json({
        format: isOfx ? "OFX" : "CSV",
        count: rows.length,
        rows,
      });
    }

    const body = await req.json();

    if (body?.action === "preview") {
      const text = String(body.content ?? "");
      const format = String(body.format ?? "").toUpperCase();
      const isOfx = format === "OFX" || text.includes("<OFX>") || text.includes("<STMTTRN>");
      const rows = isOfx ? parseOFX(text) : parseCSVTransactions(text);
      return NextResponse.json({ format: isOfx ? "OFX" : "CSV", count: rows.length, rows });
    }

    const parsed = commitSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos para importação." },
        { status: 400 }
      );
    }

    const [categories, paymentMethods] = await Promise.all([
      prisma.category.findMany({ where: { userId: user.userId } }),
      prisma.paymentMethod.findMany({ where: { userId: user.userId } }),
    ]);

    const catIds = new Set(categories.map((c) => c.id));
    const pmMap = new Map(paymentMethods.map((p) => [p.id, p]));

    const toInsert = [];
    for (const item of parsed.data.items) {
      if (!catIds.has(item.categoryId)) continue;
      const pm = pmMap.get(item.paymentMethodId);
      if (!pm) continue;

      const dt = toUTCDate(item.date);
      toInsert.push({
        userId: user.userId,
        categoryId: item.categoryId,
        paymentMethodId: pm.id,
        description: item.description,
        amount: roundMoney(item.amount).toFixed(2),
        transactionDate: dt,
        competenceYearMonth: calculateCreditCardCompetence(dt, pm),
        notes: item.notes ?? "Importado via extrato",
        originType: "MANUAL",
        isDemo: false,
      });
    }

    if (toInsert.length === 0) {
      return NextResponse.json(
        { error: "Nenhum lançamento válido encontrado com categorias/pagamentos da conta." },
        { status: 400 }
      );
    }

    await prisma.transaction.createMany({ data: toInsert });
    await markUserHasRealData(user.userId);

    return NextResponse.json({ importedCount: toInsert.length }, { status: 201 });
  } catch (err) {
    console.error("Import error:", err);
    return NextResponse.json({ error: "Erro ao processar importação." }, { status: 500 });
  }
}
