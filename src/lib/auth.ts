import bcrypt from "bcryptjs";
import crypto from "crypto";
import { SignJWT, jwtVerify } from "jose";
import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import { prisma } from "./prisma";

const ACCESS_COOKIE = "cfp_access_token";
const REFRESH_COOKIE = "cfp_refresh_token";
const ACCESS_TTL_SECONDS = 60 * 60 * 2; // 2 hours
const REFRESH_TTL_DAYS = 14;

export type UserRole = "USER" | "SUPER_ADMIN";
export type UserStatus = "PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED";

function getAccessSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET || "cfp-dev-access-secret-change-in-production-32chars";
  return new TextEncoder().encode(secret);
}

function getRefreshSecret(): Uint8Array {
  const secret =
    process.env.JWT_REFRESH_SECRET || "cfp-dev-refresh-secret-change-in-production-32chars";
  return new TextEncoder().encode(secret);
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

function sha256(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export interface SessionUser {
  userId: string;
  email: string;
  name: string;
  role: UserRole;
  status: UserStatus;
}

function normalizeRole(role?: string | null): UserRole {
  return role === "SUPER_ADMIN" ? "SUPER_ADMIN" : "USER";
}

function normalizeStatus(status?: string | null): UserStatus {
  if (
    status === "APPROVED" ||
    status === "REJECTED" ||
    status === "SUSPENDED" ||
    status === "PENDING"
  ) {
    return status;
  }
  return "PENDING";
}

export function isUserAllowedAccess(role: string, status: string): boolean {
  return role === "SUPER_ADMIN" || status === "APPROVED";
}

async function resolveActiveUserFromDb(userId: string): Promise<SessionUser | null> {
  const dbUser = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      status: true,
    },
  });

  if (!dbUser) return null;
  if (!isUserAllowedAccess(dbUser.role, dbUser.status)) return null;

  return {
    userId: dbUser.id,
    email: dbUser.email,
    name: dbUser.name,
    role: normalizeRole(dbUser.role),
    status: normalizeStatus(dbUser.status),
  };
}

export async function signAccessToken(payload: SessionUser): Promise<string> {
  return new SignJWT({
    email: payload.email,
    name: payload.name,
    role: payload.role,
    status: payload.status,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.userId)
    .setIssuedAt()
    .setExpirationTime(`${ACCESS_TTL_SECONDS}s`)
    .sign(getAccessSecret());
}

export async function signRefreshToken(userId: string): Promise<{ token: string; expiresAt: Date }> {
  const jti = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000);
  const token = await new SignJWT({ jti })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${REFRESH_TTL_DAYS}d`)
    .sign(getRefreshSecret());

  await prisma.refreshToken.create({
    data: {
      userId,
      tokenHash: sha256(token),
      expiresAt,
    },
  });

  return { token, expiresAt };
}

export async function verifyAccessToken(token: string): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, getAccessSecret());
    if (!payload.sub || typeof payload.email !== "string" || typeof payload.name !== "string") {
      return null;
    }
    return {
      userId: payload.sub,
      email: payload.email,
      name: payload.name,
      role: normalizeRole(typeof payload.role === "string" ? payload.role : "USER"),
      status: normalizeStatus(typeof payload.status === "string" ? payload.status : "APPROVED"),
    };
  } catch {
    return null;
  }
}

export async function setAuthCookies(
  user: SessionUser
): Promise<{ accessToken: string; refreshToken: string }> {
  const accessToken = await signAccessToken(user);
  const { token: refreshToken, expiresAt } = await signRefreshToken(user.userId);
  const isProd = process.env.NODE_ENV === "production";
  const cookieStore = await cookies();

  cookieStore.set(ACCESS_COOKIE, accessToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    path: "/",
    maxAge: ACCESS_TTL_SECONDS,
  });

  cookieStore.set(REFRESH_COOKIE, refreshToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });

  return { accessToken, refreshToken };
}

export async function clearAuthCookies(): Promise<void> {
  const cookieStore = await cookies();
  const refreshToken = cookieStore.get(REFRESH_COOKIE)?.value;
  if (refreshToken) {
    await prisma.refreshToken
      .updateMany({
        where: { tokenHash: sha256(refreshToken), revokedAt: null },
        data: { revokedAt: new Date() },
      })
      .catch(() => {});
  }

  cookieStore.delete(ACCESS_COOKIE);
  cookieStore.delete(REFRESH_COOKIE);
}

/**
 * Obtém o usuário autenticado via Authorization Bearer (App Mobile), Access Cookie ou Refresh Token.
 * Sempre valida no banco se o usuário continua APPROVED (ou SUPER_ADMIN) para revogação imediata.
 */
export async function getSessionUser(): Promise<SessionUser | null> {
  const headerStore = await headers();
  const authHeader = headerStore.get("authorization");
  if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
    const bearerToken = authHeader.slice(7).trim();
    if (bearerToken) {
      const verifiedBearer = await verifyAccessToken(bearerToken);
      if (verifiedBearer) {
        return resolveActiveUserFromDb(verifiedBearer.userId);
      }
    }
  }

  const cookieStore = await cookies();
  const accessToken = cookieStore.get(ACCESS_COOKIE)?.value;

  if (accessToken) {
    const verified = await verifyAccessToken(accessToken);
    if (verified) {
      return resolveActiveUserFromDb(verified.userId);
    }
  }

  const refreshToken = cookieStore.get(REFRESH_COOKIE)?.value;
  if (!refreshToken) return null;

  try {
    const { payload } = await jwtVerify(refreshToken, getRefreshSecret());
    if (!payload.sub) return null;

    const stored = await prisma.refreshToken.findUnique({
      where: { tokenHash: sha256(refreshToken) },
      include: { user: true },
    });

    if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
      return null;
    }

    if (!isUserAllowedAccess(stored.user.role, stored.user.status)) {
      return null;
    }

    return {
      userId: stored.user.id,
      email: stored.user.email,
      name: stored.user.name,
      role: normalizeRole(stored.user.role),
      status: normalizeStatus(stored.user.status),
    };
  } catch {
    return null;
  }
}

export async function rotateRefreshToken(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const refreshToken = cookieStore.get(REFRESH_COOKIE)?.value;
  if (!refreshToken) return null;

  try {
    const { payload } = await jwtVerify(refreshToken, getRefreshSecret());
    if (!payload.sub) return null;

    const hash = sha256(refreshToken);
    const stored = await prisma.refreshToken.findUnique({
      where: { tokenHash: hash },
      include: { user: true },
    });

    if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
      return null;
    }

    if (!isUserAllowedAccess(stored.user.role, stored.user.status)) {
      return null;
    }

    await prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });

    const sessionUser: SessionUser = {
      userId: stored.user.id,
      email: stored.user.email,
      name: stored.user.name,
      role: normalizeRole(stored.user.role),
      status: normalizeStatus(stored.user.status),
    };
    await setAuthCookies(sessionUser);
    return sessionUser;
  } catch {
    return null;
  }
}

export async function requireAuth(): Promise<
  { user: SessionUser; errorResponse: null } | { user: null; errorResponse: NextResponse }
> {
  const user = await getSessionUser();
  if (!user) {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { error: "Não autenticado ou acesso pendente de aprovação." },
        { status: 401 }
      ),
    };
  }
  return { user, errorResponse: null };
}

export async function requireSuperAdmin(): Promise<
  { user: SessionUser; errorResponse: null } | { user: null; errorResponse: NextResponse }
> {
  const { user, errorResponse } = await requireAuth();
  if (errorResponse) return { user: null, errorResponse };

  if (user.role !== "SUPER_ADMIN") {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { error: "Acesso restrito ao SuperAdmin do sistema." },
        { status: 403 }
      ),
    };
  }

  return { user, errorResponse: null };
}
