export interface TermiiEmailConfig {
  configured: boolean;
  apiKey: string;
  baseUrl: string;
  emailConfigId: string;
  templateId: string;
  missingVars: string[];
}

export function getTermiiConfig(): TermiiEmailConfig {
  const apiKey = (process.env.TERMII_API_KEY || "").trim();
  const emailConfigId = (process.env.TERMII_EMAIL_CONFIG_ID || "").trim();
  const templateId = (process.env.TERMII_EMAIL_TEMPLATE_ID || "").trim();
  const baseUrl = (process.env.TERMII_BASE_URL || "https://v3.api.termii.com").replace(/\/+$/, "");

  const missingVars: string[] = [];
  if (!apiKey) missingVars.push("TERMII_API_KEY");
  if (!emailConfigId) missingVars.push("TERMII_EMAIL_CONFIG_ID");
  if (!templateId) missingVars.push("TERMII_EMAIL_TEMPLATE_ID");

  return {
    configured: missingVars.length === 0,
    apiKey,
    baseUrl,
    emailConfigId,
    templateId,
    missingVars,
  };
}

export interface SendEmailInput {
  to: string;
  recipientName?: string;
  subject: string;
  body: string;
  senderName?: string;
}

export interface SendEmailResult {
  ok: boolean;
  provider: "termii" | "local_log";
  messageId?: string;
  error?: string;
}

export async function sendTermiiEmail(input: SendEmailInput): Promise<SendEmailResult> {
  const cfg = getTermiiConfig();
  if (!cfg.configured) {
    return {
      ok: true,
      provider: "local_log",
    };
  }

  try {
    const res = await fetch(`${cfg.baseUrl}/api/templates/send-email`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: cfg.apiKey,
        email_configuration_id: cfg.emailConfigId,
        template_id: cfg.templateId,
        email: input.to.trim().toLowerCase(),
        subject: input.subject,
        variables: {
          name: input.recipientName || input.to.split("@")[0],
          subject: input.subject,
          message: input.body,
          body: input.body,
          sender: input.senderName || "Dr. Joe Property Management",
        },
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      console.error("[TERMII EMAIL ERROR]", res.status, data);
      return {
        ok: false,
        provider: "termii",
        error: String(data?.message || data?.error || `Termii HTTP ${res.status}`),
      };
    }

    return {
      ok: true,
      provider: "termii",
      messageId: String(data?.message_id || data?.code || "termii-sent"),
    };
  } catch (err) {
    console.error("[TERMII EMAIL EXCEPTION]", err);
    return {
      ok: false,
      provider: "termii",
      error: "Network error reaching Termii API.",
    };
  }
}

export async function sendTermiiBulkEmails(params: {
  recipients: Array<{ email: string; name?: string }>;
  subject: string;
  body: string;
  senderName?: string;
}): Promise<{
  provider: "termii" | "local_log";
  total: number;
  delivered: number;
  failed: number;
  errors: string[];
}> {
  const cfg = getTermiiConfig();
  const total = params.recipients.length;

  if (!cfg.configured) {
    return {
      provider: "local_log",
      total,
      delivered: total,
      failed: 0,
      errors: [],
    };
  }

  let delivered = 0;
  let failed = 0;
  const errors: string[] = [];

  // Send in small concurrent batches of 5 to respect rate limits cleanly
  const BATCH_SIZE = 5;
  for (let i = 0; i < params.recipients.length; i += BATCH_SIZE) {
    const batch = params.recipients.slice(i, i + BATCH_SIZE);
    const results = await Promise.all(
      batch.map((r) =>
        sendTermiiEmail({
          to: r.email,
          recipientName: r.name,
          subject: params.subject,
          body: params.body,
          senderName: params.senderName,
        })
      )
    );
    for (const res of results) {
      if (res.ok) {
        delivered += 1;
      } else {
        failed += 1;
        if (res.error && errors.length < 5) errors.push(res.error);
      }
    }
  }

  return {
    provider: "termii",
    total,
    delivered,
    failed,
    errors,
  };
}
