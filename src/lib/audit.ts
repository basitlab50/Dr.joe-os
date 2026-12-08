import { AuditSource } from "@prisma/client";
import { prisma } from "./prisma";

interface AuditInput {
  organizationId: string;
  actorUserId?: string | null;
  source?: AuditSource;
  action: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
  metadata?: Record<string, unknown>;
}

export async function recordAuditLog(input: AuditInput) {
  try {
    await prisma.auditLog.create({
      data: {
        organizationId: input.organizationId,
        actorUserId: input.actorUserId ?? null,
        source: input.source ?? "USER",
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        summary: input.summary,
        metadataJson: input.metadata ? JSON.stringify(input.metadata) : null,
      },
    });
  } catch (err) {
    console.error("[AUDIT LOG ERROR]", err);
  }
}
