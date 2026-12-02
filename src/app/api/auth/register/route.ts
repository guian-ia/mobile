import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { hashPassword, setAuthCookies } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { initializeNewUserAccount, seedDemoDataForUser } from "@/lib/seed-user";

const registerSchema = z.object({
  name: z.string().trim().min(2, "Informe seu nome (mínimo 2 caracteres)").max(80),
  email: z.string().trim().email("Informe um e-mail válido").toLowerCase(),
  password: z.string().min(6, "A senha deve ter no mínimo 6 caracteres").max(100),
  loadDemo: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos" },
        { status: 400 }
      );
    }

    const { name, email, password, loadDemo } = parsed.data;

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      if (existing.status === "PENDING") {
        return NextResponse.json(
          {
            error:
              "Já existe uma solicitação pendente para este e-mail. Aguarde a aprovação do SuperAdmin.",
            code: "ACCOUNT_PENDING",
          },
          { status: 409 }
        );
      }
      return NextResponse.json(
        { error: "Já existe uma conta cadastrada com este e-mail." },
        { status: 409 }
      );
    }

    const configuredAdminEmail = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
    const existingUsersCount = await prisma.user.count();
    const isSuperAdmin =
      existingUsersCount === 0 || (Boolean(configuredAdminEmail) && email === configuredAdminEmail);

    const role = isSuperAdmin ? "SUPER_ADMIN" : "USER";
    const status = isSuperAdmin ? "APPROVED" : "PENDING";

    const passwordHash = await hashPassword(password);
    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        role,
        status,
        approvedAt: isSuperAdmin ? new Date() : null,
      },
    });

    await initializeNewUserAccount(user.id);
    if (loadDemo) {
      await seedDemoDataForUser(user.id);
    }

    // Primeiro usuário (SuperAdmin) já entra aprovado e autenticado imediatamente
    if (isSuperAdmin) {
      const tokens = await setAuthCookies({
        userId: user.id,
        email: user.email,
        name: user.name,
        role: "SUPER_ADMIN",
        status: "APPROVED",
      });

      return NextResponse.json(
        {
          user: {
            id: user.id,
            name: user.name,
            email: user.email,
            role: "SUPER_ADMIN",
            status: "APPROVED",
          },
          accessToken: tokens.accessToken,
          refreshToken: tokens.refreshToken,
          pendingApproval: false,
          isSuperAdminBootstrap: true,
        },
        { status: 201 }
      );
    }

    // Demais usuários ficam aguardando aprovação do SuperAdmin (sem sessão/token emitido)
    return NextResponse.json(
      {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: "USER",
          status: "PENDING",
        },
        pendingApproval: true,
        message:
          "Solicitação de cadastro enviada com sucesso! Aguarde a aprovação do SuperAdmin para acessar o sistema.",
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json({ error: "Erro ao criar solicitação de conta." }, { status: 500 });
  }
}
