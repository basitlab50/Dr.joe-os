import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { invalidateCachePrefix } from "@/lib/cache";

export async function POST() {
  const auth = await requireApiAuth("settings:write");
  if ("error" in auth) return auth.error;
  const { user } = auth;
  const orgId = user.organizationId;

  const existingDemo = await prisma.property.count({
    where: { organizationId: orgId, isDemo: true },
  });
  if (existingDemo > 0) {
    return NextResponse.json({ message: "Demo portfolio is already loaded." });
  }

  // Fetch roles & departments to create realistic demo staff (including Michael for AI voice tests)
  const [roles, depts] = await Promise.all([
    prisma.role.findMany({ where: { organizationId: orgId } }),
    prisma.department.findMany({ where: { organizationId: orgId } }),
  ]);
  const roleBySlug = Object.fromEntries(roles.map((r) => [r.slug, r.id]));
  const deptByName = Object.fromEntries(depts.map((d) => [d.name, d.id]));
  const demoPass = await bcrypt.hash("DemoStaff2026!", 10);

  const staffSpecs = [
    {
      email: "michael.tech.demo@propwise.ai",
      fullName: "Michael Brooks (DEMO)",
      jobTitle: "Lead Maintenance Technician",
      roleId: roleBySlug["maintenance_technician"] || user.roleId,
      departmentId: deptByName["Maintenance"] || null,
      phone: "(202) 555-0181",
    },
    {
      email: "sarah.pm.demo@propwise.ai",
      fullName: "Sarah Jenkins (DEMO)",
      jobTitle: "Senior Property Manager",
      roleId: roleBySlug["property_manager"] || user.roleId,
      departmentId: deptByName["Property Management"] || null,
      phone: "(202) 555-0182",
    },
    {
      email: "david.fin.demo@propwise.ai",
      fullName: "David Osei (DEMO)",
      jobTitle: "Finance & Section 8 Controller",
      roleId: roleBySlug["finance_manager"] || user.roleId,
      departmentId: deptByName["Finance"] || null,
      phone: "(202) 555-0183",
    },
    {
      email: "maya.social.demo@propwise.ai",
      fullName: "Maya Lin (DEMO)",
      jobTitle: "Social Media & Marketing Manager",
      roleId: roleBySlug["marketing_manager"] || user.roleId,
      departmentId: deptByName["Marketing"] || null,
      phone: "(202) 555-0184",
    },
  ];

  const demoStaff: Record<string, { id: string; fullName: string }> = {};
  for (const s of staffSpecs) {
    const u = await prisma.user.upsert({
      where: { organizationId_email: { organizationId: orgId, email: s.email } },
      update: { status: "ACTIVE" },
      create: {
        organizationId: orgId,
        email: s.email,
        passwordHash: demoPass,
        fullName: s.fullName,
        jobTitle: s.jobTitle,
        phone: s.phone,
        roleId: s.roleId,
        departmentId: s.departmentId,
        status: "ACTIVE",
        assignedPropertyIds: [],
      },
    });
    demoStaff[s.email] = { id: u.id, fullName: u.fullName };
  }

  const michaelId = demoStaff["michael.tech.demo@propwise.ai"].id;
  const sarahId = demoStaff["sarah.pm.demo@propwise.ai"].id;
  const mayaId = demoStaff["maya.social.demo@propwise.ai"].id;

  // Create 5 rich US properties with 15 units
  const prop1 = await prisma.property.create({
    data: {
      organizationId: orgId,
      name: "Emerald Oaks Apartments — Main Street (DEMO)",
      propertyType: "APARTMENT",
      addressLine1: "420 Main Street NW",
      city: "Washington",
      state: "DC",
      zipCode: "20001",
      ownershipInfo: "Dr. Joe Holdings LLC",
      currentValue: 2450000,
      managerId: sarahId,
      imageUrl: "/properties/emerald-oaks.jpg",
      isDemo: true,
      units: {
        create: [
          { organizationId: orgId, unitNumber: "101", bedrooms: 2, bathrooms: 1, squareFeet: 920, marketRent: 2150, status: "OCCUPIED" },
          { organizationId: orgId, unitNumber: "102", bedrooms: 2, bathrooms: 2, squareFeet: 1050, marketRent: 2350, status: "OCCUPIED" },
          { organizationId: orgId, unitNumber: "201", bedrooms: 1, bathrooms: 1, squareFeet: 740, marketRent: 1750, status: "VACANT" },
          { organizationId: orgId, unitNumber: "202", bedrooms: 3, bathrooms: 2, squareFeet: 1280, marketRent: 2650, status: "OCCUPIED" },
        ],
      },
    },
    include: { units: true },
  });

  const prop2 = await prisma.property.create({
    data: {
      organizationId: orgId,
      name: "Capitol View Townhomes (DEMO)",
      propertyType: "TOWNHOUSE",
      addressLine1: "1185 Pennsylvania Ave SE",
      city: "Washington",
      state: "DC",
      zipCode: "20003",
      ownershipInfo: "Dr. Joe Holdings LLC",
      currentValue: 1680000,
      managerId: sarahId,
      imageUrl: "/properties/capitol-view.jpg",
      isDemo: true,
      units: {
        create: [
          { organizationId: orgId, unitNumber: "A", bedrooms: 3, bathrooms: 2.5, squareFeet: 1580, marketRent: 2850, status: "OCCUPIED" },
          { organizationId: orgId, unitNumber: "B", bedrooms: 3, bathrooms: 2.5, squareFeet: 1580, marketRent: 2850, status: "OCCUPIED" },
          { organizationId: orgId, unitNumber: "C", bedrooms: 2, bathrooms: 2, squareFeet: 1200, marketRent: 2300, status: "VACANT" },
        ],
      },
    },
    include: { units: true },
  });

  const prop3 = await prisma.property.create({
    data: {
      organizationId: orgId,
      name: "Silver Spring Terrace Duplex (DEMO)",
      propertyType: "DUPLEX",
      addressLine1: "814 Georgia Ave",
      city: "Silver Spring",
      state: "MD",
      zipCode: "20910",
      ownershipInfo: "Dr. Joe Holdings LLC",
      currentValue: 920000,
      managerId: sarahId,
      imageUrl: "/properties/maplewood-duplex.jpg",
      isDemo: true,
      units: {
        create: [
          { organizationId: orgId, unitNumber: "Upper", bedrooms: 3, bathrooms: 2, squareFeet: 1420, marketRent: 2400, status: "OCCUPIED" },
          { organizationId: orgId, unitNumber: "Lower", bedrooms: 2, bathrooms: 1, squareFeet: 1080, marketRent: 1950, status: "MAINTENANCE" },
        ],
      },
    },
    include: { units: true },
  });

  const prop4 = await prisma.property.create({
    data: {
      organizationId: orgId,
      name: "Harbor Point Residences (DEMO)",
      propertyType: "MULTI_FAMILY",
      addressLine1: "305 Light Street",
      city: "Baltimore",
      state: "MD",
      zipCode: "21202",
      ownershipInfo: "Dr. Joe Holdings LLC",
      currentValue: 1420000,
      managerId: user.id,
      imageUrl: "/properties/harbor-point.jpg",
      isDemo: true,
      units: {
        create: [
          { organizationId: orgId, unitNumber: "1A", bedrooms: 2, bathrooms: 1, squareFeet: 880, marketRent: 1650, status: "OCCUPIED" },
          { organizationId: orgId, unitNumber: "1B", bedrooms: 2, bathrooms: 1, squareFeet: 880, marketRent: 1650, status: "OCCUPIED" },
          { organizationId: orgId, unitNumber: "2A", bedrooms: 1, bathrooms: 1, squareFeet: 690, marketRent: 1380, status: "VACANT" },
        ],
      },
    },
    include: { units: true },
  });

  // Create 8 realistic tenants
  const tenantNames = [
    { fullName: "Marcus Vance (DEMO)", email: "marcus.vance@example.com", phone: "(202) 555-0142" },
    { fullName: "Denise Carter (DEMO)", email: "denise.carter@example.com", phone: "(202) 555-0143" },
    { fullName: "Anthony Reed (DEMO)", email: "anthony.reed@example.com", phone: "(202) 555-0144" },
    { fullName: "Elena Brooks (DEMO)", email: "elena.brooks@example.com", phone: "(202) 555-0198" },
    { fullName: "Tasha Williams (DEMO)", email: "tasha.williams@example.com", phone: "(301) 555-0175" },
    { fullName: "Robert Mensah (DEMO)", email: "robert.mensah@example.com", phone: "(301) 555-0176" },
    { fullName: "Keisha Jordan (DEMO)", email: "keisha.jordan@example.com", phone: "(410) 555-0161" },
    { fullName: "Carlos Rivera (DEMO)", email: "carlos.rivera@example.com", phone: "(410) 555-0162" },
  ];

  const tenants = [];
  for (const t of tenantNames) {
    tenants.push(
      await prisma.tenant.create({
        data: { organizationId: orgId, ...t, status: "ACTIVE", isDemo: true },
      })
    );
  }

  const now = new Date();
  const startPast = new Date(now.getFullYear(), now.getMonth() - 8, 1);
  const in28Days = new Date(now.getTime() + 28 * 86400000);
  const in45Days = new Date(now.getTime() + 45 * 86400000);
  const in220Days = new Date(now.getTime() + 220 * 86400000);

  const leaseSpecs = [
    { prop: prop1, unit: prop1.units[0], tenant: tenants[0], rent: 2150, end: in28Days, s8: true, status: "EXPIRING" as const },
    { prop: prop1, unit: prop1.units[1], tenant: tenants[1], rent: 2350, end: in220Days, s8: true, status: "ACTIVE" as const },
    { prop: prop1, unit: prop1.units[3], tenant: tenants[2], rent: 2650, end: in45Days, s8: false, status: "EXPIRING" as const },
    { prop: prop2, unit: prop2.units[0], tenant: tenants[3], rent: 2850, end: in220Days, s8: false, status: "ACTIVE" as const },
    { prop: prop2, unit: prop2.units[1], tenant: tenants[4], rent: 2850, end: in220Days, s8: true, status: "ACTIVE" as const },
    { prop: prop3, unit: prop3.units[0], tenant: tenants[5], rent: 2400, end: in45Days, s8: true, status: "EXPIRING" as const },
    { prop: prop4, unit: prop4.units[0], tenant: tenants[6], rent: 1650, end: in220Days, s8: false, status: "ACTIVE" as const },
    { prop: prop4, unit: prop4.units[1], tenant: tenants[7], rent: 1650, end: in220Days, s8: false, status: "ACTIVE" as const },
  ];

  const leases = [];
  for (const ls of leaseSpecs) {
    leases.push(
      await prisma.lease.create({
        data: {
          organizationId: orgId,
          propertyId: ls.prop.id,
          unitId: ls.unit.id,
          tenantId: ls.tenant.id,
          startDate: startPast,
          endDate: ls.end,
          monthlyRent: ls.rent,
          securityDeposit: ls.rent,
          isSection8: ls.s8,
          status: ls.status,
        },
      })
    );
  }

  // Housing Authorities + 4 Section 8 HCV Vouchers + Inspections
  const dcHa = await prisma.housingAuthority.create({
    data: {
      organizationId: orgId,
      name: "DC Housing Authority — DCHA (DEMO)",
      contactName: "HCV Landlord Desk",
      email: "landlords@dcha-demo.gov",
      phone: "(202) 555-0100",
    },
  });
  const mdHa = await prisma.housingAuthority.create({
    data: {
      organizationId: orgId,
      name: "Montgomery County HOC (DEMO)",
      contactName: "Voucher Compliance Team",
      email: "hcv@hoc-demo.gov",
      phone: "(301) 555-0109",
    },
  });

  const s8Records = [
    { tenant: tenants[0], lease: leases[0], ha: dcHa, voucher: "HCV-DC-2026-8841", hap: 1750, share: 400, recertDays: 19, propId: prop1.id, unitId: prop1.units[0].id, inspDays: 9, inspResult: "SCHEDULED" as const },
    { tenant: tenants[1], lease: leases[1], ha: dcHa, voucher: "HCV-DC-2026-8912", hap: 1900, share: 450, recertDays: 52, propId: prop1.id, unitId: prop1.units[1].id, inspDays: -4, inspResult: "REINSPECTION_REQUIRED" as const },
    { tenant: tenants[4], lease: leases[4], ha: dcHa, voucher: "HCV-DC-2026-9045", hap: 2300, share: 550, recertDays: 88, propId: prop2.id, unitId: prop2.units[1].id, inspDays: 21, inspResult: "SCHEDULED" as const },
    { tenant: tenants[5], lease: leases[5], ha: mdHa, voucher: "HCV-MD-2026-4410", hap: 1850, share: 550, recertDays: 15, propId: prop3.id, unitId: prop3.units[0].id, inspDays: 12, inspResult: "PASSED" as const },
  ];

  for (const rec of s8Records) {
    const s8 = await prisma.section8Record.create({
      data: {
        organizationId: orgId,
        tenantId: rec.tenant.id,
        leaseId: rec.lease.id,
        housingAuthorityId: rec.ha.id,
        voucherNumber: rec.voucher,
        hapAmount: rec.hap,
        tenantPortion: rec.share,
        contractStartDate: startPast,
        contractEndDate: rec.lease.endDate,
        annualRecertificationDate: new Date(now.getTime() + rec.recertDays * 86400000),
        status: rec.recertDays <= 25 ? "RECERTIFICATION_DUE" : "ACTIVE",
      },
    });
    await prisma.section8Inspection.create({
      data: {
        organizationId: orgId,
        section8RecordId: s8.id,
        propertyId: rec.propId,
        unitId: rec.unitId,
        scheduledDate: new Date(now.getTime() + rec.inspDays * 86400000),
        inspectorName: "D. Carter (NSPIRE)",
        result: rec.inspResult,
        notes: rec.inspResult === "REINSPECTION_REQUIRED" ? "Smoke detector battery & GFCI outlet check required." : "Annual HCV inspection",
      },
    });
  }

  // Maintenance Requests (several urgent unassigned so Dr. Joe can say "Assign the urgent ones to Michael")
  await prisma.maintenanceRequest.createMany({
    data: [
      {
        organizationId: orgId,
        propertyId: prop1.id,
        unitId: prop1.units[0].id,
        tenantId: tenants[0].id,
        title: "HVAC compressor failure — Main Street Unit 101",
        description: "Air conditioning stopped cooling completely; needs urgent compressor diagnostic.",
        category: "HVAC",
        priority: "URGENT",
        status: "APPROVED",
        estimatedCost: 780,
        isDemo: true,
      },
      {
        organizationId: orgId,
        propertyId: prop2.id,
        unitId: prop2.units[1].id,
        tenantId: tenants[4].id,
        title: "Active kitchen sink leak — Capitol View Unit B",
        description: "Water leaking under kitchen cabinet; shutoff valve tightened temporarily.",
        category: "Plumbing",
        priority: "EMERGENCY",
        status: "NEW",
        estimatedCost: 420,
        isDemo: true,
      },
      {
        organizationId: orgId,
        propertyId: prop1.id,
        unitId: prop1.units[1].id,
        tenantId: tenants[1].id,
        title: "NSPIRE reinspection GFCI outlet & smoke alarm fix",
        description: "Required for Section 8 reinspection compliance before deadline.",
        category: "Electrical",
        priority: "URGENT",
        status: "PENDING_REVIEW",
        estimatedCost: 260,
        isDemo: true,
      },
      {
        organizationId: orgId,
        propertyId: prop3.id,
        unitId: prop3.units[1].id,
        title: "Lower unit turnover paint & flooring refresh",
        description: "Prepare Silver Spring Lower unit for new tenant move-in.",
        category: "Turnover",
        priority: "MEDIUM",
        status: "IN_PROGRESS",
        assignedStaffId: michaelId,
        estimatedCost: 1450,
        isDemo: true,
      },
      {
        organizationId: orgId,
        propertyId: prop4.id,
        unitId: prop4.units[0].id,
        tenantId: tenants[6].id,
        title: "Exterior porch light fixture replacement",
        description: "Front entryway motion sensor light flickering.",
        category: "Electrical",
        priority: "LOW",
        status: "ASSIGNED",
        assignedStaffId: michaelId,
        estimatedCost: 140,
        isDemo: true,
      },
      {
        organizationId: orgId,
        propertyId: prop1.id,
        unitId: prop1.units[0].id,
        tenantId: tenants[0].id,
        title: "Replaced hot water heater & flushed tank",
        description: "Installed new 50-gallon Rheem water heater and verified pressure relief valve.",
        category: "Plumbing",
        priority: "HIGH",
        status: "COMPLETED",
        assignedStaffId: michaelId,
        estimatedCost: 1200,
        actualCost: 1185,
        completedAt: new Date(now.getTime() - 42 * 86400000),
        isDemo: true,
      },
      {
        organizationId: orgId,
        propertyId: prop2.id,
        unitId: prop2.units[0].id,
        tenantId: tenants[3].id,
        title: "Annual HVAC furnace tune-up & filter replacement",
        description: "Cleaned burners, replaced MERV-11 filters, and tested thermostat calibration.",
        category: "HVAC",
        priority: "MEDIUM",
        status: "COMPLETED",
        assignedStaffId: michaelId,
        estimatedCost: 310,
        actualCost: 295,
        completedAt: new Date(now.getTime() - 29 * 86400000),
        isDemo: true,
      },
      {
        organizationId: orgId,
        propertyId: prop3.id,
        unitId: prop3.units[0].id,
        tenantId: tenants[5].id,
        title: "Roof flashing & gutter sealant repair",
        description: "Resealed rear dormer flashing and cleared downspouts ahead of winter rain.",
        category: "Roofing",
        priority: "HIGH",
        status: "COMPLETED",
        assignedStaffId: michaelId,
        estimatedCost: 680,
        actualCost: 650,
        completedAt: new Date(now.getTime() - 55 * 86400000),
        isDemo: true,
      },
      {
        organizationId: orgId,
        propertyId: prop4.id,
        unitId: prop4.units[1].id,
        tenantId: tenants[7].id,
        title: "Bathroom vanity faucet & drain trap replacement",
        description: "Replaced corroded P-trap and installed new brushed-nickel faucet.",
        category: "Plumbing",
        priority: "MEDIUM",
        status: "COMPLETED",
        assignedStaffId: michaelId,
        estimatedCost: 240,
        actualCost: 225,
        completedAt: new Date(now.getTime() - 18 * 86400000),
        isDemo: true,
      },
    ],
  });

  // 6 months of realistic financial transactions so charts & KPIs look lively
  const txRows = [];
  for (let m = 5; m >= 0; m--) {
    const due = new Date(now.getFullYear(), now.getMonth() - m, 1);
    const paid = new Date(now.getFullYear(), now.getMonth() - m, 3);
    const isCurrentMonth = m === 0;

    // Section 8 HAP monthly disbursements ($7,800/mo)
    txRows.push({
      organizationId: orgId,
      propertyId: prop1.id,
      tenantId: tenants[0].id,
      leaseId: leases[0].id,
      type: "SECTION8_HAP" as const,
      category: "Housing Assistance Payment",
      description: `DCHA Monthly HAP Disbursement (${due.toLocaleDateString("en-US", { month: "short", year: "numeric" })})`,
      expectedAmount: 7800,
      paidAmount: 7800,
      dueDate: due,
      paidDate: paid,
      status: "PAID" as const,
      recordedById: user.id,
      isDemo: true,
    });

    // Private market rent ($8,800/mo)
    txRows.push({
      organizationId: orgId,
      propertyId: prop2.id,
      tenantId: tenants[3].id,
      leaseId: leases[3].id,
      type: "RENT_PAYMENT" as const,
      category: "Monthly Rent",
      description: `Market Portfolio Rent Collection (${due.toLocaleDateString("en-US", { month: "short", year: "numeric" })})`,
      expectedAmount: 8800,
      paidAmount: isCurrentMonth ? 7150 : 8800,
      dueDate: due,
      paidDate: paid,
      status: isCurrentMonth ? ("PARTIAL" as const) : ("PAID" as const),
      recordedById: user.id,
      isDemo: true,
    });

    // Tenant share on Section 8 ($1,950/mo)
    txRows.push({
      organizationId: orgId,
      propertyId: prop1.id,
      tenantId: tenants[0].id,
      leaseId: leases[0].id,
      type: "TENANT_CONTRIBUTION" as const,
      category: "Tenant Share Rent",
      description: `Section 8 Tenant Share — Marcus Vance & Cohort`,
      expectedAmount: 1950,
      paidAmount: isCurrentMonth ? 1150 : 1950,
      dueDate: due,
      paidDate: isCurrentMonth ? null : paid,
      status: isCurrentMonth ? ("OVERDUE" as const) : ("PAID" as const),
      recordedById: user.id,
      isDemo: true,
    });

    // Operating & Maintenance expenses
    const maintExpense = 1400 + ((5 - m) % 3) * 420;
    txRows.push({
      organizationId: orgId,
      propertyId: prop1.id,
      type: "MAINTENANCE_EXPENSE" as const,
      category: "Repairs & Maintenance",
      description: `Portfolio Maintenance & HVAC/Plumbing Service`,
      expectedAmount: maintExpense,
      paidAmount: maintExpense,
      dueDate: new Date(now.getFullYear(), now.getMonth() - m, 11),
      paidDate: new Date(now.getFullYear(), now.getMonth() - m, 12),
      status: "PAID" as const,
      recordedById: user.id,
      isDemo: true,
    });

    txRows.push({
      organizationId: orgId,
      propertyId: prop2.id,
      type: "ADMIN_EXPENSE" as const,
      category: "Insurance, Utilities & Tax Escrow",
      description: `Monthly Property Insurance, Water & Admin Escrow`,
      expectedAmount: 2650,
      paidAmount: 2650,
      dueDate: new Date(now.getFullYear(), now.getMonth() - m, 15),
      paidDate: new Date(now.getFullYear(), now.getMonth() - m, 15),
      status: "PAID" as const,
      recordedById: user.id,
      isDemo: true,
    });
  }

  await prisma.financialTransaction.createMany({ data: txRows });

  // Tasks for Staff Workspace & Executive Dashboard
  await prisma.task.createMany({
    data: [
      {
        organizationId: orgId,
        title: "Submit DCHA annual recertification packet for Unit 101",
        description: "Verify updated rent reasonableness form and upload signed HAP addendum.",
        priority: "URGENT",
        status: "IN_PROGRESS",
        assigneeId: sarahId,
        createdById: user.id,
        departmentId: deptByName["Property Management"] || null,
        propertyId: prop1.id,
        dueDate: new Date(now.getTime() + 5 * 86400000),
      },
      {
        organizationId: orgId,
        title: "Follow up on overdue tenant contribution balances",
        description: "Send approved reminder notices for current-month arrears.",
        priority: "HIGH",
        status: "TODO",
        assigneeId: user.id,
        createdById: user.id,
        departmentId: deptByName["Finance"] || null,
        propertyId: prop1.id,
        dueDate: new Date(now.getTime() + 3 * 86400000),
      },
      {
        organizationId: orgId,
        title: "Complete Silver Spring Lower unit move-in readiness check",
        priority: "MEDIUM",
        status: "TODO",
        assigneeId: michaelId,
        createdById: user.id,
        departmentId: deptByName["Maintenance"] || null,
        propertyId: prop3.id,
        dueDate: new Date(now.getTime() + 7 * 86400000),
      },
      {
        organizationId: orgId,
        title: "Published 4 Instagram & LinkedIn Section 8 investing reels (18.4K views)",
        priority: "MEDIUM",
        status: "COMPLETED",
        completedAt: new Date(now.getTime() - 2 * 86400000),
        assigneeId: mayaId,
        createdById: user.id,
        departmentId: deptByName["Marketing"] || null,
        dueDate: new Date(now.getTime() - 2 * 86400000),
      },
      {
        organizationId: orgId,
        title: "Launched vacant unit listing ads for Emerald Oaks Unit 201 & Capitol View Unit C",
        priority: "HIGH",
        status: "COMPLETED",
        completedAt: new Date(now.getTime() - 1 * 86400000),
        assigneeId: mayaId,
        createdById: user.id,
        departmentId: deptByName["Marketing"] || null,
        dueDate: new Date(now.getTime() - 1 * 86400000),
      },
      {
        organizationId: orgId,
        title: "Prepare Dr. Joe weekly investor newsletter campaign (1,450 subscribers)",
        priority: "HIGH",
        status: "IN_PROGRESS",
        assigneeId: mayaId,
        createdById: user.id,
        departmentId: deptByName["Marketing"] || null,
        dueDate: new Date(now.getTime() + 2 * 86400000),
      },
    ],
  });

  // Seed Meetings for Calendar & Meetings page
  const tomorrow10 = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 10, 0, 0);
  const tomorrow11 = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 11, 0, 0);
  const in2Days14 = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 2, 14, 0, 0);
  const in2Days15 = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 2, 15, 0, 0);

  await prisma.meeting.createMany({
    data: [
      {
        organizationId: orgId,
        title: "Weekly Portfolio & Section 8 Operations Sync",
        description: "Review occupancy, DCHA inspections, and urgent HVAC work orders.",
        startTime: tomorrow10,
        endTime: tomorrow11,
        roomCode: "drjoe-ops-sync",
        hostUserId: user.id,
        attendeeUserId: sarahId,
        attendeeNames: "Sarah Jenkins (DEMO), Michael Brooks (DEMO)",
        status: "SCHEDULED",
        isDemo: true,
      },
      {
        organizationId: orgId,
        title: "Wealth Building Social Campaign Review",
        description: "Align with Maya Lin on Instagram, YouTube, and LinkedIn wealth-building posts.",
        startTime: in2Days14,
        endTime: in2Days15,
        roomCode: "drjoe-wealth-campaign",
        hostUserId: user.id,
        attendeeUserId: mayaId,
        attendeeNames: "Maya Lin (DEMO)",
        status: "SCHEDULED",
        isDemo: true,
      },
    ],
  });

  // Seed 12 Email Contacts + 1 Sample Campaign for Bulk Email Demo
  const contactSpecs = [
    { fullName: "Marcus Vance", email: "marcus.vance@example.com", category: "Tenant", groupName: "Tenants" },
    { fullName: "Denise Carter", email: "denise.carter@example.com", category: "Tenant", groupName: "Tenants" },
    { fullName: "Elena Brooks", email: "elena.brooks@example.com", category: "Tenant", groupName: "Tenants" },
    { fullName: "Dr. Samuel Mensah", email: "samuel.mensah@example.com", category: "Investor", groupName: "Investors" },
    { fullName: "Patricia Henderson", email: "patricia.henderson@example.com", category: "Investor", groupName: "Investors" },
    { fullName: "Kenneth Okafor", email: "kenneth.okafor@example.com", category: "Investor", groupName: "Investors" },
    { fullName: "Angela Washington", email: "angela.washington@example.com", category: "Property Owner", groupName: "Property Owners" },
    { fullName: "Raymond Grant", email: "raymond.grant@example.com", category: "Property Owner", groupName: "Property Owners" },
    { fullName: "Monica Alvarez", email: "monica.alvarez@example.com", category: "Prospective Investor", groupName: "Wealth Program Leads" },
    { fullName: "Trevor Hughes", email: "trevor.hughes@example.com", category: "Prospective Investor", groupName: "Wealth Program Leads" },
    { fullName: "Grace Boateng", email: "grace.boateng@example.com", category: "Business Partner", groupName: "Partners" },
    { fullName: "Victor Sterling", email: "victor.sterling@example.com", category: "Contractor", groupName: "Partners" },
  ];

  for (const c of contactSpecs) {
    await prisma.emailContact.upsert({
      where: { organizationId_email: { organizationId: orgId, email: c.email } },
      update: {},
      create: { organizationId: orgId, ...c, status: "SUBSCRIBED", isDemo: true },
    });
  }

  await prisma.emailCampaign.create({
    data: {
      organizationId: orgId,
      subject: "Q4 Wealth Building & Section 8 Portfolio Update — Dr. Joe",
      body: "Hello valued partner, here is our Q4 portfolio update highlighting strong Section 8 occupancy and our upcoming Wealth Building Masterclass.",
      targetGroup: "All Contacts",
      recipientCount: 12,
      deliveredCount: 12,
      status: "SENT",
      sentAt: new Date(now.getTime() - 4 * 86400000),
      createdById: user.id,
      isDemo: true,
    },
  });

  // Seed 5 Upcoming World Wednesday Live Episodes (every Wednesday on YouTube Live & Facebook Live)
  const daysUntilWed = (3 + 7 - now.getDay()) % 7 || 7;
  const nextWed = (weekOffset: number) =>
    new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysUntilWed + weekOffset * 7, 19, 0, 0);

  await prisma.worldWednesdaySession.createMany({
    data: [
      {
        organizationId: orgId,
        episodeDate: nextWed(0),
        streamTime: "7:00 PM EST",
        topic: "Landlord & Tenant Screening Masterclass",
        details:
          "Dr. Joe teaches step-by-step how to screen residential and Section 8 applicants fairly, verify income and housing vouchers, check prior landlord references, and prevent costly evictions before signing a lease.",
        keyTakeaways:
          "Fair Housing compliance, verifying Section 8 vouchers vs. tenant share, credit & eviction history checks, and spotting application red flags.",
        platforms: "YouTube Live & Facebook Live",
        status: "SCHEDULED",
        isDemo: true,
      },
      {
        organizationId: orgId,
        episodeDate: nextWed(1),
        streamTime: "7:00 PM EST",
        topic: "Maximizing Cash Flow with Section 8 (Housing Choice Vouchers)",
        details:
          "A deep dive into HUD Fair Market Rent (FMR), rent reasonableness documentation, guaranteed monthly HAP direct deposits, and passing NSPIRE inspections on the first walkthrough.",
        keyTakeaways:
          "Setting optimal voucher rents, preparing units for NSPIRE inspection, and building strong PHA relationships.",
        platforms: "YouTube Live & Facebook Live",
        status: "SCHEDULED",
        isDemo: true,
      },
      {
        organizationId: orgId,
        episodeDate: nextWed(2),
        streamTime: "7:00 PM EST",
        topic: "Build Wealth + Do Good: Financing Your Next Rental Property",
        details:
          "How to analyze Net Operating Income (NOI), structure conventional and DSCR loans, and scale from your first single-family rental to a high-cash-flow multi-family portfolio.",
        keyTakeaways:
          "Underwriting cash flow, DSCR financing basics, and building generational wealth while providing quality housing.",
        platforms: "YouTube Live & Facebook Live",
        status: "SCHEDULED",
        isDemo: true,
      },
      {
        organizationId: orgId,
        episodeDate: nextWed(3),
        streamTime: "7:00 PM EST",
        topic: "Ironclad Lease Agreements, Addendums & Landlord Compliance",
        details:
          "Walkthrough of essential residential lease clauses, security deposit laws, late-fee notices, and keeping clean compliance logs that protect your business.",
        keyTakeaways:
          "Must-have lease addendums, documenting notices properly, and handling lease renewals smoothly.",
        platforms: "YouTube Live & Facebook Live",
        status: "SCHEDULED",
        isDemo: true,
      },
      {
        organizationId: orgId,
        episodeDate: nextWed(4),
        streamTime: "7:00 PM EST",
        topic: "Maintenance & Contractor Systems That Save Thousands",
        details:
          "How to build preventative maintenance schedules, manage technicians and outside contractors efficiently, and keep turnover costs low while boosting tenant retention.",
        keyTakeaways:
          "Preventative HVAC/plumbing checklists, contractor vetting, and tracking repair ROI per unit.",
        platforms: "YouTube Live & Facebook Live",
        status: "SCHEDULED",
        isDemo: true,
      },
    ],
  });

  // Seed realistic company & tenant message threads
  await prisma.messageThread.create({
    data: {
      organizationId: orgId,
      title: "#executive-announcements",
      threadType: "ANNOUNCEMENT",
      participantNames: "All Dr. Joe Staff",
      unreadCount: 0,
      isDemo: true,
      messages: {
        create: [
          {
            organizationId: orgId,
            senderName: user.fullName,
            senderRole: "Owner",
            senderUserId: user.id,
            body: "Team, great work this month! Please keep all Section 8 inspection prep updated before Friday, and Maya let's promote this week's Wealth Wednesday on Landlord & Tenant Screening across YouTube and Facebook.",
            isFromOwner: true,
            createdAt: new Date(now.getTime() - 5 * 3600000),
          },
          {
            organizationId: orgId,
            senderName: "Sarah Jenkins (DEMO)",
            senderRole: "Senior Property Manager",
            body: "Copy that Dr. Joe! Inspection checklists for Emerald Oaks Unit 102 are already assigned and on track.",
            isFromOwner: false,
            createdAt: new Date(now.getTime() - 4 * 3600000),
          },
        ],
      },
    },
  });

  await prisma.messageThread.create({
    data: {
      organizationId: orgId,
      title: "Maya Lin — Social Media & Marketing",
      threadType: "DIRECT",
      participantNames: "Dr. Joe Asamoah, Maya Lin",
      unreadCount: 1,
      isDemo: true,
      messages: {
        create: [
          {
            organizationId: orgId,
            senderName: "Maya Lin (DEMO)",
            senderRole: "Social Media & Marketing Manager",
            body: "Hi Dr. Joe! The YouTube Live & Facebook Live thumbnails for this week's Wealth Wednesday (Landlord & Tenant Screening Masterclass) are ready for your review. Should I schedule the email blast to our 1,450 investor contacts for Wednesday at 9 AM?",
            isFromOwner: false,
            createdAt: new Date(now.getTime() - 2 * 3600000),
          },
        ],
      },
    },
  });

  await prisma.messageThread.create({
    data: {
      organizationId: orgId,
      title: "#maintenance-dispatch",
      threadType: "CHANNEL",
      participantNames: "Dr. Joe, Sarah Jenkins, Michael Brooks",
      linkedProperty: "Emerald Oaks Apartments — Main Street (DEMO)",
      unreadCount: 1,
      isDemo: true,
      messages: {
        create: [
          {
            organizationId: orgId,
            senderName: "Michael Brooks (DEMO)",
            senderRole: "Lead Maintenance Technician",
            body: "Heads up team — the replacement HVAC compressor for Emerald Oaks Unit 101 arrived at the supply house. I am picking it up at 8:30 AM tomorrow and heading straight over to Marcus Vance's unit.",
            isFromOwner: false,
            createdAt: new Date(now.getTime() - 95 * 60000),
          },
        ],
      },
    },
  });

  await prisma.messageThread.create({
    data: {
      organizationId: orgId,
      title: "Sarah Jenkins — Property Manager",
      threadType: "DIRECT",
      participantNames: "Dr. Joe Asamoah, Sarah Jenkins",
      linkedProperty: "Capitol View Townhomes (DEMO)",
      unreadCount: 0,
      isDemo: true,
      messages: {
        create: [
          {
            organizationId: orgId,
            senderName: "Sarah Jenkins (DEMO)",
            senderRole: "Senior Property Manager",
            body: "Dr. Joe, we have 3 qualified Section 8 and market-rate applicants touring Capitol View Unit C ($2,300/mo) this Thursday afternoon. Also keeping an eye on the Unit B kitchen sink repair.",
            isFromOwner: false,
            createdAt: new Date(now.getTime() - 3 * 3600000),
          },
          {
            organizationId: orgId,
            senderName: user.fullName,
            senderRole: "Owner",
            senderUserId: user.id,
            body: "Awesome Sarah, let's prioritize the Unit B sink leak first thing and send me the top 2 applicant screening reports after Thursday's tour.",
            isFromOwner: true,
            createdAt: new Date(now.getTime() - 2.5 * 3600000),
          },
        ],
      },
    },
  });

  await prisma.messageThread.create({
    data: {
      organizationId: orgId,
      title: "Marcus Vance — Tenant (Unit 101)",
      threadType: "TENANT",
      participantNames: "Dr. Joe Asamoah, Marcus Vance",
      linkedProperty: "Emerald Oaks Apartments — Main Street (DEMO)",
      unreadCount: 1,
      isDemo: true,
      messages: {
        create: [
          {
            organizationId: orgId,
            senderName: "Marcus Vance (DEMO)",
            senderRole: "Tenant • Unit 101",
            body: "Hello Dr. Joe, thank you for approving the AC compressor repair so quickly. Could you let me know what time Michael will arrive tomorrow? Also I'd love to renew my lease early for next year.",
            isFromOwner: false,
            createdAt: new Date(now.getTime() - 45 * 60000),
          },
        ],
      },
    },
  });

  await recordAuditLog({
    organizationId: orgId,
    actorUserId: user.id,
    action: "DEMO_DATA_LOADED",
    entityType: "Organization",
    entityId: orgId,
    summary: "Loaded lively 6-month DEMO portfolio (4 properties, 12 units, 8 tenants, 4 Section 8 vouchers, 3 staff, 5 work orders).",
  });

  invalidateCachePrefix(`dashboard:${orgId}`);
  return NextResponse.json({ ok: true, message: "Lively demo portfolio loaded." }, { status: 201 });
}

export async function DELETE() {
  const auth = await requireApiAuth("settings:write");
  if ("error" in auth) return auth.error;
  const { user } = auth;
  const orgId = user.organizationId;

  await prisma.financialTransaction.deleteMany({ where: { organizationId: orgId, isDemo: true } });
  await prisma.maintenanceRequest.deleteMany({ where: { organizationId: orgId, isDemo: true } });
  await prisma.meeting.deleteMany({ where: { organizationId: orgId, isDemo: true } });
  await prisma.worldWednesdaySession.deleteMany({ where: { organizationId: orgId, isDemo: true } });
  await prisma.messageThread.deleteMany({ where: { organizationId: orgId, isDemo: true } });
  await prisma.emailCampaign.deleteMany({ where: { organizationId: orgId, isDemo: true } });
  await prisma.emailContact.deleteMany({ where: { organizationId: orgId, isDemo: true } });
  await prisma.tenant.deleteMany({ where: { organizationId: orgId, isDemo: true } });
  await prisma.property.deleteMany({ where: { organizationId: orgId, isDemo: true } });
  await prisma.housingAuthority.deleteMany({
    where: { organizationId: orgId, name: { contains: "(DEMO)" } },
  });
  await prisma.task.deleteMany({
    where: {
      organizationId: orgId,
      title: {
        in: [
          "Submit DCHA annual recertification packet for Unit 101",
          "Follow up on overdue tenant contribution balances",
          "Complete Silver Spring Lower unit move-in readiness check",
          "Published 4 Instagram & LinkedIn Section 8 investing reels (18.4K views)",
          "Launched vacant unit listing ads for Emerald Oaks Unit 201 & Capitol View Unit C",
          "Prepare Dr. Joe weekly investor newsletter campaign (1,450 subscribers)",
        ],
      },
    },
  });
  await prisma.user.deleteMany({
    where: { organizationId: orgId, email: { endsWith: ".demo@propwise.ai" } },
  });

  await recordAuditLog({
    organizationId: orgId,
    actorUserId: user.id,
    action: "DEMO_DATA_CLEARED",
    entityType: "Organization",
    entityId: orgId,
    summary: "Cleared all DEMO records, staff, and sample transactions from workspace.",
  });

  invalidateCachePrefix(`dashboard:${orgId}`);
  return NextResponse.json({ ok: true, message: "All demo records removed." });
}
