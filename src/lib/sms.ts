export type SmsProvider = "termii" | "twilio" | "webhook" | "local_log";

export interface SmsConfig {
  configured: boolean;
  provider: SmsProvider;
  senderId: string;
  baseUrl: string;
  channel: string;
  missingVars: string[];
  supportedProviders: string[];
}

export function getSmsConfig(): SmsConfig {
  const termiiKey = (process.env.TERMII_API_KEY || "").trim();
  const termiiSender = (process.env.TERMII_SENDER_ID || "DrJoeOS").trim();
  const termiiBaseUrl = (process.env.TERMII_BASE_URL || "https://v3.api.termii.com").replace(/\/+$/, "");
  const termiiChannel = (process.env.TERMII_SMS_CHANNEL || "generic").trim();

  const twilioSid = (process.env.TWILIO_ACCOUNT_SID || "").trim();
  const twilioToken = (process.env.TWILIO_AUTH_TOKEN || "").trim();
  const twilioFrom = (process.env.TWILIO_FROM_NUMBER || "").trim();

  const webhookUrl = (process.env.SMS_WEBHOOK_URL || "").trim();

  // Explicit provider override or auto-detect in priority order
  const explicit = (process.env.SMS_PROVIDER || "").trim().toLowerCase();

  if ((explicit === "twilio" || (!explicit && !termiiKey)) && twilioSid && twilioToken && twilioFrom) {
    return {
      configured: true,
      provider: "twilio",
      senderId: twilioFrom,
      baseUrl: "https://api.twilio.com",
      channel: "sms",
      missingVars: [],
      supportedProviders: ["Termii SMS", "Twilio SMS", "Custom SMS Webhook"],
    };
  }

  if ((explicit === "webhook" || (!explicit && !termiiKey && !twilioSid)) && webhookUrl) {
    return {
      configured: true,
      provider: "webhook",
      senderId: termiiSender,
      baseUrl: webhookUrl,
      channel: "webhook",
      missingVars: [],
      supportedProviders: ["Termii SMS", "Twilio SMS", "Custom SMS Webhook"],
    };
  }

  if (termiiKey) {
    return {
      configured: true,
      provider: "termii",
      senderId: termiiSender,
      baseUrl: termiiBaseUrl,
      channel: termiiChannel,
      missingVars: [],
      supportedProviders: ["Termii SMS", "Twilio SMS", "Custom SMS Webhook"],
    };
  }

  return {
    configured: false,
    provider: "local_log",
    senderId: termiiSender,
    baseUrl: termiiBaseUrl,
    channel: termiiChannel,
    missingVars: ["TERMII_API_KEY (or TWILIO_ACCOUNT_SID + TWILIO_AUTH_TOKEN + TWILIO_FROM_NUMBER or SMS_WEBHOOK_URL)"],
    supportedProviders: ["Termii SMS", "Twilio SMS", "Custom SMS Webhook"],
  };
}

export function normalizePhoneNumber(raw: string): string {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return "";
  const hasPlus = trimmed.startsWith("+");
  const digits = trimmed.replace(/\D/g, "");
  if (!digits) return "";
  // US 10-digit convenience default (+1)
  if (!hasPlus && digits.length === 10) {
    return `+1${digits}`;
  }
  return `+${digits}`;
}

export interface SendSmsInput {
  to: string;
  message: string;
  recipientName?: string;
}

export interface SendSmsResult {
  ok: boolean;
  provider: SmsProvider;
  to: string;
  messageId?: string;
  error?: string;
}

export async function sendSms(input: SendSmsInput): Promise<SendSmsResult> {
  const normalizedTo = normalizePhoneNumber(input.to);
  if (!normalizedTo || normalizedTo.replace(/\D/g, "").length < 7) {
    return {
      ok: false,
      provider: "local_log",
      to: input.to,
      error: "Invalid phone number.",
    };
  }

  const cfg = getSmsConfig();
  if (!cfg.configured) {
    return {
      ok: true,
      provider: "local_log",
      to: normalizedTo,
      messageId: `local-sms-${Date.now()}`,
    };
  }

  try {
    if (cfg.provider === "termii") {
      // Termii expects international digits without leading "+"
      const termiiPhone = normalizedTo.replace(/^\+/, "");
      const res = await fetch(`${cfg.baseUrl}/api/sms/send`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: termiiPhone,
          from: cfg.senderId,
          sms: input.message,
          type: "plain",
          channel: cfg.channel,
          api_key: process.env.TERMII_API_KEY,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        console.error("[TERMII SMS ERROR]", res.status, data);
        return {
          ok: false,
          provider: "termii",
          to: normalizedTo,
          error: String(data?.message || data?.error || `Termii SMS HTTP ${res.status}`),
        };
      }
      return {
        ok: true,
        provider: "termii",
        to: normalizedTo,
        messageId: String(data?.message_id || data?.code || "termii-sms-sent"),
      };
    }

    if (cfg.provider === "twilio") {
      const sid = process.env.TWILIO_ACCOUNT_SID!;
      const token = process.env.TWILIO_AUTH_TOKEN!;
      const from = process.env.TWILIO_FROM_NUMBER!;
      const authHeader = Buffer.from(`${sid}:${token}`).toString("base64");
      const form = new URLSearchParams({
        To: normalizedTo,
        From: from,
        Body: input.message,
      });
      const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
        method: "POST",
        headers: {
          Authorization: `Basic ${authHeader}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: form.toString(),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        console.error("[TWILIO SMS ERROR]", res.status, data);
        return {
          ok: false,
          provider: "twilio",
          to: normalizedTo,
          error: String(data?.message || `Twilio HTTP ${res.status}`),
        };
      }
      return {
        ok: true,
        provider: "twilio",
        to: normalizedTo,
        messageId: String(data?.sid || "twilio-sms-sent"),
      };
    }

    if (cfg.provider === "webhook") {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (process.env.SMS_WEBHOOK_API_KEY) {
        headers["Authorization"] = `Bearer ${process.env.SMS_WEBHOOK_API_KEY}`;
      }
      const res = await fetch(cfg.baseUrl, {
        method: "POST",
        headers,
        body: JSON.stringify({
          to: normalizedTo,
          from: cfg.senderId,
          recipientName: input.recipientName || "",
          message: input.message,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return {
          ok: false,
          provider: "webhook",
          to: normalizedTo,
          error: String(data?.message || data?.error || `SMS Webhook HTTP ${res.status}`),
        };
      }
      return {
        ok: true,
        provider: "webhook",
        to: normalizedTo,
        messageId: String(data?.id || data?.messageId || "webhook-sms-sent"),
      };
    }
  } catch (err) {
    console.error("[SMS EXCEPTION]", err);
    return {
      ok: false,
      provider: cfg.provider,
      to: normalizedTo,
      error: "Network error reaching SMS gateway API.",
    };
  }

  return {
    ok: true,
    provider: "local_log",
    to: normalizedTo,
  };
}

export async function sendBulkSms(params: {
  recipients: Array<{ phone: string; name?: string }>;
  message: string;
}): Promise<{
  provider: SmsProvider;
  total: number;
  delivered: number;
  failed: number;
  errors: string[];
}> {
  const cfg = getSmsConfig();
  const total = params.recipients.length;
  let delivered = 0;
  let failed = 0;
  const errors: string[] = [];

  const BATCH_SIZE = 5;
  for (let i = 0; i < params.recipients.length; i += BATCH_SIZE) {
    const batch = params.recipients.slice(i, i + BATCH_SIZE);
    const results = await Promise.all(
      batch.map((r) =>
        sendSms({
          to: r.phone,
          recipientName: r.name,
          message: params.message,
        })
      )
    );
    for (const res of results) {
      if (res.ok) {
        delivered += 1;
      } else {
        failed += 1;
        if (res.error && errors.length < 5) errors.push(`${res.to}: ${res.error}`);
      }
    }
  }

  return {
    provider: cfg.provider,
    total,
    delivered,
    failed,
    errors,
  };
}
