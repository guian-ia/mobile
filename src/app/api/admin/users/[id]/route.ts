import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireSuperAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const updateUserSchema = z.object({
  status: z.enum(["PENDING", "APPROVED", "REJECTED", "SUSPENDED"]).optional(),
  role: z.enum(["USER", "SUPER_ADMIN"]).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user: admin, errorResponse } = await requireSuperAdmin();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const body = await req.json();
  const parsed = updateUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Dados inválidos" },
      { status: 400 }
    );
  }

  const target = await prisma.user.findUnique({
    where: { id },
    select: { id: true, name: true, email: true, role: true, status: true },
  });

  if (!target) {
    return NextResponse.json({ error: "Usuário não encontrado." }, { status: 404 });
  }

  // Evita que o SuperAdmin se bloqueie ou perca o próprio papel
  if (target.id === admin.userId) {
    if (parsed.data.status && parsed.data.status !== "APPROVED") {
      return NextResponse.json(
        { error: "Você não pode suspender ou recusar sua própria conta de SuperAdmin." },
        { status: 400 }
      );
    }
    if (parsed.data.role && parsed.data.role !== "SUPER_ADMIN") {
      return NextResponse.json(
        { error: "Você não pode remover seu próprio papel de SuperAdmin." },
        { status: 400 }
      );
    }
  }

  const nextStatus = parsed.data.status ?? target.status;
  const nextRole = parsed.data.role ?? target.role;

  const updated = await prisma.user.update({
    where: { id },
    data: {
      status: nextStatus,
      role: nextRole,
      approvedAt: nextStatus === "APPROVED" ? new Date() : target.status === "APPROVED" ? null : undefined,
      approvedById: nextStatus === "APPROVED" ? admin.userId : undefined,
    },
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
  });

  // Se o usuário foi suspenso ou recusado, revoga imediatamente todos os refresh tokens ativos
  if (nextStatus === "SUSPENDED" || nextStatus === "REJECTED" || nextStatus === "PENDING") {
    await prisma.refreshToken.updateMany({
      where: { userId: id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  return NextResponse.json({
    user: {
      ...updated,
      createdAt: updated.createdAt.toISOString(),
      approvedAt: updated.approvedAt ? updated.approvedAt.toISOString() : null,
    },
  });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user: admin, errorResponse } = await requireSuperAdmin();
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  if (id === admin.userId) {
    return NextResponse.json(
      { error: "Não é permitido excluir sua própria conta de SuperAdmin." },
      { status: 400 }
    );
  }

  const existing = await prisma.user.findUnique({ where: { id }, select: { id: true } });
  if (!existing) {
    return NextResponse.json({ error: "Usuário não encontrado." }, { status: 404 });
  }

  await prisma.user.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
