import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const unitSchema = z.object({
  unitNumber: z.string().min(1, "Unit number is required"),
  bedrooms: z.coerce.number().int().min(0).default(1),
  bathrooms: z.coerce.number().min(0.5).default(1),
  squareFeet: z.coerce.number().int().optional().nullable(),
  marketRent: z.coerce.number().min(0),
  status: z.enum(["OCCUPIED", "VACANT", "MAINTENANCE"]).default("VACANT"),
  notes: z.string().optional().nullable(),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth("properties:write");
  if ("error" in auth) return auth.error;
  const { user } = auth;
  const { id: propertyId } = await context.params;

  const property = await prisma.property.findFirst({
    where: { id: propertyId, organizationId: user.organizationId },
  });
  if (!property) {
    return NextResponse.json({ error: "Property not found." }, { status: 404 });
  }

  const body = await request.json();
  const parsed = unitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid unit data" }, { status: 400 });
  }

  try {
    const unit = await prisma.propertyUnit.create({
      data: {
        organizationId: user.organizationId,
        propertyId,
        ...parsed.data,
        squareFeet: parsed.data.squareFeet ?? null,
        notes: parsed.data.notes ?? null,
      },
    });

    await recordAuditLog({
      organizationId: user.organizationId,
      actorUserId: user.id,
      action: "UNIT_CREATED",
      entityType: "PropertyUnit",
      entityId: unit.id,
      summary: `Added Unit ${unit.unitNumber} to "${property.name}"`,
    });

    return NextResponse.json({ unit }, { status: 201 });
  } catch (err) {
    console.error("[CREATE UNIT ERROR]", err);
    return NextResponse.json(
      { error: "Failed to add unit (check if unit number already exists)." },
      { status: 400 }
    );
  }
}
