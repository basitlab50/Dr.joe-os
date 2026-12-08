import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { SYSTEM_ROLES } from "../src/lib/permissions";

const prisma = new PrismaClient();

async function main() {
  console.log("[PROPWISE SEED] Initializing multi-tenant organization, roles, and Owner account...");

  const org = await prisma.organization.upsert({
    where: { slug: "dr-joe-real-estate" },
    update: {},
    create: {
      name: "Dr. Joe Real Estate Holdings",
      slug: "dr-joe-real-estate",
      primaryColor: "#064E3B",
      secondaryColor: "#056B4B",
      address: "United States",
      email: "dr.joe@propwise.ai",
      timezone: "America/New_York",
    },
  });

  const departmentNames = [
    { name: "Executive", description: "Company ownership and executive oversight" },
    { name: "Property Management", description: "Portfolio, leasing, tenants, and Section 8 operations" },
    { name: "Finance", description: "Accounting, rent collection, HAP reconciliation, and reporting" },
    { name: "Maintenance", description: "Repairs, inspections, and contractor dispatch" },
    { name: "Marketing", description: "Campaigns, investor relations, and lead outreach" },
    { name: "Operations", description: "General administration and compliance" },
  ];

  const departments: Record<string, string> = {};
  for (const dept of departmentNames) {
    const record = await prisma.department.upsert({
      where: {
        organizationId_name: {
          organizationId: org.id,
          name: dept.name,
        },
      },
      update: { description: dept.description },
      create: {
        organizationId: org.id,
        name: dept.name,
        description: dept.description,
      },
    });
    departments[dept.name] = record.id;
  }

  const roles: Record<string, string> = {};
  for (const r of SYSTEM_ROLES) {
    const record = await prisma.role.upsert({
      where: {
        organizationId_slug: {
          organizationId: org.id,
          slug: r.slug,
        },
      },
      update: {
        name: r.name,
        description: r.description,
        permissions: r.permissions,
      },
      create: {
        organizationId: org.id,
        slug: r.slug,
        name: r.name,
        description: r.description,
        isSystem: true,
        permissions: r.permissions,
      },
    });
    roles[r.slug] = record.id;
  }

  const ownerEmail = "dr.joe@propwise.ai";
  const passwordHash = await bcrypt.hash("Propwise2026!", 12);

  const owner = await prisma.user.upsert({
    where: {
      organizationId_email: {
        organizationId: org.id,
        email: ownerEmail,
      },
    },
    update: {},
    create: {
      organizationId: org.id,
      email: ownerEmail,
      passwordHash,
      fullName: "Dr. Joe",
      jobTitle: "Founder & Chief Executive Officer",
      status: "ACTIVE",
      roleId: roles["owner"],
      departmentId: departments["Executive"],
      assignedPropertyIds: [],
    },
  });

  await prisma.auditLog.create({
    data: {
      organizationId: org.id,
      actorUserId: owner.id,
      source: "SYSTEM",
      action: "SYSTEM_INITIALIZED",
      entityType: "Organization",
      entityId: org.id,
      summary: "Initialized PROPWISE AI organization, 9 system roles, 6 departments, and Owner account.",
    },
  });

  console.log(`[PROPWISE SEED] Complete.`);
  console.log(`  Organization: ${org.name}`);
  console.log(`  Owner Login:  ${ownerEmail} / Propwise2026!`);
}

main()
  .catch((err) => {
    console.error("[PROPWISE SEED ERROR]", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
