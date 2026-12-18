import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { sendTermiiEmail } from "@/lib/termii";
import { normalizePhoneNumber, sendSms } from "@/lib/sms";

function money(val: number): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(val);
}

function fmtDate(d: Date | string | null | undefined): string {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function escHtml(s: string | null | undefined): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function loadTenantReportData(orgId: string, tenantId: string, yearParam: string) {
  const tenant = await prisma.tenant.findFirst({
    where: { id: tenantId, organizationId: orgId },
    include: {
      organization: { select: { name: true, email: true, phone: true, address: true } },
      leases: {
        include: {
          property: { select: { id: true, name: true, addressLine1: true, city: true, state: true } },
          unit: { select: { unitNumber: true } },
        },
        orderBy: { startDate: "desc" },
      },
      transactions: {
        orderBy: { dueDate: "desc" },
      },
      maintenanceRequests: {
        include: { property: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
      },
      section8Records: {
        include: { housingAuthority: { select: { name: true } } },
      },
    },
  });

  if (!tenant) return null;

  const docs = await prisma.documentRecord.findMany({
    where: {
      organizationId: orgId,
      OR: [
        { entityType: "Tenant", entityId: tenant.id },
        { category: "TENANT", name: { contains: tenant.fullName.split(" ")[0], mode: "insensitive" } },
      ],
    },
    orderBy: { createdAt: "desc" },
    take: 25,
  });

  const filterByYear = (dateVal: Date | string) => {
    if (!yearParam || yearParam.toLowerCase() === "all") return true;
    return new Date(dateVal).getFullYear() === Number(yearParam);
  };

  const transactions = tenant.transactions.filter((t) => filterByYear(t.dueDate));
  const maintenance = tenant.maintenanceRequests.filter((m) => filterByYear(m.createdAt));

  const totalExpected = transactions.reduce((s, t) => s + Number(t.expectedAmount), 0);
  const totalPaid = transactions.reduce((s, t) => s + Number(t.paidAmount), 0);
  const balanceOwed = Math.max(0, totalExpected - totalPaid);

  return {
    tenant,
    docs,
    transactions,
    maintenance,
    summary: {
      yearLabel: !yearParam || yearParam.toLowerCase() === "all" ? "All Time" : yearParam,
      totalExpected,
      totalPaid,
      balanceOwed,
      maintenanceCount: maintenance.length,
      documentsCount: docs.length,
    },
  };
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth("tenants:read");
  if ("error" in auth) return auth.error;
  const { user } = auth;
  const { id } = await context.params;

  const { searchParams } = new URL(request.url);
  const type = (searchParams.get("type") || "yearly").toLowerCase(); // yearly | rent | maintenance | documents
  const year = searchParams.get("year") || "all";
  const format = (searchParams.get("format") || "html").toLowerCase(); // html | csv | json

  const data = await loadTenantReportData(user.organizationId, id, year);
  if (!data) {
    return NextResponse.json({ error: "Tenant not found." }, { status: 404 });
  }

  const { tenant, docs, transactions, maintenance, summary } = data;
  const activeLease = tenant.leases[0];

  if (format === "json") {
    return NextResponse.json({ tenant, docs, transactions, maintenance, summary });
  }

  if (format === "csv") {
    let headers: string[] = [];
    let rows: string[][] = [];
    let filename = `${tenant.fullName.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-${type}-${summary.yearLabel}.csv`;

    if (type === "maintenance") {
      headers = ["Date Logged", "Property", "Issue Title", "Category", "Priority", "Status", "Est. Cost USD"];
      rows = maintenance.map((m) => [
        m.createdAt.toISOString().slice(0, 10),
        m.property.name,
        m.title,
        m.category,
        m.priority,
        m.status,
        m.estimatedCost ? String(Number(m.estimatedCost)) : "0",
      ]);
    } else if (type === "documents") {
      headers = ["Document Name", "Category", "Uploaded Date", "Size KB", "Notes"];
      rows = docs.map((d) => [
        d.name,
        d.category,
        d.createdAt.toISOString().slice(0, 10),
        String(Math.max(1, Math.round(d.sizeBytes / 1024))),
        d.notes || "",
      ]);
    } else {
      headers = ["Due Date", "Paid Date", "Type", "Description", "Expected USD", "Paid USD", "Status", "Reference"];
      rows = transactions.map((t) => [
        t.dueDate.toISOString().slice(0, 10),
        t.paidDate ? t.paidDate.toISOString().slice(0, 10) : "",
        t.type,
        t.description,
        String(Number(t.expectedAmount)),
        String(Number(t.paidAmount)),
        t.status,
        t.referenceNumber || "",
      ]);
    }

    const csv = [
      headers.join(","),
      ...rows.map((r) => r.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")),
    ].join("\n");

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  }

  // Branded Print-Ready / Save-as-PDF HTML Statement
  const reportTitle =
    type === "rent"
      ? "Tenant Rent & Payment Activity Statement"
      : type === "maintenance"
      ? "Tenant Maintenance & Service History Report"
      : type === "documents"
      ? "Tenant Documents & Lease File Summary"
      : "Annual Tenant Activity & Account Statement";

  const showRent = type === "yearly" || type === "rent";
  const showMaint = type === "yearly" || type === "maintenance";
  const showDocs = type === "yearly" || type === "documents";

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escHtml(reportTitle)} — ${escHtml(tenant.fullName)}</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #111827; background: #F5F5F4; margin: 0; padding: 28px; }
    .toolbar { max-width: 900px; margin: 0 auto 16px; display: flex; justify-content: space-between; align-items: center; gap: 12px; }
    .btn { background: #064E3B; color: #fff; border: none; border-radius: 8px; padding: 10px 18px; font-size: 13px; font-weight: 600; cursor: pointer; text-decoration: none; }
    .btn:hover { background: #056B4B; }
    .sheet { max-width: 900px; margin: 0 auto; background: #fff; border-radius: 14px; padding: 36px; box-shadow: 0 8px 30px rgba(0,0,0,0.06); }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #064E3B; padding-bottom: 18px; margin-bottom: 24px; }
    .brand { font-size: 20px; font-weight: 700; color: #064E3B; }
    .sub { font-size: 12px; color: #6B7280; margin-top: 4px; }
    .title { font-size: 18px; font-weight: 700; text-align: right; }
    .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin: 18px 0 26px; }
    .card { border: 1px solid #E5E7EB; border-radius: 10px; padding: 14px; background: #FBF8F3; }
    .card-label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; color: #6B7280; }
    .card-val { font-size: 18px; font-weight: 700; margin-top: 6px; color: #064E3B; }
    .info-box { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; border: 1px solid #E5E7EB; border-radius: 10px; padding: 16px; margin-bottom: 22px; font-size: 13px; }
    h2 { font-size: 14px; text-transform: uppercase; letter-spacing: 0.05em; color: #064E3B; margin: 24px 0 10px; border-bottom: 1px solid #E5E7EB; padding-bottom: 6px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th { text-align: left; background: #F9FAFB; padding: 9px 10px; border-bottom: 1px solid #E5E7EB; color: #4B5563; }
    td { padding: 9px 10px; border-bottom: 1px solid #F3F4F6; }
    .right { text-align: right; }
    .badge { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 10px; font-weight: 600; background: #ECFDF5; color: #065F46; }
    .footer { margin-top: 32px; padding-top: 14px; border-top: 1px solid #E5E7EB; font-size: 11px; color: #6B7280; display: flex; justify-content: space-between; }
    @media print {
      body { background: #fff; padding: 0; }
      .toolbar { display: none !important; }
      .sheet { box-shadow: none; padding: 12px; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <span style="font-size:13px;color:#4B5563;">Use <strong>Print / Save as PDF</strong> to save and share this official statement.</span>
    <button class="btn" onclick="window.print()">Print / Save as PDF</button>
  </div>
  <div class="sheet">
    <div class="header">
      <div>
        <div class="brand">${escHtml(tenant.organization.name || "Dr. Joe Real Estate")}</div>
        <div class="sub">${escHtml(tenant.organization.address || "Washington, DC Metro Area")} • ${escHtml(tenant.organization.email || "")} ${tenant.organization.phone ? `• ${escHtml(tenant.organization.phone)}` : ""}</div>
      </div>
      <div>
        <div class="title">${escHtml(reportTitle)}</div>
        <div class="sub" style="text-align:right;">Period: ${escHtml(summary.yearLabel)} • Generated ${fmtDate(new Date())}</div>
      </div>
    </div>

    <div class="info-box">
      <div>
        <div style="font-size:11px;color:#6B7280;text-transform:uppercase;">Tenant Information</div>
        <div style="font-weight:700;font-size:15px;margin-top:4px;">${escHtml(tenant.fullName)}</div>
        <div>Email: ${escHtml(tenant.email || "—")}</div>
        <div>Phone: ${escHtml(tenant.phone || "—")}</div>
      </div>
      <div>
        <div style="font-size:11px;color:#6B7280;text-transform:uppercase;">Lease & Residence</div>
        <div style="font-weight:700;font-size:15px;margin-top:4px;">${activeLease ? `${escHtml(activeLease.property.name)} — Unit ${escHtml(activeLease.unit.unitNumber)}` : "No Active Lease"}</div>
        <div>Monthly Rent: ${activeLease ? money(Number(activeLease.monthlyRent)) : "—"} ${activeLease?.isSection8 ? "(Section 8 Voucher)" : ""}</div>
        <div>Lease Term: ${activeLease ? `${fmtDate(activeLease.startDate)} – ${fmtDate(activeLease.endDate)}` : "—"}</div>
      </div>
    </div>

    <div class="grid">
      <div class="card"><div class="card-label">Total Billed (${escHtml(summary.yearLabel)})</div><div class="card-val">${money(summary.totalExpected)}</div></div>
      <div class="card"><div class="card-label">Total Paid</div><div class="card-val">${money(summary.totalPaid)}</div></div>
      <div class="card"><div class="card-label">Balance Due</div><div class="card-val" style="color:${summary.balanceOwed > 0 ? "#B91C1C" : "#064E3B"}">${money(summary.balanceOwed)}</div></div>
      <div class="card"><div class="card-label">Maintenance Tickets</div><div class="card-val">${summary.maintenanceCount}</div></div>
    </div>

    ${showRent ? `
      <h2>Rent & Payment Ledger (${transactions.length} Entries)</h2>
      <table>
        <thead><tr><th>Due Date</th><th>Paid Date</th><th>Description</th><th class="right">Expected</th><th class="right">Paid</th><th>Status</th></tr></thead>
        <tbody>
          ${transactions.length === 0 ? `<tr><td colspan="6" style="text-align:center;color:#6B7280;">No rent transactions recorded for this period.</td></tr>` : transactions.map((t) => `
            <tr>
              <td>${fmtDate(t.dueDate)}</td>
              <td>${fmtDate(t.paidDate)}</td>
              <td>${escHtml(t.description)} <span style="color:#6B7280;">(${escHtml(t.type.replace(/_/g, " "))})</span></td>
              <td class="right">${money(Number(t.expectedAmount))}</td>
              <td class="right" style="font-weight:600;">${money(Number(t.paidAmount))}</td>
              <td><span class="badge">${escHtml(t.status)}</span></td>
            </tr>`).join("")}
        </tbody>
      </table>` : ""}

    ${showMaint ? `
      <h2>Maintenance & Repair Activity (${maintenance.length} Requests)</h2>
      <table>
        <thead><tr><th>Date</th><th>Property</th><th>Request</th><th>Priority</th><th>Status</th></tr></thead>
        <tbody>
          ${maintenance.length === 0 ? `<tr><td colspan="5" style="text-align:center;color:#6B7280;">No maintenance requests logged for this period.</td></tr>` : maintenance.map((m) => `
            <tr>
              <td>${fmtDate(m.createdAt)}</td>
              <td>${escHtml(m.property.name)}</td>
              <td><strong>${escHtml(m.title)}</strong><br/><span style="color:#6B7280;">${escHtml(m.description)}</span></td>
              <td>${escHtml(m.priority)}</td>
              <td><span class="badge">${escHtml(m.status)}</span></td>
            </tr>`).join("")}
        </tbody>
      </table>` : ""}

    ${showDocs ? `
      <h2>Tenant Documents on File (${docs.length})</h2>
      <table>
        <thead><tr><th>Document Name</th><th>Category</th><th>Date Uploaded</th><th>Notes</th></tr></thead>
        <tbody>
          ${docs.length === 0 ? `<tr><td colspan="4" style="text-align:center;color:#6B7280;">No standalone files attached to this tenant yet.</td></tr>` : docs.map((d) => `
            <tr>
              <td><strong>${escHtml(d.name)}</strong></td>
              <td>${escHtml(d.category)}</td>
              <td>${fmtDate(d.createdAt)}</td>
              <td>${escHtml(d.notes || "—")}</td>
            </tr>`).join("")}
        </tbody>
      </table>` : ""}

    <div class="footer">
      <span>Official Statement generated by ${escHtml(tenant.organization.name || "Dr. Joe Business OS")}</span>
      <span>Confidential — Prepared for ${escHtml(tenant.fullName)}</span>
    </div>
  </div>
</body>
</html>`;

  return new NextResponse(html, {
    status: 200,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiAuth("tenants:read");
  if ("error" in auth) return auth.error;
  const { user } = auth;
  const { id } = await context.params;

  const body = await request.json().catch(() => ({}));
  const type = String(body.type || "yearly").toLowerCase();
  const year = String(body.year || "2026");
  const channel = String(body.channel || "email").toLowerCase(); // email | sms | both

  const data = await loadTenantReportData(user.organizationId, id, year);
  if (!data) {
    return NextResponse.json({ error: "Tenant not found." }, { status: 404 });
  }

  const { tenant, summary, transactions, maintenance } = data;
  const wantEmail = channel === "email" || channel === "both";
  const wantSms = channel === "sms" || channel === "both";

  if (wantEmail && !wantSms && !tenant.email) {
    return NextResponse.json(
      { error: `${tenant.fullName} does not have an email address on file.` },
      { status: 400 }
    );
  }
  if (wantSms && !wantEmail && !tenant.phone) {
    return NextResponse.json(
      { error: `${tenant.fullName} does not have a phone number on file.` },
      { status: 400 }
    );
  }

  const subject = `${summary.yearLabel} Tenant ${type === "rent" ? "Rent Payment" : type === "maintenance" ? "Maintenance Activity" : "Yearly Account"} Report — ${tenant.fullName}`;
  const emailBody = [
    `Hello ${tenant.fullName},`,
    ``,
    `Please find your official ${summary.yearLabel} statement from ${tenant.organization.name || "Dr. Joe Real Estate"}:`,
    `• Total Billed: ${money(summary.totalExpected)}`,
    `• Total Paid: ${money(summary.totalPaid)}`,
    `• Current Balance Due: ${money(summary.balanceOwed)}`,
    `• Payment Transactions Recorded: ${transactions.length}`,
    `• Maintenance Requests Logged: ${maintenance.length}`,
    ``,
    `Thank you for being a valued resident. Please reply to this email if you have any questions or need a printed copy.`,
    ``,
    `Warm regards,`,
    `${tenant.organization.name || "Dr. Joe Property Management"}`,
  ].join("\n");

  const smsText = `${tenant.organization.name || "Dr. Joe Property Mgmt"} — ${summary.yearLabel} Summary for ${tenant.fullName}: Paid ${money(summary.totalPaid)}, Balance Due ${money(summary.balanceOwed)}, Maintenance Tickets: ${maintenance.length}. Reply if you need a PDF copy.`;

  let emailRes: { ok: boolean; provider: string; error?: string } | null = null;
  let smsRes: { ok: boolean; provider: string; error?: string } | null = null;
  let record = null;

  if (wantEmail && tenant.email) {
    emailRes = await sendTermiiEmail({
      to: tenant.email,
      recipientName: tenant.fullName,
      subject,
      body: emailBody,
      senderName: tenant.organization.name || "Dr. Joe Property Management",
    });

    record = await prisma.outboundCommunication.create({
      data: {
        organizationId: user.organizationId,
        recipientName: tenant.fullName,
        recipientEmail: tenant.email,
        subject,
        body: emailBody,
        letterType: "YEARLY_TENANT_REPORT",
        status: emailRes.ok ? "SENT" : "FAILED",
        sentById: user.id,
      },
    });
  }

  if (wantSms && tenant.phone) {
    const normalizedPhone = normalizePhoneNumber(tenant.phone);
    smsRes = await sendSms({
      to: normalizedPhone,
      recipientName: tenant.fullName,
      message: smsText,
    });

    record = await prisma.outboundCommunication.create({
      data: {
        organizationId: user.organizationId,
        recipientName: tenant.fullName,
        recipientEmail: normalizedPhone || tenant.phone,
        subject: `SMS: ${subject}`,
        body: smsText,
        letterType: "TENANT_SMS_REPORT",
        status: smsRes.ok ? "SENT" : "FAILED",
        sentById: user.id,
      },
    });
  }

  const overallOk = Boolean((!wantEmail || emailRes?.ok) && (!wantSms || smsRes?.ok));
  const summaryChannels = [
    emailRes ? `Email (${emailRes.provider})` : null,
    smsRes ? `SMS (${smsRes.provider})` : null,
  ]
    .filter(Boolean)
    .join(" + ");

  await recordAuditLog({
    organizationId: user.organizationId,
    actorUserId: user.id,
    action: wantSms && !wantEmail ? "TENANT_REPORT_SMS_SENT" : "TENANT_REPORT_EMAILED",
    entityType: "Tenant",
    entityId: tenant.id,
    summary: `Sent ${summary.yearLabel} ${type} report to ${tenant.fullName} via ${summaryChannels || channel}`,
  });

  return NextResponse.json(
    {
      sent: overallOk,
      provider: smsRes?.provider || emailRes?.provider || "local_log",
      email: emailRes,
      sms: smsRes,
      error: emailRes?.error || smsRes?.error,
      record,
    },
    { status: overallOk ? 201 : 502 }
  );
}
