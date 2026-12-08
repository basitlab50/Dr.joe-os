import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";

const INCOME_TYPES = new Set(["RENT_PAYMENT", "SECTION8_HAP", "TENANT_CONTRIBUTION", "OTHER_INCOME"]);
const EXPENSE_TYPES = new Set(["MAINTENANCE_EXPENSE", "CONTRACTOR_PAYMENT", "ADMIN_EXPENSE", "OTHER_EXPENSE"]);

function money(val: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(val);
}

function fmtDate(d: Date | string | null | undefined): string {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function esc(s: string | null | undefined): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth("properties:read");
  if ("error" in auth) return auth.error;
  const { user } = auth;
  const { id } = await context.params;

  const property = await prisma.property.findFirst({
    where: { id, organizationId: user.organizationId },
    include: {
      organization: { select: { name: true, email: true, phone: true, address: true } },
      units: true,
      transactions: {
        where: { status: { not: "VOID" } },
        include: { tenant: { select: { fullName: true } } },
        orderBy: { dueDate: "desc" },
      },
    },
  });

  if (!property) {
    return NextResponse.json({ error: "Property not found." }, { status: 404 });
  }

  let totalIncome = 0;
  let section8Income = 0;
  let totalExpenses = 0;
  const expensesByCategory: Record<string, number> = {};

  for (const tx of property.transactions) {
    const amt = Number(tx.paidAmount) || Number(tx.expectedAmount);
    if (INCOME_TYPES.has(tx.type)) {
      totalIncome += Number(tx.paidAmount);
      if (tx.type === "SECTION8_HAP") section8Income += Number(tx.paidAmount);
    } else if (EXPENSE_TYPES.has(tx.type)) {
      totalExpenses += amt;
      const cat = tx.category || "Other Property Cost";
      expensesByCategory[cat] = (expensesByCategory[cat] || 0) + amt;
    }
  }

  const noi = totalIncome - totalExpenses;
  const categoryRows = Object.entries(expensesByCategory).sort((a, b) => b[1] - a[1]);

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Property P&L Statement — ${esc(property.name)}</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #111827; background: #F5F5F4; margin: 0; padding: 28px; }
    .toolbar { max-width: 880px; margin: 0 auto 14px; display: flex; justify-content: space-between; align-items: center; }
    .btn { background: #064E3B; color: #fff; border: none; border-radius: 8px; padding: 10px 18px; font-size: 13px; font-weight: 600; cursor: pointer; }
    .sheet { max-width: 880px; margin: 0 auto; background: #fff; border-radius: 14px; padding: 36px; box-shadow: 0 8px 30px rgba(0,0,0,0.06); }
    .header { display: flex; justify-content: space-between; border-bottom: 2px solid #064E3B; padding-bottom: 16px; margin-bottom: 22px; }
    .brand { font-size: 20px; font-weight: 700; color: #064E3B; }
    .sub { font-size: 12px; color: #6B7280; margin-top: 4px; }
    .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 24px; }
    .card { border: 1px solid #E5E7EB; border-radius: 10px; padding: 14px; background: #FBF8F3; }
    .card.noi { background: #064E3B; color: #fff; border-color: #064E3B; }
    .card-label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; opacity: 0.78; }
    .card-val { font-size: 18px; font-weight: 700; margin-top: 6px; }
    h2 { font-size: 13px; text-transform: uppercase; letter-spacing: 0.05em; color: #064E3B; margin: 22px 0 10px; border-bottom: 1px solid #E5E7EB; padding-bottom: 6px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th { text-align: left; background: #F9FAFB; padding: 9px 10px; border-bottom: 1px solid #E5E7EB; color: #4B5563; }
    td { padding: 9px 10px; border-bottom: 1px solid #F3F4F6; }
    .right { text-align: right; }
    @media print { body { background: #fff; padding: 0; } .toolbar { display: none !important; } .sheet { box-shadow: none; padding: 12px; } }
  </style>
</head>
<body>
  <div class="toolbar">
    <span style="font-size:13px;color:#4B5563;">Investor & CPA Property Profit &amp; Loss Statement</span>
    <button class="btn" onclick="window.print()">Print / Save as PDF</button>
  </div>
  <div class="sheet">
    <div class="header">
      <div>
        <div class="brand">${esc(property.organization.name || "Dr. Joe Real Estate")}</div>
        <div class="sub">${esc(property.name)} • ${esc(property.addressLine1)}, ${esc(property.city)}, ${esc(property.state)} ${esc(property.zipCode)}</div>
      </div>
      <div style="text-align:right;">
        <div style="font-size:17px;font-weight:700;">Property Profit &amp; Loss (P&amp;L)</div>
        <div class="sub">${property.units.length} Units • Generated ${fmtDate(new Date())}</div>
      </div>
    </div>

    <div class="grid">
      <div class="card"><div class="card-label">Total Income Collected</div><div class="card-val" style="color:#064E3B;">${money(totalIncome)}</div></div>
      <div class="card"><div class="card-label">Section 8 HAP Included</div><div class="card-val">${money(section8Income)}</div></div>
      <div class="card"><div class="card-label">Total Property Costs</div><div class="card-val" style="color:#B45309;">${money(totalExpenses)}</div></div>
      <div class="card noi"><div class="card-label">Net Operating Income</div><div class="card-val">${money(noi)}</div></div>
    </div>

    <h2>Operating Costs Breakdown (Maintenance, Insurance &amp; Other)</h2>
    <table>
      <thead><tr><th>Cost Category</th><th class="right">Total Amount</th><th class="right">% of Total Costs</th></tr></thead>
      <tbody>
        ${categoryRows.length === 0 ? `<tr><td colspan="3" style="text-align:center;color:#6B7280;">No property expenses recorded yet.</td></tr>` : categoryRows.map(([cat, amt]) => `
          <tr>
            <td><strong>${esc(cat)}</strong></td>
            <td class="right">${money(amt)}</td>
            <td class="right">${totalExpenses > 0 ? Math.round((amt / totalExpenses) * 100) : 0}%</td>
          </tr>`).join("")}
      </tbody>
    </table>

    <h2>Itemized Financial Ledger (${property.transactions.length} Entries)</h2>
    <table>
      <thead><tr><th>Date</th><th>Category</th><th>Description</th><th>Tenant</th><th class="right">Amount</th><th>Status</th></tr></thead>
      <tbody>
        ${property.transactions.map((t) => `
          <tr>
            <td>${fmtDate(t.dueDate)}</td>
            <td>${esc(t.category)}</td>
            <td>${esc(t.description)}</td>
            <td>${esc(t.tenant?.fullName || "—")}</td>
            <td class="right" style="font-weight:600;color:${EXPENSE_TYPES.has(t.type) ? "#B45309" : "#064E3B"};">${EXPENSE_TYPES.has(t.type) ? "-" : "+"}${money(Number(t.paidAmount) || Number(t.expectedAmount))}</td>
            <td>${esc(t.status)}</td>
          </tr>`).join("")}
      </tbody>
    </table>
  </div>
</body>
</html>`;

  return new NextResponse(html, {
    status: 200,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}
