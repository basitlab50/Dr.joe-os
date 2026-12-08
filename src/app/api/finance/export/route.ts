import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const auth = await requireApiAuth("finance:export");
  if ("error" in auth) return auth.error;
  const { user } = auth;

  const { searchParams } = new URL(request.url);
  const format = (searchParams.get("format") || "csv").toLowerCase();

  const transactions = await prisma.financialTransaction.findMany({
    where: { organizationId: user.organizationId },
    include: {
      property: { select: { name: true } },
      unit: { select: { unitNumber: true } },
      tenant: { select: { fullName: true } },
    },
    orderBy: { dueDate: "desc" },
  });

  const rows = transactions.map((t) => ({
    Date: t.dueDate.toISOString().slice(0, 10),
    PaidDate: t.paidDate ? t.paidDate.toISOString().slice(0, 10) : "",
    Type: t.type,
    Category: t.category,
    Description: t.description,
    Property: t.property?.name ?? "",
    Unit: t.unit?.unitNumber ?? "",
    Tenant: t.tenant?.fullName ?? "",
    ExpectedUSD: Number(t.expectedAmount),
    PaidUSD: Number(t.paidAmount),
    Status: t.status,
    Reference: t.referenceNumber ?? "",
  }));

  if (format === "json") {
    const expenseTypes = new Set([
      "MAINTENANCE_EXPENSE",
      "CONTRACTOR_PAYMENT",
      "ADMIN_EXPENSE",
      "OTHER_EXPENSE",
    ]);
    let totalExpected = 0;
    let totalCollected = 0;
    let totalExpenses = 0;

    for (const r of rows) {
      if (expenseTypes.has(String(r.Type))) {
        totalExpenses += r.PaidUSD || r.ExpectedUSD;
      } else {
        totalExpected += r.ExpectedUSD;
        totalCollected += r.PaidUSD;
      }
    }

    return NextResponse.json({
      generatedAt: new Date().toISOString(),
      summary: {
        transactionCount: rows.length,
        totalExpected,
        totalCollected,
        totalExpenses,
        netOperatingIncome: totalCollected - totalExpenses,
        collectionRate: totalExpected > 0 ? Math.round((totalCollected / totalExpected) * 100) : 100,
      },
      rows,
    });
  }

  if (format === "xlsx") {
    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Financial Ledger");
    const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="propwise-financial-report.xlsx"`,
      },
    });
  }

  const headers = [
    "Date",
    "PaidDate",
    "Type",
    "Category",
    "Description",
    "Property",
    "Unit",
    "Tenant",
    "ExpectedUSD",
    "PaidUSD",
    "Status",
    "Reference",
  ];
  const csvLines = [
    headers.join(","),
    ...rows.map((r) =>
      headers
        .map((h) => {
          const val = String(r[h as keyof typeof r] ?? "");
          return `"${val.replace(/"/g, '""')}"`;
        })
        .join(",")
    ),
  ];

  return new NextResponse(csvLines.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="propwise-financial-report.csv"`,
    },
  });
}
