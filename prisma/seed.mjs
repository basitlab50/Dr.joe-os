import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const ALL_PERMISSIONS = [
  "dashboard:read",
  "ai:use",
  "ai:execute",
  "properties:read",
  "properties:write",
  "properties:delete",
  "tenants:read",
  "tenants:write",
  "tenants:delete",
  "section8:read",
  "section8:write",
  "staff:read",
  "staff:write",
  "roles:manage",
  "maintenance:read",
  "maintenance:write",
  "maintenance:assign",
  "finance:read",
  "finance:write",
  "finance:export",
  "documents:read",
  "documents:write",
  "documents:confidential",
  "tasks:read",
  "tasks:write",
  "reports:read",
  "reports:export",
  "settings:read",
  "settings:write",
  "audit:read",
  "meetings:read",
  "calendar:read",
  "messages:read",
  "campaigns:read",
  "automations:read",
];

const SYSTEM_ROLES = [
  {
    slug: "owner",
    name: "Owner / Super Administrator",
    description: "Unrestricted executive control across all modules, financials, staff, and AI operations.",
    permissions: ALL_PERMISSIONS,
  },
  {
    slug: "administrator",
    name: "Administrator",
    description: "Broad operational and administrative authority across departments and settings.",
    permissions: ALL_PERMISSIONS.filter((p) => p !== "roles:manage"),
  },
  {
    slug: "property_manager",
    name: "Property Manager",
    description: "Manages assigned properties, units, tenants, leases, Section 8 records, and maintenance.",
    permissions: [
      "dashboard:read",
      "ai:use",
      "properties:read",
      "properties:write",
      "tenants:read",
      "tenants:write",
      "section8:read",
      "section8:write",
      "maintenance:read",
      "maintenance:write",
      "maintenance:assign",
      "documents:read",
      "documents:write",
      "tasks:read",
      "tasks:write",
      "reports:read",
      "calendar:read",
      "meetings:read",
      "messages:read",
    ],
  },
  {
    slug: "finance_manager",
    name: "Finance Manager",
    description: "Full access to financial ledger, Section 8 payments, rent tracking, and reporting exports.",
    permissions: [
      "dashboard:read",
      "ai:use",
      "properties:read",
      "tenants:read",
      "section8:read",
      "finance:read",
      "finance:write",
      "finance:export",
      "documents:read",
      "documents:write",
      "documents:confidential",
      "tasks:read",
      "tasks:write",
      "reports:read",
      "reports:export",
      "messages:read",
    ],
  },
  {
    slug: "maintenance_manager",
    name: "Maintenance Manager",
    description: "Oversees maintenance requests, contractors, repair schedules, and technician assignments.",
    permissions: [
      "dashboard:read",
      "ai:use",
      "properties:read",
      "tenants:read",
      "maintenance:read",
      "maintenance:write",
      "maintenance:assign",
      "documents:read",
      "documents:write",
      "tasks:read",
      "tasks:write",
      "calendar:read",
      "messages:read",
    ],
  },
  {
    slug: "maintenance_technician",
    name: "Maintenance Technician",
    description: "Views and updates assigned maintenance jobs, uploads completion notes and costs.",
    permissions: [
      "maintenance:read",
      "maintenance:write",
      "documents:read",
      "documents:write",
      "tasks:read",
      "tasks:write",
      "calendar:read",
      "messages:read",
    ],
  },
  {
    slug: "marketing_manager",
    name: "Marketing Manager",
    description: "Manages email campaigns, contact segments, property listings, and marketing analytics.",
    permissions: [
      "dashboard:read",
      "ai:use",
      "properties:read",
      "documents:read",
      "documents:write",
      "tasks:read",
      "tasks:write",
      "campaigns:read",
      "reports:read",
      "calendar:read",
      "meetings:read",
      "messages:read",
    ],
  },
  {
    slug: "marketing_staff",
    name: "Marketing Staff",
    description: "Drafts email campaigns, manages approved contact lists, and completes marketing tasks.",
    permissions: [
      "properties:read",
      "documents:read",
      "tasks:read",
      "tasks:write",
      "campaigns:read",
      "messages:read",
    ],
  },
  {
    slug: "general_staff",
    name: "General Staff",
    description: "Standard workspace access for assigned tasks, calendar, internal messaging, and shared files.",
    permissions: [
      "documents:read",
      "tasks:read",
      "tasks:write",
      "calendar:read",
      "messages:read",
    ],
  },
];

async function main() {
  console.log("[PROPWISE SEED] Initializing multi-tenant organization, roles, and Owner account...");

  const org = await prisma.organization.upsert({
    where: { slug: "dr-joe-real-estate" },
    update: {
      name: "Dr. Joe",
      logoUrl: "/dr-joe-logo.png",
    },
    create: {
      name: "Dr. Joe",
      slug: "dr-joe-real-estate",
      logoUrl: "/dr-joe-logo.png",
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

  const departments = {};
  for (const dept of departmentNames) {
    const record = await prisma.department.upsert({
      where: { organizationId_name: { organizationId: org.id, name: dept.name } },
      update: { description: dept.description },
      create: { organizationId: org.id, name: dept.name, description: dept.description },
    });
    departments[dept.name] = record.id;
  }

  const roles = {};
  for (const r of SYSTEM_ROLES) {
    const record = await prisma.role.upsert({
      where: { organizationId_slug: { organizationId: org.id, slug: r.slug } },
      update: { name: r.name, description: r.description, permissions: r.permissions },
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
    where: { organizationId_email: { organizationId: org.id, email: ownerEmail } },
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
