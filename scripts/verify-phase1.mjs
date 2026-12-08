const BASE = "http://127.0.0.1:3000";

function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

async function main() {
  console.log("=== PROPWISE AI Phase 1 End-to-End Verification ===");

  // 1. Verify unauthenticated routes are blocked (401)
  const unauthDash = await fetch(`${BASE}/api/dashboard`);
  assert(unauthDash.status === 401, `Expected 401 on unauth /api/dashboard, got ${unauthDash.status}`);
  const unauthProps = await fetch(`${BASE}/api/properties`);
  assert(unauthProps.status === 401, `Expected 401 on unauth /api/properties, got ${unauthProps.status}`);
  console.log("✔ Unauthenticated API protection verified (401)");

  // 2. Verify invalid login fails (401)
  const badLogin = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "dr.joe@propwise.ai", password: "wrong-password" }),
  });
  assert(badLogin.status === 401, `Expected 401 on invalid password, got ${badLogin.status}`);
  console.log("✔ Invalid credentials rejected (401)");

  // 3. Verify valid Owner login
  const loginRes = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "dr.joe@propwise.ai", password: "Propwise2026!" }),
  });
  assert(loginRes.status === 200, `Expected 200 on owner login, got ${loginRes.status}`);
  const setCookie = loginRes.headers.get("set-cookie");
  assert(setCookie && setCookie.includes("propwise_session="), "Session cookie not set");
  const cookie = setCookie.split(";")[0];
  const loginData = await loginRes.json();
  assert(loginData.user.roleSlug === "owner", "Expected owner role");
  console.log(`✔ Authenticated as ${loginData.user.fullName} (${loginData.user.roleName})`);

  const headers = { "Content-Type": "application/json", Cookie: cookie };

  // 4. Verify Dashboard loads cleanly
  const dashRes = await fetch(`${BASE}/api/dashboard`, { headers });
  assert(dashRes.status === 200, `Dashboard failed: ${dashRes.status}`);
  const dash = await dashRes.json();
  assert(typeof dash.kpis.totalProperties === "number", "Dashboard KPIs missing");
  console.log(`✔ Executive Dashboard API verified (${dash.kpis.totalProperties} properties)`);

  // 5. Verify Demo Portfolio load -> verify KPIs -> clear cleanly
  const demoLoad = await fetch(`${BASE}/api/settings/demo-data`, { method: "POST", headers });
  assert(demoLoad.status === 201 || demoLoad.status === 200, `Demo load failed: ${demoLoad.status}`);

  const dashAfterDemo = await (await fetch(`${BASE}/api/dashboard`, { headers })).json();
  assert(dashAfterDemo.hasDemoData === true, "hasDemoData should be true");
  assert(dashAfterDemo.kpis.totalProperties >= 2, "Expected >= 2 demo properties");
  assert(dashAfterDemo.kpis.totalUnits >= 5, "Expected >= 5 demo units");
  console.log(
    `✔ Demo portfolio persistence verified (${dashAfterDemo.kpis.totalProperties} properties, ${dashAfterDemo.kpis.totalUnits} units, NOI $${dashAfterDemo.kpis.netOperatingIncome})`
  );

  // 6. Verify CSV financial export
  const csvRes = await fetch(`${BASE}/api/finance/export?format=csv`, { headers });
  assert(csvRes.status === 200, `CSV export failed: ${csvRes.status}`);
  const csvText = await csvRes.text();
  assert(csvText.includes("SECTION8_HAP"), "CSV export missing Section 8 HAP row");
  console.log("✔ Financial CSV export verified");

  // 7. Verify Settings & Audit Log
  const settingsRes = await fetch(`${BASE}/api/settings`, { headers });
  assert(settingsRes.status === 200, `Settings failed: ${settingsRes.status}`);
  const settingsData = await settingsRes.json();
  assert(settingsData.roles.length === 9, `Expected 9 system roles, got ${settingsData.roles.length}`);
  assert(settingsData.auditLogs.length >= 2, "Expected audit logs recorded");
  console.log(`✔ RBAC (${settingsData.roles.length} roles) & Audit Log (${settingsData.auditLogs.length} entries) verified`);

  // 8. Clear demo data so production workspace starts clean
  const demoClear = await fetch(`${BASE}/api/settings/demo-data`, { method: "DELETE", headers });
  assert(demoClear.status === 200, `Demo clear failed: ${demoClear.status}`);
  console.log("✔ Demo data cleared cleanly — workspace ready for production use");

  console.log("\nALL PHASE 1 VERIFICATION CHECKS PASSED!");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
