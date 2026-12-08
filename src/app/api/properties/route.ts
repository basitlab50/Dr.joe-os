import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const createPropertySchema = z.object({
  name: z.string().min(2, "Property name is required"),
  propertyType: z
    .enum([
      "SINGLE_FAMILY",
      "MULTI_FAMILY",
      "APARTMENT",
      "DUPLEX",
      "TOWNHOUSE",
      "COMMERCIAL",
      "MIXED_USE",
    ])
    .default("MULTI_FAMILY"),
  addressLine1: z.string().min(3, "Street address is required"),
  addressLine2: z.string().optional().nullable(),
  city: z.string().min(2, "City is required"),
  state: z.string().min(2, "State is required"),
  zipCode: z.string().min(3, "ZIP code is required"),
  ownershipInfo: z.string().optional().nullable(),
  acquisitionDate: z.string().optional().nullable(),
  acquisitionPrice: z.coerce.number().optional().nullable(),
  currentValue: z.coerce.number().optional().nullable(),
  managerId: z.string().optional().nullable(),
  imageUrl: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  initialUnits: z
    .array(
      z.object({
        unitNumber: z.string().min(1),
        bedrooms: z.coerce.number().int().min(0).default(1),
        bathrooms: z.coerce.number().min(0.5).default(1),
        squareFeet: z.coerce.number().int().optional().nullable(),
        marketRent: z.coerce.number().min(0),
      })
    )
    .optional(),
});

export async function GET(request: NextRequest) {
  const auth = await requireApiAuth("properties:read");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search")?.trim() || "";
  const status = searchParams.get("status") || "";
  const type = searchParams.get("type") || "";

  const scopedIds =
    user.roleSlug !== "owner" &&
    user.roleSlug !== "administrator" &&
    user.roleSlug !== "finance_manager" &&
    user.assignedPropertyIds.length > 0
      ? user.assignedPropertyIds
      : undefined;

  const properties = await prisma.property.findMany({
    where: {
      organizationId: user.organizationId,
      ...(scopedIds ? { id: { in: scopedIds } } : {}),
      ...(status ? { status: status as "ACTIVE" | "UNDER_RENOVATION" | "ARCHIVED" } : {}),
      ...(type ? { propertyType: type as never } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" } },
              { addressLine1: { contains: search, mode: "insensitive" } },
              { city: { contains: search, mode: "insensitive" } },
              { state: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    include: {
      manager: { select: { id: true, fullName: true, email: true } },
      units: { select: { id: true, unitNumber: true, status: true, marketRent: true } },
      leases: {
        where: { status: { in: ["ACTIVE", "EXPIRING"] } },
        select: { id: true, monthlyRent: true, tenant: { select: { fullName: true } } },
      },
      _count: {
        select: {
          leases: { where: { status: { in: ["ACTIVE", "EXPIRING"] } } },
          maintenanceRequests: { where: { status: { notIn: ["COMPLETED", "CANCELLED"] } } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ properties });
}

export async function POST(request: NextRequest) {
  const auth = await requireApiAuth("properties:write");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  try {
    const body = await request.json();
    const parsed = createPropertySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid property data" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const property = await prisma.property.create({
      data: {
        organizationId: user.organizationId,
        name: data.name,
        propertyType: data.propertyType,
        addressLine1: data.addressLine1,
        addressLine2: data.addressLine2 || null,
        city: data.city,
        state: data.state,
        zipCode: data.zipCode,
        ownershipInfo: data.ownershipInfo || null,
        acquisitionDate: data.acquisitionDate ? new Date(data.acquisitionDate) : null,
        acquisitionPrice: data.acquisitionPrice ?? null,
        currentValue: data.currentValue ?? null,
        managerId: data.managerId || null,
        imageUrl: data.imageUrl || null,
        notes: data.notes || null,
        units:
          data.initialUnits && data.initialUnits.length > 0
            ? {
                create: data.initialUnits.map((u) => ({
                  organizationId: user.organizationId,
                  unitNumber: u.unitNumber,
                  bedrooms: u.bedrooms,
                  bathrooms: u.bathrooms,
                  squareFeet: u.squareFeet ?? null,
                  marketRent: u.marketRent,
                  status: "VACANT",
                })),
              }
            : undefined,
      },
      include: { units: true, manager: { select: { id: true, fullName: true } } },
    });

    await recordAuditLog({
      organizationId: user.organizationId,
      actorUserId: user.id,
      action: "PROPERTY_CREATED",
      entityType: "Property",
      entityId: property.id,
      summary: `Created property "${property.name}" (${property.units.length} units)`,
    });

    return NextResponse.json({ property }, { status: 201 });
  } catch (err) {
    console.error("[CREATE PROPERTY ERROR]", err);
    return NextResponse.json({ error: "Failed to create property." }, { status: 500 });
  }
}
