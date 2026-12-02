import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isUserAllowedAccess, setAuthCookies, verifyPassword } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const loginSchema = z.object({
  email: z.string().trim().email("Informe um e-mail válido").toLowerCase(),
  password: z.string().min(1, "Informe sua senha"),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Dados inválidos" },
        { status: 400 }
      );
    }

    const { email, password } = parsed.data;
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return NextResponse.json({ error: "E-mail ou senha incorretos." }, { status: 401 });
    }

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      return NextResponse.json({ error: "E-mail ou senha incorretos." }, { status: 401 });
    }

    if (!isUserAllowedAccess(user.role, user.status)) {
      if (user.status === "REJECTED") {
        return NextResponse.json(
          {
            error: "Sua solicitação de cadastro foi recusada pelo SuperAdmin.",
            code: "ACCOUNT_REJECTED",
            status: user.status,
          },
          { status: 403 }
        );
      }
      if (user.status === "SUSPENDED") {
        return NextResponse.json(
          {
            error: "Seu acesso está temporariamente suspenso pelo SuperAdmin.",
            code: "ACCOUNT_SUSPENDED",
            status: user.status,
          },
          { status: 403 }
        );
      }
      return NextResponse.json(
        {
          error:
            "Seu cadastro ainda está aguardando aprovação do SuperAdmin. Assim que for liberado, você poderá entrar.",
          code: "ACCOUNT_PENDING",
          status: user.status,
        },
        { status: 403 }
      );
    }

    const role = user.role === "SUPER_ADMIN" ? "SUPER_ADMIN" : "USER";
    const status = user.status === "APPROVED" ? "APPROVED" : "APPROVED";

    const tokens = await setAuthCookies({
      userId: user.id,
      email: user.email,
      name: user.name,
      role,
      status,
    });

    return NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role,
        status,
      },
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "Erro ao realizar login." }, { status: 500 });
  }
}
