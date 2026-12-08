import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { getCached, setCached } from "@/lib/cache";

const INCOME_TYPES = ["RENT_PAYMENT", "SECTION8_HAP", "TENANT_CONTRIBUTION", "OTHER_INCOME"];
const EXPENSE_TYPES = ["MAINTENANCE_EXPENSE", "CONTRACTOR_PAYMENT", "ADMIN_EXPENSE", "OTHER_EXPENSE"];

export async function GET(request: NextRequest) {
  const auth = await requireApiAuth("dashboard:read");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  try {
    const { searchParams } = new URL(request.url);
    const propertyIdFilter = searchParams.get("propertyId") || undefined;
    const forceRefresh = searchParams.get("refresh") === "1";

    const cacheKey = `dashboard:${user.organizationId}:${user.id}:${propertyIdFilter || "all"}`;
    if (!forceRefresh) {
      const cached = getCached<Record<string, unknown>>(cacheKey);
      if (cached) {
        return NextResponse.json(cached, {
          headers: { "X-Propwise-Cache": "HIT" },
        });
      }
    }

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfYear = new Date(now.getFullYear(), 0, 1);
    const twelveMonthsAgo = new Date(now.getFullYear() - 1, now.getMonth(), 1);
    const in60Days = new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000);

    const propertyScope =
      user.roleSlug !== "owner" &&
      user.roleSlug !== "administrator" &&
      user.roleSlug !== "finance_manager" &&
      user.assignedPropertyIds.length > 0
        ? { in: user.assignedPropertyIds }
        : undefined;

    const propWhere = {
      organizationId: user.organizationId,
      status: { not: "ARCHIVED" as const },
      ...(propertyIdFilter ? { id: propertyIdFilter } : propertyScope ? { id: propertyScope } : {}),
    };

    // Consolidated lean queries (reduced from 12 to 8)
    const [
      propertiesWithUnits,
      tenantsCount,
      transactions,
      expiringLeases,
      upcomingInspections,
      maintenanceRequests,
      recentDocuments,
      recentAudit,
    ] = await Promise.all([
      prisma.property.findMany({
        where: propWhere,
        select: {
          id: true,
          name: true,
          city: true,
          state: true,
          status: true,
          isDemo: true,
          units: { select: { id: true, status: true, marketRent: true } },
        },
        orderBy: { name: "asc" },
      }),
      prisma.tenant.count({
        where: { organizationId: user.organizationId, status: "ACTIVE" },
      }),
      prisma.financialTransaction.findMany({
        where: {
          organizationId: user.organizationId,
          status: { not: "VOID" },
          dueDate: { gte: twelveMonthsAgo },
          ...(propertyIdFilter ? { propertyId: propertyIdFilter } : propertyScope ? { propertyId: propertyScope } : {}),
        },
        select: {
          type: true,
          expectedAmount: true,
          paidAmount: true,
          dueDate: true,
          paidDate: true,
          status: true,
        },
      }),
      prisma.lease.findMany({
        where: {
          organizationId: user.organizationId,
          status: { in: ["ACTIVE", "EXPIRING"] },
          endDate: { gte: now, lte: in60Days },
          ...(propertyIdFilter ? { propertyId: propertyIdFilter } : {}),
        },
        include: {
          tenant: { select: { fullName: true } },
          property: { select: { name: true } },
          unit: { select: { unitNumber: true } },
        },
        orderBy: { endDate: "asc" },
        take: 6,
      }),
      prisma.section8Inspection.findMany({
        where: {
          organizationId: user.organizationId,
          result: { in: ["SCHEDULED", "REINSPECTION_REQUIRED"] },
          ...(propertyIdFilter ? { propertyId: propertyIdFilter } : {}),
        },
        include: {
          property: { select: { name: true } },
          unit: { select: { unitNumber: true } },
        },
        orderBy: { scheduledDate: "asc" },
        take: 6,
      }),
      prisma.maintenanceRequest.findMany({
        where: {
          organizationId: user.organizationId,
          status: { notIn: ["COMPLETED", "CANCELLED"] },
          ...(propertyIdFilter ? { propertyId: propertyIdFilter } : {}),
        },
        include: {
          property: { select: { name: true } },
          unit: { select: { unitNumber: true } },
          tenant: { select: { fullName: true, phone: true } },
          assignedStaff: { select: { fullName: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 20,
      }),
      prisma.documentRecord.findMany({
        where: { organizationId: user.organizationId },
        include: { uploadedBy: { select: { fullName: true } } },
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
      prisma.auditLog.findMany({
        where: { organizationId: user.organizationId },
        include: { actorUser: { select: { fullName: true, email: true, jobTitle: true } } },
        orderBy: { createdAt: "desc" },
        take: 8,
      }),
    ]);

    const units = propertiesWithUnits.flatMap((p) => p.units);
    const hasDemoData = propertiesWithUnits.some((p) => p.isDemo);
    const propertiesList = propertiesWithUnits.map(({ id, name, city, state, isDemo }) => ({
      id,
      name,
      city,
      state,
      isDemo,
    }));

    const occupiedUnits = units.filter((u) => u.status === "OCCUPIED").length;
    const vacantUnits = units.filter((u) => u.status === "VACANT").length;
    const maintenanceUnits = units.filter((u) => u.status === "MAINTENANCE").length;

    let monthlyRentalIncome = 0;
    let annualRentalIncome = 0;
    let outstandingRent = 0;
    let section8Payments = 0;
    let tenantContributions = 0;
    let totalOperatingExpenses = 0;
    let maintenanceExpenses = 0;

    for (const tx of transactions) {
      const paid = Number(tx.paidAmount);
      const expected = Number(tx.expectedAmount);
      const txDate = tx.paidDate ?? tx.dueDate;

      if (INCOME_TYPES.includes(tx.type)) {
        if (txDate >= startOfMonth) monthlyRentalIncome += paid;
        if (txDate >= startOfYear) annualRentalIncome += paid;
        if (tx.status === "PENDING" || tx.status === "PARTIAL" || tx.status === "OVERDUE") {
          outstandingRent += Math.max(0, expected - paid);
        }
        if (tx.type === "SECTION8_HAP") section8Payments += paid;
        if (tx.type === "TENANT_CONTRIBUTION" || tx.type === "RENT_PAYMENT") {
          tenantContributions += paid;
        }
      }

      if (EXPENSE_TYPES.includes(tx.type)) {
        if (txDate >= startOfYear) {
          totalOperatingExpenses += paid || expected;
          if (tx.type === "MAINTENANCE_EXPENSE" || tx.type === "CONTRACTOR_PAYMENT") {
            maintenanceExpenses += paid || expected;
          }
        }
      }
    }

    const netOperatingIncome = annualRentalIncome - totalOperatingExpenses;
    const urgentMaintenance = maintenanceRequests.filter(
      (m) => m.priority === "URGENT" || m.priority === "EMERGENCY"
    );

    const monthlySeries: Array<{ month: string; income: number; expenses: number; noi: number }> = [];
    for (let i = 5; i >= 0; i--) {
      const mStart = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const mEnd = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
      const label = mStart.toLocaleDateString("en-US", { month: "short", year: "2-digit" });

      let income = 0;
      let expenses = 0;
      for (const tx of transactions) {
        const d = tx.paidDate ?? tx.dueDate;
        if (d >= mStart && d < mEnd) {
          const val = Number(tx.paidAmount) || Number(tx.expectedAmount);
          if (INCOME_TYPES.includes(tx.type)) income += Number(tx.paidAmount);
          if (EXPENSE_TYPES.includes(tx.type)) expenses += val;
        }
      }
      monthlySeries.push({ month: label, income, expenses, noi: income - expenses });
    }

    const payload = {
      hasDemoData,
      propertiesList,
      kpis: {
        totalProperties: propertiesWithUnits.length,
        totalUnits: units.length,
        occupiedUnits,
        vacantUnits,
        maintenanceUnits,
        occupancyRate: units.length > 0 ? Math.round((occupiedUnits / units.length) * 100) : 0,
        totalTenants: tenantsCount,
        monthlyRentalIncome,
        annualRentalIncome,
        outstandingRent,
        section8Payments,
        tenantContributions,
        totalOperatingExpenses,
        maintenanceExpenses,
        netOperatingIncome,
        openMaintenanceCount: maintenanceRequests.length,
        urgentMaintenanceCount: urgentMaintenance.length,
        upcomingRenewalsCount: expiringLeases.length,
        upcomingInspectionsCount: upcomingInspections.length,
      },
      charts: {
        monthlySeries,
        occupancyBreakdown: [
          { name: "Occupied", value: occupiedUnits, color: "#064E3B" },
          { name: "Vacant", value: vacantUnits, color: "#D97706" },
          { name: "Maintenance", value: maintenanceUnits, color: "#6B7280" },
        ],
      },
      lists: {
        expiringLeases,
        upcomingInspections,
        openMaintenance: maintenanceRequests.slice(0, 6),
        recentDocuments,
        recentAudit,
      },
    };

    setCached(cacheKey, payload, 15000);
    return NextResponse.json(payload, {
      headers: { "X-Propwise-Cache": "MISS" },
    });
  } catch (err) {
    console.error("[DASHBOARD API ERROR]", err);
    return NextResponse.json({ error: "Failed to load dashboard metrics." }, { status: 500 });
  }
}
