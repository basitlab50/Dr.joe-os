import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { prisma } from "./prisma";
import { hasPermission, Permission } from "./permissions";
import { getCached, setCached, invalidateCachePrefix } from "./cache";

const SESSION_COOKIE = "propwise_session";

function getSecretKey(): Uint8Array {
  const secret =
    process.env.AUTH_SECRET || "propwise-dev-secret-change-in-production-min-32-chars";
  return new TextEncoder().encode(secret);
}

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 12);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

export interface SessionPayload {
  userId: string;
  organizationId: string;
  roleSlug: string;
}

export async function createSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getSecretKey());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (
      typeof payload.userId === "string" &&
      typeof payload.organizationId === "string" &&
      typeof payload.roleSlug === "string"
    ) {
      return {
        userId: payload.userId,
        organizationId: payload.organizationId,
        roleSlug: payload.roleSlug,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function setSessionCookie(token: string) {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
  invalidateCachePrefix("auth_user:");
}

export interface AuthenticatedUser {
  id: string;
  organizationId: string;
  email: string;
  fullName: string;
  jobTitle: string | null;
  phone: string | null;
  status: string;
  roleId: string;
  roleName: string;
  roleSlug: string;
  permissions: string[];
  departmentId: string | null;
  departmentName: string | null;
  assignedPropertyIds: string[];
  organizationName: string;
}

export async function getCurrentUser(): Promise<AuthenticatedUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const session = await verifySessionToken(token);
  if (!session) return null;

  const cacheKey = `auth_user:${session.userId}:${session.organizationId}`;
  const cachedUser = getCached<AuthenticatedUser>(cacheKey);
  if (cachedUser) return cachedUser;

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    include: {
      role: true,
      department: true,
      organization: true,
    },
  });

  if (!user || user.status !== "ACTIVE" || user.organizationId !== session.organizationId) {
    return null;
  }

  const authenticated: AuthenticatedUser = {
    id: user.id,
    organizationId: user.organizationId,
    email: user.email,
    fullName: user.fullName,
    jobTitle: user.jobTitle,
    phone: user.phone,
    status: user.status,
    roleId: user.roleId,
    roleName: user.role.name,
    roleSlug: user.role.slug,
    permissions: user.role.permissions,
    departmentId: user.departmentId,
    departmentName: user.department?.name ?? null,
    assignedPropertyIds: user.assignedPropertyIds,
    organizationName: user.organization.name,
  };

  setCached(cacheKey, authenticated, 10000);
  return authenticated;
}

export async function requireApiAuth(
  permission?: Permission
): Promise<{ user: AuthenticatedUser } | { error: NextResponse }> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      error: NextResponse.json(
        { error: "Authentication required. Please sign in." },
        { status: 401 }
      ),
    };
  }
  if (permission && !hasPermission(user.permissions, permission)) {
    return {
      error: NextResponse.json(
        { error: `Access denied. Missing required permission: ${permission}` },
        { status: 403 }
      ),
    };
  }
  return { user };
}
