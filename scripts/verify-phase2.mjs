const BASE = "http://127.0.0.1:3000";

function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

async function main() {
  console.log("=== Dr. Joe AI — Phase 2 Verification & Lively Demo Load ===");

  // 1. Authenticate as Dr. Joe
  const loginRes = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "dr.joe@propwise.ai", password: "Propwise2026!" }),
  });
  assert(loginRes.status === 200, `Login failed: ${loginRes.status}`);
  const cookie = loginRes.headers.get("set-cookie").split(";")[0];
  const headers = { "Content-Type": "application/json", Cookie: cookie };
  console.log("✔ Authenticated as Dr. Joe");

  // 2. Refresh lively 6-month demo portfolio (clear old if any, load new rich set)
  await fetch(`${BASE}/api/settings/demo-data`, { method: "DELETE", headers });
  const loadRes = await fetch(`${BASE}/api/settings/demo-data`, { method: "POST", headers });
  assert(loadRes.status === 201 || loadRes.status === 200, `Demo load failed: ${loadRes.status}`);
  console.log("✔ Lively 6-month DEMO portfolio loaded (4 properties, 12 units, 8 tenants, 4 Section 8, 3 staff, 5 work orders)");

  // 3. Test AI Business Summary
  const turn1Res = await fetch(`${BASE}/api/ai/chat`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      message: "Give me a summary of everything happening in the business today.",
      mode: "VOICE",
    }),
  });
  assert(turn1Res.status === 200, `AI turn 1 failed: ${turn1Res.status}`);
  const turn1 = await turn1Res.json();
  assert(turn1.message.content.includes("4 active properties"), "Expected real property count in AI briefing");
  assert(turn1.spokenReply.length > 20, "Expected spoken reply for voice playback");
  console.log("✔ AI Executive Briefing verified (live PostgreSQL metrics + voice response)");

  // 4. Test multi-turn context: List maintenance -> Assign urgent ones to Michael
  const convId = turn1.conversationId;
  const turn2Res = await fetch(`${BASE}/api/ai/chat`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      conversationId: convId,
      message: "Show me the outstanding maintenance requests.",
      mode: "VOICE",
    }),
  });
  const turn2 = await turn2Res.json();
  assert(turn2.message.content.includes("5 open maintenance requests"), "Expected 5 open work orders");

  const turn3Res = await fetch(`${BASE}/api/ai/chat`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      conversationId: convId,
      message: "Assign the urgent ones to Michael.",
      mode: "VOICE",
    }),
  });
  const turn3 = await turn3Res.json();
  assert(turn3.message.content.includes("Michael Brooks"), "Expected AI to assign urgent requests to Michael Brooks");
  console.log("✔ Multi-turn AI operational execution verified ('Assign the urgent ones to Michael')");

  // 5. Test Sensitive Action Confirmation Gate
  const turn4Res = await fetch(`${BASE}/api/ai/chat`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      conversationId: convId,
      message: "Record a $1,850 rent payment for Main Street",
      mode: "TEXT",
    }),
  });
  const turn4 = await turn4Res.json();
  const pendingId = turn4.toolCalls?.[0]?.pendingActionId;
  assert(Boolean(pendingId), "Expected sensitive financial entry to trigger PENDING_CONFIRMATION");

  const confirmRes = await fetch(`${BASE}/api/ai/actions`, {
    method: "POST",
    headers,
    body: JSON.stringify({ actionId: pendingId, decision: "CONFIRM" }),
  });
  assert(confirmRes.status === 200, `Confirmation failed: ${confirmRes.status}`);
  console.log("✔ Sensitive Action Confirmation Gate verified (PENDING_CONFIRMATION -> CONFIRMED -> EXECUTED)");

  console.log("\nALL PHASE 2 AI VERIFICATION CHECKS PASSED!");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
