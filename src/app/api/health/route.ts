import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({
      status: "ok",
      database: "connected",
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error("Healthcheck DB error:", err);
    return NextResponse.json(
      {
        status: "error",
        database: "disconnected",
        message: "Verifique a variável DATABASE_URL nas configurações do servidor.",
      },
      { status: 503 }
    );
  }
}
