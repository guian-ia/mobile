import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { clearDemoDataForUser, seedDemoDataForUser } from "@/lib/seed-user";

export async function POST() {
  const { user, errorResponse } = await requireAuth();
  if (errorResponse) return errorResponse;

  await seedDemoDataForUser(user.userId);
  return NextResponse.json({ ok: true, message: "Dados de demonstração carregados." });
}

export async function DELETE() {
  const { user, errorResponse } = await requireAuth();
  if (errorResponse) return errorResponse;

  await clearDemoDataForUser(user.userId, true);
  return NextResponse.json({ ok: true, message: "Dados de demonstração removidos." });
}
