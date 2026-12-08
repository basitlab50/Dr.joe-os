import { NextResponse } from "next/server";
import { clearSessionCookie, getCurrentUser } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

export async function POST() {
  const user = await getCurrentUser();
  if (user) {
    await recordAuditLog({
      organizationId: user.organizationId,
      actorUserId: user.id,
      action: "USER_LOGOUT",
      entityType: "User",
      entityId: user.id,
      summary: `${user.fullName} signed out`,
    });
  }
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
