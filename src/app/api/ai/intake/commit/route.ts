import { NextRequest, NextResponse } from "next/server";
import path from "path";
import fs from "fs/promises";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { AnalyzedIntakeItem, getStagingDir, INTAKE_DESTINATIONS } from "@/lib/ai/intake";
import { getUploadsRoot } from "@/lib/storage";

export const runtime = "nodejs";
export const maxDuration = 60;

function pickString(row: Record<string, unknown>, keys: string[], fallback = ""): string {
  const entries = Object.entries(row);
  for (const k of keys) {
    const found = entries.find(([ek]) => ek.toLowerCase().replace(/[^a-z0-9]/g, "") === k.toLowerCase().replace(/[^a-z0-9]/g, ""));
    if (found && String(found[1] ?? "").trim()) return String(found[1]).trim();
  }
  return fallback;
}

function pickNumber(row: Record<string, unknown>, keys: string[], fallback = 0): number {
  const str = pickString(row, keys, "");
  if (!str) return fallback;
  const num = Number(str.replace(/[^0-9.-]/g, ""));
  return Number.isFinite(num) ? num : fallback;
}

function getNextWednesday(offsetWeeks: number): Date {
  const now = new Date();
  const day = now.getDay();
  const daysUntilWed = (3 - day + 7) % 7 || 7;
  const target = new Date(now);
  target.setDate(now.getDate() + daysUntilWed + offsetWeeks * 7);
  target.setHours(19, 0, 0, 0);
  return target;
}

export async function POST(request: NextRequest) {
  const auth = await requireApiAuth("ai:use");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  try {
    const body = await request.json();
    const items: AnalyzedIntakeItem[] = Array.isArray(body.items) ? body.items : [];
    const activeItems = items.filter((it) => it.selected && it.destination !== "NEEDS_CLARIFICATION");

    if (activeItems.length === 0) {
      return NextResponse.json(
        { error: "No ready files selected to commit. Resolve any items needing clarification first." },
        { status: 400 }
      );
    }

    const stagingDir = getStagingDir(user.organizationId);
    const orgDocsDir = path.join(getUploadsRoot(), user.organizationId);
    const sharedDir = path.join(getUploadsRoot(), "shared", user.organizationId);
    await fs.mkdir(orgDocsDir, { recursive: true });
    await fs.mkdir(sharedDir, { recursive: true });

    const existingProperties = await prisma.property.findMany({
      where: { organizationId: user.organizationId },
      select: { id: true, name: true },
    });

    const matchPropertyId = (hint?: string | null): string | null => {
      if (!hint) return existingProperties[0]?.id || null;
      const lower = hint.toLowerCase();
      const found = existingProperties.find((p) => p.name.toLowerCase().includes(lower) || lower.includes(p.name.toLowerCase()));
      return found?.id || existingProperties[0]?.id || null;
    };

    const archiveToCompanyDrive = async (item: AnalyzedIntakeItem, category: string) => {
      const srcPath = path.join(stagingDir, item.stagingKey);
      const destKey = `${crypto.randomUUID()}-${item.fileName.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      const destPath = path.join(orgDocsDir, destKey);
      try {
        await fs.copyFile(srcPath, destPath);
      } catch {
        // staged file already moved or missing
      }
      const validCats = new Set([
        "COMPANY",
        "PROPERTY",
        "TENANT",
        "STAFF",
        "FINANCIAL",
        "MAINTENANCE",
        "CONTRACT",
        "SECTION8",
        "MEETING",
        "MARKETING",
      ]);
      const safeCat = validCats.has(category) ? category : "COMPANY";
      await prisma.documentRecord.create({
        data: {
          organizationId: user.organizationId,
          name: item.fileName,
          category: safeCat as never,
          mimeType: item.mimeType || "application/octet-stream",
          sizeBytes: item.sizeBytes || 0,
          storagePath: path.join(user.organizationId, destKey),
          uploadedById: user.id,
          notes: `AI Smart Intake (${item.relativePath}): ${item.summary}`,
        },
      });
    };

    const results: Array<{
      id: string;
      fileName: string;
      destination: string;
      destinationLabel: string;
      href: string;
      recordsCreated: number;
      fileArchived: boolean;
      detail: string;
    }> = [];

    let totalRecordsCreated = 0;
    let totalFilesArchived = 0;
    let wednesdayOffset = 0;

    // Collect any standalone uploaded images in this batch so they automatically attach to created Properties!
    const siblingImages = activeItems
      .filter((it) => it.fileKind === "image" && it.extractedImages && it.extractedImages.length > 0)
      .map((it) => ({
        id: it.id,
        fileName: it.fileName.toLowerCase(),
        dataUrl: it.extractedImages![0].dataUrl,
      }));
    const hasStructuredPropertyDoc = activeItems.some(
      (it) => it.destination === "PROPERTIES" && it.fileKind !== "image"
    );

    for (const item of activeItems) {
      const destMeta = INTAKE_DESTINATIONS.find((d) => d.value === item.destination);
      const rows = Array.isArray(item.extractedRecords) ? item.extractedRecords : [];
      const dupAction = item.duplicateAction || (item.isDuplicate ? "SKIP" : "KEEP_BOTH");
      let created = 0;
      let updated = 0;
      let archived = false;

      if (item.isDuplicate && dupAction === "SKIP") {
        try {
          await fs.unlink(path.join(stagingDir, item.stagingKey));
        } catch {
          // ignore
        }
        results.push({
          id: item.id,
          fileName: item.fileName,
          destination: item.destination,
          destinationLabel: destMeta?.label || item.destination,
          href: destMeta?.href || "/dashboard/documents",
          recordsCreated: 0,
          fileArchived: false,
          detail: "Skipped (duplicate already exists)",
        });
        continue;
      }

      if (item.destination === "PROPERTIES") {
        // If this is a standalone property photo uploaded alongside a property PDF/sheet, attach it to the property & archive the image (don't create a duplicate blank property)
        if (item.fileKind === "image" && hasStructuredPropertyDoc) {
          await archiveToCompanyDrive(item, "PROPERTY");
          archived = true;
        } else {
          const imgs = Array.isArray(item.extractedImages) ? item.extractedImages : [];
          const validPropTypes = new Set(["SINGLE_FAMILY", "MULTI_FAMILY", "DUPLEX", "TOWNHOUSE", "APARTMENT", "COMMERCIAL"]);
          const propRows =
            rows.length > 0
              ? rows
              : [{ name: item.fileName.replace(/\.[^.]+$/, ""), notes: item.summary }];

          for (let idx = 0; idx < propRows.length; idx++) {
            const r = propRows[idx];
            const name = pickString(r, ["name", "property", "propertyName", "title", "building"]);
            if (!name) continue;
            const rawType = pickString(r, ["propertyType", "type"], "MULTI_FAMILY").toUpperCase().replace(/\s+/g, "_");
            const currentValue = pickNumber(r, ["currentValue", "value", "estimatedValue", "price"], 0);
            const acquisitionPrice = pickNumber(r, ["acquisitionPrice", "purchasePrice"], 0);
            const matchingSibling =
              siblingImages.find((img) =>
                name
                  .toLowerCase()
                  .split(/\s+/)
                  .some((w) => w.length >= 4 && img.fileName.includes(w))
              ) || siblingImages[idx] || siblingImages[0];
            const embeddedPhoto = imgs[idx]?.dataUrl || imgs[0]?.dataUrl || matchingSibling?.dataUrl || null;

            const existingProp =
              dupAction === "OVERWRITE"
                ? await prisma.property.findFirst({
                    where: { organizationId: user.organizationId, name: { equals: name, mode: "insensitive" } },
                  })
                : null;

            const createdProp = existingProp
              ? await prisma.property.update({
                  where: { id: existingProp.id },
                  data: {
                    addressLine1: pickString(r, ["addressLine1", "address", "street"], existingProp.addressLine1),
                    city: pickString(r, ["city"], existingProp.city),
                    state: pickString(r, ["state"], existingProp.state),
                    zipCode: pickString(r, ["zipCode", "zip", "postalCode"], existingProp.zipCode),
                    propertyType: (validPropTypes.has(rawType) ? rawType : existingProp.propertyType) as never,
                    ownershipInfo: pickString(r, ["ownershipInfo", "ownership", "owner", "entity"], existingProp.ownershipInfo || "Dr. Joe Real Estate Holdings"),
                    currentValue: currentValue > 0 ? currentValue : existingProp.currentValue,
                    acquisitionPrice: acquisitionPrice > 0 ? acquisitionPrice : existingProp.acquisitionPrice,
                    imageUrl: embeddedPhoto || existingProp.imageUrl,
                    notes: pickString(r, ["notes", "description", "summary"], existingProp.notes || item.summary) || null,
                  },
                })
              : await prisma.property.create({
                  data: {
                    organizationId: user.organizationId,
                    name,
                    addressLine1: pickString(r, ["addressLine1", "address", "street"], "Address pending"),
                    city: pickString(r, ["city"], "Washington"),
                    state: pickString(r, ["state"], "DC"),
                    zipCode: pickString(r, ["zipCode", "zip", "postalCode"], "20001"),
                    propertyType: (validPropTypes.has(rawType) ? rawType : "MULTI_FAMILY") as never,
                    ownershipInfo: pickString(r, ["ownershipInfo", "ownership", "owner", "entity"], "Dr. Joe Real Estate Holdings"),
                    currentValue: currentValue > 0 ? currentValue : null,
                    acquisitionPrice: acquisitionPrice > 0 ? acquisitionPrice : null,
                    imageUrl: embeddedPhoto,
                    notes: pickString(r, ["notes", "description", "summary"], item.summary) || null,
                  },
                });
            if (existingProp) updated += 1;
            else created += 1;

            // Also create extracted units (and optional tenant + lease) if present in the PDF/spreadsheet!
            const rawUnits = Array.isArray(r.units) ? (r.units as Array<Record<string, unknown>>) : [];
            for (let uIdx = 0; uIdx < rawUnits.length; uIdx++) {
              const u = rawUnits[uIdx];
              const unitNumber = pickString(u, ["unitNumber", "unit", "number"], String(uIdx + 1));
              const rent = pickNumber(u, ["marketRent", "rent", "monthlyRent"], 1800);
              const beds = Math.max(0, Math.round(pickNumber(u, ["bedrooms", "beds"], 2)));
              const baths = Math.max(1, pickNumber(u, ["bathrooms", "baths"], 1));
              const sqft = Math.round(pickNumber(u, ["squareFeet", "sqft"], 0));
              const uStatusRaw = pickString(u, ["status"], "VACANT").toUpperCase();
              const uStatus = ["OCCUPIED", "VACANT", "MAINTENANCE"].includes(uStatusRaw) ? uStatusRaw : "VACANT";

              const createdUnit = await prisma.propertyUnit.create({
                data: {
                  organizationId: user.organizationId,
                  propertyId: createdProp.id,
                  unitNumber,
                  bedrooms: beds,
                  bathrooms: baths,
                  squareFeet: sqft > 0 ? sqft : null,
                  marketRent: rent,
                  status: uStatus as never,
                },
              });

              const tenantName = pickString(u, ["tenantName", "tenant", "resident"]);
              if (tenantName) {
                const createdTenant = await prisma.tenant.create({
                  data: {
                    organizationId: user.organizationId,
                    fullName: tenantName,
                    email: pickString(u, ["tenantEmail", "email"]) || null,
                    phone: pickString(u, ["tenantPhone", "phone"]) || null,
                    notes: `Imported from ${item.fileName} (${createdProp.name} Unit ${unitNumber})`,
                  },
                });
                await prisma.lease.create({
                  data: {
                    organizationId: user.organizationId,
                    propertyId: createdProp.id,
                    unitId: createdUnit.id,
                    tenantId: createdTenant.id,
                    startDate: new Date(),
                    endDate: new Date(Date.now() + 365 * 86400000),
                    monthlyRent: rent,
                    securityDeposit: rent,
                    status: "ACTIVE",
                  },
                });
              }
            }
          }
          await archiveToCompanyDrive(item, "PROPERTY");
          archived = true;
        }
      } else if (item.destination === "TENANTS") {
        for (const r of rows) {
          const fullName = pickString(r, ["fullName", "name", "tenant", "tenantName", "resident"]);
          if (!fullName) continue;
          await prisma.tenant.create({
            data: {
              organizationId: user.organizationId,
              fullName,
              email: pickString(r, ["email", "emailAddress"]) || null,
              phone: pickString(r, ["phone", "phoneNumber", "mobile"]) || null,
              currentAddress: pickString(r, ["address", "currentAddress", "unit"]) || null,
              notes: pickString(r, ["notes", "status"]) || `Imported via AI Smart Intake from ${item.fileName}`,
            },
          });
          created += 1;
        }
        await archiveToCompanyDrive(item, "TENANT");
        archived = true;
      } else if (item.destination === "WEALTH_WEDNESDAY") {
        const topics =
          rows.length > 0
            ? rows
            : [{ topic: item.fileName.replace(/\.[^.]+$/, ""), details: item.summary }];
        for (const r of topics) {
          const topic = pickString(r, ["topic", "title", "episode", "subject", "name"]);
          if (!topic) continue;
          const rawDate = pickString(r, ["episodeDate", "date", "scheduledDate"]);
          const parsedDate = rawDate && !Number.isNaN(Date.parse(rawDate)) ? new Date(rawDate) : getNextWednesday(wednesdayOffset++);
          await prisma.worldWednesdaySession.create({
            data: {
              organizationId: user.organizationId,
              episodeDate: parsedDate,
              streamTime: pickString(r, ["streamTime", "time"], "7:00 PM EST"),
              topic,
              details: pickString(r, ["details", "description", "outline", "notes"], item.summary),
              keyTakeaways: pickString(r, ["keyTakeaways", "takeaways", "bullets"]) || null,
              platforms: pickString(r, ["platforms"], "YouTube Live & Facebook Live"),
              status: "SCHEDULED",
            },
          });
          created += 1;
        }
        await archiveToCompanyDrive(item, "MARKETING");
        archived = true;
      } else if (item.destination === "EMAIL_CONTACTS") {
        for (const r of rows) {
          const email = pickString(r, ["email", "emailAddress", "mail"]).toLowerCase();
          if (!email || !email.includes("@")) continue;
          const fullName = pickString(r, ["fullName", "name", "firstName"], email.split("@")[0]);
          await prisma.emailContact.upsert({
            where: { organizationId_email: { organizationId: user.organizationId, email } },
            update: {
              fullName,
              category: pickString(r, ["category", "type", "role"], "Contact"),
              groupName: pickString(r, ["group", "groupName", "segment", "list"], "AI Imported Contacts"),
              status: "SUBSCRIBED",
            },
            create: {
              organizationId: user.organizationId,
              fullName,
              email,
              category: pickString(r, ["category", "type", "role"], "Contact"),
              groupName: pickString(r, ["group", "groupName", "segment", "list"], "AI Imported Contacts"),
              status: "SUBSCRIBED",
            },
          });
          created += 1;
        }
        await archiveToCompanyDrive(item, "MARKETING");
        archived = true;
      } else if (item.destination === "FINANCE") {
        for (const r of rows) {
          const desc = pickString(r, ["description", "memo", "title", "category", "item"]);
          const amt = pickNumber(r, ["amount", "expectedAmount", "paidAmount", "total", "rent", "cost"], 0);
          if (!desc && amt === 0) continue;
          const rawType = pickString(r, ["type"], "").toUpperCase();
          const isExpense =
            rawType.includes("EXPENSE") ||
            desc.toLowerCase().includes("repair") ||
            desc.toLowerCase().includes("expense") ||
            desc.toLowerCase().includes("invoice");
          const rawDate = pickString(r, ["date", "dueDate", "paidDate"]);
          const txDate = rawDate && !Number.isNaN(Date.parse(rawDate)) ? new Date(rawDate) : new Date();
          await prisma.financialTransaction.create({
            data: {
              organizationId: user.organizationId,
              propertyId: matchPropertyId(pickString(r, ["property", "propertyName"], item.linkedPropertyHint || "")),
              type: (isExpense ? "OTHER_EXPENSE" : "RENT_PAYMENT") as never,
              category: pickString(r, ["category"], isExpense ? "Operating Expense" : "Rental Income"),
              description: desc || `Imported from ${item.fileName}`,
              expectedAmount: Math.abs(amt),
              paidAmount: Math.abs(amt),
              dueDate: txDate,
              paidDate: txDate,
              status: "PAID",
            },
          });
          created += 1;
        }
        await archiveToCompanyDrive(item, "FINANCIAL");
        archived = true;
      } else if (item.destination === "MAINTENANCE") {
        const tickets = rows.length > 0 ? rows : [{ title: item.fileName.replace(/\.[^.]+$/, ""), description: item.summary }];
        for (const r of tickets) {
          const title = pickString(r, ["title", "issue", "request", "subject", "description"]);
          const propId = matchPropertyId(pickString(r, ["property", "propertyName"], item.linkedPropertyHint || ""));
          if (!title || !propId) continue;
          await prisma.maintenanceRequest.create({
            data: {
              organizationId: user.organizationId,
              propertyId: propId,
              title: title.slice(0, 140),
              description: pickString(r, ["description", "details", "notes"], item.summary),
              priority: "MEDIUM",
              status: "NEW",
            },
          });
          created += 1;
        }
        await archiveToCompanyDrive(item, "MAINTENANCE");
        archived = true;
      } else if (item.destination === "TASKS") {
        const taskList = rows.length > 0 ? rows : [{ title: item.fileName.replace(/\.[^.]+$/, ""), description: item.summary }];
        for (const r of taskList) {
          const title = pickString(r, ["title", "task", "action", "item", "name"]);
          if (!title) continue;
          await prisma.task.create({
            data: {
              organizationId: user.organizationId,
              title: title.slice(0, 160),
              description: pickString(r, ["description", "notes", "details"], item.summary),
              priority: "MEDIUM",
              status: "TODO",
              assigneeId: user.id,
              createdById: user.id,
            },
          });
          created += 1;
        }
      } else if (item.destination === "MEETINGS") {
        const meetList = rows.length > 0 ? rows : [{ title: item.fileName.replace(/\.[^.]+$/, ""), description: item.summary }];
        for (const r of meetList) {
          const title = pickString(r, ["title", "meeting", "subject", "topic"]);
          if (!title) continue;
          const start = new Date(Date.now() + 86400000);
          const end = new Date(start.getTime() + 45 * 60000);
          await prisma.meeting.create({
            data: {
              organizationId: user.organizationId,
              title,
              description: pickString(r, ["description", "agenda", "notes"], item.summary),
              startTime: start,
              endTime: end,
              roomCode: `drjoe-${Math.random().toString(36).slice(2, 8)}`,
              hostUserId: user.id,
              attendeeNames: pickString(r, ["attendees", "attendeeNames", "participants"]) || null,
              status: "SCHEDULED",
            },
          });
          created += 1;
        }
        await archiveToCompanyDrive(item, "MEETING");
        archived = true;
      } else if (item.destination === "FILE_SHARING") {
        const srcPath = path.join(stagingDir, item.stagingKey);
        const destKey = `${crypto.randomUUID()}-${item.fileName.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
        const destPath = path.join(sharedDir, destKey);
        try {
          await fs.copyFile(srcPath, destPath);
        } catch {
          // ignore
        }
        await prisma.sharedFile.create({
          data: {
            organizationId: user.organizationId,
            name: item.fileName,
            fileKind: "UPLOAD",
            mimeType: item.mimeType || "application/octet-stream",
            sizeBytes: item.sizeBytes || 0,
            storagePath: path.join("shared", user.organizationId, destKey),
            visibility: "ALL_STAFF",
            uploadedById: user.id,
            uploadedByName: user.fullName,
          },
        });
        archived = true;
      } else {
        // SECTION8 or COMPANY_DRIVE
        await archiveToCompanyDrive(item, item.destination === "SECTION8" ? "SECTION8" : item.documentCategory);
        archived = true;
      }

      // Clean up staged copy
      try {
        await fs.unlink(path.join(stagingDir, item.stagingKey));
      } catch {
        // ignore cleanup error
      }

      totalRecordsCreated += created;
      if (archived) totalFilesArchived += 1;

      results.push({
        id: item.id,
        fileName: item.fileName,
        destination: item.destination,
        destinationLabel: destMeta?.label || item.destination,
        href: destMeta?.href || "/dashboard/documents",
        recordsCreated: created,
        fileArchived: archived,
        detail:
          created > 0 || updated > 0
            ? `${created > 0 ? `Created ${created}` : ""}${created > 0 && updated > 0 ? " & " : ""}${updated > 0 ? `Updated ${updated}` : ""} record${created + updated === 1 ? "" : "s"}${archived ? " & archived file" : ""}`
            : `Filed safely into ${destMeta?.label || item.destination}`,
      });
    }

    await recordAuditLog({
      organizationId: user.organizationId,
      actorUserId: user.id,
      action: "AI_SMART_INTAKE_COMMITTED",
      entityType: "Organization",
      entityId: user.organizationId,
      summary: `AI Smart Intake sorted ${results.length} files (${totalRecordsCreated} records created, ${totalFilesArchived} files archived)`,
    });

    return NextResponse.json({
      results,
      totalFilesProcessed: results.length,
      totalRecordsCreated,
      totalFilesArchived,
    });
  } catch (err) {
    console.error("[AI INTAKE COMMIT ERROR]", err);
    return NextResponse.json({ error: "Failed to commit sorted files." }, { status: 500 });
  }
}
