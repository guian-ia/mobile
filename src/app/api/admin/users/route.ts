import { NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

/**
 * Lista usuários do sistema para gestão de aprovações pelo SuperAdmin.
 * Privacidade estrita: retorna APENAS dados cadastrais/status de acesso,
 * nunca expõe transações, saldos ou dados financeiros individuais dos usuários.
 */
export async function GET() {
  const { errorResponse } = await requireSuperAdmin();
  if (errorResponse) return errorResponse;

  const users = await prisma.user.findMany({
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      status: true,
      createdAt: true,
      approvedAt: true,
      approvedById: true,
    },
    orderBy: [{ createdAt: "desc" }],
  });

  // Ordenar colocando PENDING primeiro para agilizar a fila de aprovação
  const priority: Record<string, number> = {
    PENDING: 0,
    SUSPENDED: 1,
    REJECTED: 2,
    APPROVED: 3,
  };

  users.sort((a, b) => {
    const diff = (priority[a.status] ?? 9) - (priority[b.status] ?? 9);
    if (diff !== 0) return diff;
    return b.createdAt.getTime() - a.createdAt.getTime();
  });

  const counts = {
    total: users.length,
    pending: users.filter((u) => u.status === "PENDING").length,
    approved: users.filter((u) => u.status === "APPROVED").length,
    rejected: users.filter((u) => u.status === "REJECTED").length,
    suspended: users.filter((u) => u.status === "SUSPENDED").length,
  };

  return NextResponse.json({
    users: users.map((u) => ({
      ...u,
      createdAt: u.createdAt.toISOString(),
      approvedAt: u.approvedAt ? u.approvedAt.toISOString() : null,
    })),
    counts,
  });
}
