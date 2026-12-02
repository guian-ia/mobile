import { NextResponse } from "next/server";
import { rotateRefreshToken } from "@/lib/auth";

export async function POST() {
  const user = await rotateRefreshToken();
  if (!user) {
    return NextResponse.json({ error: "Sessão expirada." }, { status: 401 });
  }
  return NextResponse.json({ user });
}
