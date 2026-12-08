import path from "path";
import fs from "fs/promises";
import crypto from "crypto";
import * as XLSX from "xlsx";
import { getUploadsRoot } from "@/lib/storage";
import {
  AnalyzedIntakeItem,
  DestinationOption,
  INTAKE_DESTINATIONS,
  IntakeDestination,
} from "./intake-types";

export { INTAKE_DESTINATIONS };
export type { AnalyzedIntakeItem, DestinationOption, IntakeDestination };

/**
 * Pure-Node fallback extractor for embedded JPEG images inside a PDF binary.
 * Works 100% on Vercel serverless without native canvas / DOMMatrix binaries.
 */
function extractJpegsFromPdfBuffer(buffer: Buffer, maxImages = 6): Array<{ pageNumber: number; dataUrl: string; width: number; height: number }> {
  const images: Array<{ pageNumber: number; dataUrl: string; width: number; height: number }> = [];
  let offset = 0;
  let idx = 1;
  while (offset < buffer.length - 4 && images.length < maxImages) {
    // JPEG SOI marker: FF D8 FF
    const start = buffer.indexOf(Buffer.from([0xff, 0xd8, 0xff]), offset);
    if (start === -1) break;
    // JPEG EOI marker: FF D9
    const end = buffer.indexOf(Buffer.from([0xff, 0xd9]), start + 3);
    if (end === -1) break;
    const slice = buffer.subarray(start, end + 2);
    // Keep meaningful photos (> 8 KB, <= 1.2 MB)
    if (slice.length >= 8_000 && slice.length <= 1_200_000) {
      images.push({
        pageNumber: idx++,
        dataUrl: `data:image/jpeg;base64,${slice.toString("base64")}`,
        width: 0,
        height: 0,
      });
    }
    offset = end + 2;
  }
  return images;
}

/**
 * Lightweight pure-Node fallback PDF text extractor if pdf-parse/pdfjs fails in serverless.
 */
function fallbackExtractPdfText(buffer: Buffer): string {
  const raw = buffer.toString("latin1");
  const chunks: string[] = [];
  const parenRe = /\(([^()\\]{3,200})\)/g;
  let m: RegExpExecArray | null;
  while ((m = parenRe.exec(raw)) !== null && chunks.length < 400) {
    const clean = m[1].replace(/[^\x20-\x7E]/g, " ").replace(/\s+/g, " ").trim();
    if (clean.length >= 3 && /[a-zA-Z0-9]/.test(clean)) {
      chunks.push(clean);
    }
  }
  return chunks.join(" ").slice(0, 8000);
}

export interface ExtractedFilePayload {
  fileKind: AnalyzedIntakeItem["fileKind"];
  textContent: string;
  structuredRows: Array<Record<string, unknown>>;
  extractedImages: Array<{ pageNumber: number; dataUrl: string; width: number; height: number }>;
  columns: string[];
}

export function getStagingDir(orgId: string): string {
  return path.join(getUploadsRoot(), "_ai_staging", orgId);
}

export async function saveToStaging(orgId: string, fileName: string, buffer: Buffer): Promise<string> {
  const dir = getStagingDir(orgId);
  await fs.mkdir(dir, { recursive: true });
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  const stagingKey = `${crypto.randomUUID()}-${safeName}`;
  await fs.writeFile(path.join(dir, stagingKey), buffer);
  return stagingKey;
}

export async function extractFileContent(
  fileName: string,
  mimeType: string,
  buffer: Buffer
): Promise<ExtractedFilePayload> {
  const ext = path.extname(fileName).toLowerCase();

  // 1. CSV / TSV / Excel
  if ([".csv", ".tsv", ".xlsx", ".xls"].includes(ext) || mimeType.includes("spreadsheet") || mimeType.includes("csv")) {
    try {
      const workbook = XLSX.read(buffer, { type: "buffer" });
      const allRows: Array<Record<string, unknown>> = [];
      const allCols = new Set<string>();
      for (const sheetName of workbook.SheetNames.slice(0, 3)) {
        const sheet = workbook.Sheets[sheetName];
        if (!sheet) continue;
        const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });
        for (const r of rows.slice(0, 150)) {
          Object.keys(r).forEach((k) => allCols.add(k));
          allRows.push(r);
        }
      }
      const columns = Array.from(allCols);
      const sampleText = allRows
        .slice(0, 15)
        .map((r, i) => `Row ${i + 1}: ${JSON.stringify(r)}`)
        .join("\n");
      return {
        fileKind: "spreadsheet",
        textContent: `Columns: ${columns.join(", ")}\nTotal rows: ${allRows.length}\n${sampleText}`,
        structuredRows: allRows,
        extractedImages: [],
        columns,
      };
    } catch {
      const raw = buffer.toString("utf8");
      return { fileKind: "spreadsheet", textContent: raw.slice(0, 6000), structuredRows: [], extractedImages: [], columns: [] };
    }
  }

  // 2. PDF (lazy-loads pdf-parse + pure-Node JPEG/text fallbacks so Vercel serverless NEVER crashes!)
  if (ext === ".pdf" || mimeType === "application/pdf") {
    let text = "";
    let extractedImages: ExtractedFilePayload["extractedImages"] = [];

    try {
      const pdfMod = await import("pdf-parse");
      const PDFParseCtor = pdfMod.PDFParse;
      if (PDFParseCtor) {
        const parser = new PDFParseCtor({ data: new Uint8Array(buffer) });
        const result = await parser.getText();
        text = (result?.text || "").trim();

        try {
          const imgRes = await parser.getImage({ imageDataUrl: true, imageThreshold: 100 });
          for (const page of imgRes?.pages || []) {
            for (const img of page.images || []) {
              if (img.dataUrl && img.dataUrl.length <= 1_200_000 && extractedImages.length < 8) {
                extractedImages.push({
                  pageNumber: page.pageNumber,
                  dataUrl: img.dataUrl,
                  width: img.width || 0,
                  height: img.height || 0,
                });
              }
            }
          }
        } catch {
          // Canvas/image extraction in pdfjs unavailable in serverless — fallback below handles JPEGs!
        }

        await parser.destroy().catch(() => {});
      }
    } catch {
      // Fall back to pure-Node PDF text extraction below
    }

    if (!text) {
      text = fallbackExtractPdfText(buffer);
    }
    if (extractedImages.length === 0) {
      extractedImages = extractJpegsFromPdfBuffer(buffer, 6);
    }

    return {
      fileKind: "pdf",
      textContent: text.slice(0, 10000) || "[PDF file — text could not be extracted automatically]",
      structuredRows: [],
      extractedImages,
      columns: [],
    };
  }

  // 3. Word (.docx)
  if (ext === ".docx" || mimeType.includes("wordprocessingml")) {
    try {
      const mammothMod = await import("mammoth");
      const result = await mammothMod.extractRawText({ buffer });
      return {
        fileKind: "word",
        textContent: (result.value || "").trim().slice(0, 10000),
        structuredRows: [],
        extractedImages: [],
        columns: [],
      };
    } catch {
      return { fileKind: "word", textContent: "[Word document — could not extract text]", structuredRows: [], extractedImages: [], columns: [] };
    }
  }

  // 4. Plain Text / Markdown / JSON
  if ([".txt", ".md", ".json", ".log"].includes(ext) || mimeType.startsWith("text/") || mimeType === "application/json") {
    const raw = buffer.toString("utf8").trim();
    let structuredRows: Array<Record<string, unknown>> = [];
    if (ext === ".json") {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) structuredRows = parsed.slice(0, 150);
      } catch {
        // plain text fallback
      }
    }
    return {
      fileKind: "text",
      textContent: raw.slice(0, 10000),
      structuredRows,
      extractedImages: [],
      columns: structuredRows[0] ? Object.keys(structuredRows[0]) : [],
    };
  }

  // 5. Images
  if ([".jpg", ".jpeg", ".png", ".webp", ".gif", ".heic"].includes(ext) || mimeType.startsWith("image/")) {
    const safeMime = mimeType || (ext === ".png" ? "image/png" : "image/jpeg");
    const dataUrl =
      buffer.length <= 1_500_000 ? `data:${safeMime};base64,${buffer.toString("base64")}` : "";
    return {
      fileKind: "image",
      textContent: `[Image file: ${fileName}, MIME: ${safeMime}, Size: ${Math.round(buffer.length / 1024)} KB]`,
      structuredRows: [],
      extractedImages: dataUrl ? [{ pageNumber: 1, dataUrl, width: 0, height: 0 }] : [],
      columns: [],
    };
  }

  return {
    fileKind: "other",
    textContent: `[Binary file: ${fileName}, MIME: ${mimeType || "unknown"}, Size: ${Math.round(buffer.length / 1024)} KB]`,
    structuredRows: [],
    extractedImages: [],
    columns: [],
  };
}

function heuristicClassify(
  fileName: string,
  relativePath: string,
  extracted: ExtractedFilePayload
): Omit<AnalyzedIntakeItem, "id" | "stagingKey" | "fileName" | "relativePath" | "mimeType" | "sizeBytes" | "selected"> {
  const combined = `${relativePath} ${fileName} ${extracted.columns.join(" ")} ${extracted.textContent.slice(0, 1500)}`.toLowerCase();

  if (combined.includes("wealth wednesday") || combined.includes("world wednesday") || combined.includes("episode") || combined.includes("youtube live")) {
    const records = buildWealthWednesdayRecords(extracted);
    return {
      fileKind: extracted.fileKind,
      destination: "WEALTH_WEDNESDAY",
      confidence: "HIGH",
      needsClarification: false,
      clarificationQuestion: null,
      suggestedDestinations: ["WEALTH_WEDNESDAY", "COMPANY_DRIVE"],
      summary: records.length > 0 ? `Detected ${records.length} Wealth Wednesday episode topic(s).` : "Wealth Wednesday teaching material detected.",
      reasoning: "Matched Wealth Wednesday episode/topic keywords.",
      documentCategory: "MARKETING",
      linkedPropertyHint: null,
      extractedTextPreview: extracted.textContent.slice(0, 600),
      extractedRecords: records,
      recordCount: records.length,
    };
  }

  if (combined.includes("section 8") || combined.includes("voucher") || combined.includes("hap") || combined.includes("nspire") || combined.includes("hqs") || combined.includes("inspection")) {
    return {
      fileKind: extracted.fileKind,
      destination: "SECTION8",
      confidence: "HIGH",
      needsClarification: false,
      clarificationQuestion: null,
      suggestedDestinations: ["SECTION8", "COMPANY_DRIVE", "PROPERTIES"],
      summary: "Section 8 / HUD compliance or inspection document detected.",
      reasoning: "Matched Section 8, voucher, or inspection terms.",
      documentCategory: "SECTION8",
      linkedPropertyHint: null,
      extractedTextPreview: extracted.textContent.slice(0, 600),
      extractedRecords: [],
      recordCount: 0,
    };
  }

  if (
    extracted.structuredRows.length > 0 &&
    (combined.includes("address") || combined.includes("property") || combined.includes("units") || combined.includes("zipcode")) &&
    !combined.includes("tenant")
  ) {
    return {
      fileKind: extracted.fileKind,
      destination: "PROPERTIES",
      confidence: "HIGH",
      needsClarification: false,
      clarificationQuestion: null,
      suggestedDestinations: ["PROPERTIES", "COMPANY_DRIVE"],
      summary: `Found ${extracted.structuredRows.length} property record(s) ready to import.`,
      reasoning: "Spreadsheet columns match property fields.",
      documentCategory: "PROPERTY",
      linkedPropertyHint: null,
      extractedTextPreview: extracted.textContent.slice(0, 600),
      extractedRecords: extracted.structuredRows.slice(0, 100),
      recordCount: extracted.structuredRows.length,
    };
  }

  if (combined.includes("tenant") || combined.includes("lease") || combined.includes("renter") || combined.includes("eviction")) {
    return {
      fileKind: extracted.fileKind,
      destination: "TENANTS",
      confidence: "HIGH",
      needsClarification: false,
      clarificationQuestion: null,
      suggestedDestinations: ["TENANTS", "EMAIL_CONTACTS", "COMPANY_DRIVE"],
      summary:
        extracted.structuredRows.length > 0
          ? `Found ${extracted.structuredRows.length} tenant record(s) ready to import.`
          : "Tenant profile or lease document detected.",
      reasoning: "Matched tenant or lease keywords.",
      documentCategory: "TENANT",
      linkedPropertyHint: null,
      extractedTextPreview: extracted.textContent.slice(0, 600),
      extractedRecords: extracted.structuredRows.slice(0, 100),
      recordCount: extracted.structuredRows.length,
    };
  }

  if (
    combined.includes("email") &&
    (combined.includes("contact") || combined.includes("lead") || combined.includes("subscriber") || combined.includes("investor") || combined.includes("campaign") || combined.includes("mailing"))
  ) {
    return {
      fileKind: extracted.fileKind,
      destination: "EMAIL_CONTACTS",
      confidence: "HIGH",
      needsClarification: false,
      clarificationQuestion: null,
      suggestedDestinations: ["EMAIL_CONTACTS", "TENANTS"],
      summary: `Found ${extracted.structuredRows.length || "multiple"} email contact(s) for bulk campaigns.`,
      reasoning: "Matched email contact / marketing list structure.",
      documentCategory: "MARKETING",
      linkedPropertyHint: null,
      extractedTextPreview: extracted.textContent.slice(0, 600),
      extractedRecords: extracted.structuredRows.slice(0, 150),
      recordCount: extracted.structuredRows.length,
    };
  }

  if (combined.includes("expense") || combined.includes("invoice") || combined.includes("receipt") || combined.includes("rent roll") || combined.includes("ledger") || combined.includes("noi")) {
    return {
      fileKind: extracted.fileKind,
      destination: "FINANCE",
      confidence: "MEDIUM",
      needsClarification: false,
      clarificationQuestion: null,
      suggestedDestinations: ["FINANCE", "COMPANY_DRIVE"],
      summary:
        extracted.structuredRows.length > 0
          ? `Found ${extracted.structuredRows.length} financial ledger row(s).`
          : "Financial statement, invoice, or receipt detected.",
      reasoning: "Matched financial/accounting terms.",
      documentCategory: "FINANCIAL",
      linkedPropertyHint: null,
      extractedTextPreview: extracted.textContent.slice(0, 600),
      extractedRecords: extracted.structuredRows.slice(0, 100),
      recordCount: extracted.structuredRows.length,
    };
  }

  if (combined.includes("repair") || combined.includes("maintenance") || combined.includes("plumbing") || combined.includes("hvac") || combined.includes("work order")) {
    return {
      fileKind: extracted.fileKind,
      destination: "MAINTENANCE",
      confidence: "HIGH",
      needsClarification: false,
      clarificationQuestion: null,
      suggestedDestinations: ["MAINTENANCE", "COMPANY_DRIVE"],
      summary: "Maintenance work order or repair request detected.",
      reasoning: "Matched maintenance/repair terminology.",
      documentCategory: "MAINTENANCE",
      linkedPropertyHint: null,
      extractedTextPreview: extracted.textContent.slice(0, 600),
      extractedRecords: extracted.structuredRows.slice(0, 50),
      recordCount: extracted.structuredRows.length,
    };
  }

  if (combined.includes("task") || combined.includes("todo") || combined.includes("action item") || combined.includes("checklist")) {
    return {
      fileKind: extracted.fileKind,
      destination: "TASKS",
      confidence: "MEDIUM",
      needsClarification: false,
      clarificationQuestion: null,
      suggestedDestinations: ["TASKS", "FILE_SHARING"],
      summary: "Operational task list detected.",
      reasoning: "Matched task/checklist terms.",
      documentCategory: "COMPANY",
      linkedPropertyHint: null,
      extractedTextPreview: extracted.textContent.slice(0, 600),
      extractedRecords: extracted.structuredRows.slice(0, 50),
      recordCount: extracted.structuredRows.length,
    };
  }

  // Ambiguous — ask the user!
  return {
    fileKind: extracted.fileKind,
    destination: "NEEDS_CLARIFICATION",
    confidence: "LOW",
    needsClarification: true,
    clarificationQuestion: `I'm not 100% sure where "${fileName}" belongs. Should I file it in Company Drive, Staff File Sharing, or import its data into a specific module?`,
    suggestedDestinations: ["COMPANY_DRIVE", "FILE_SHARING", "PROPERTIES", "TENANTS", "WEALTH_WEDNESDAY", "EMAIL_CONTACTS"],
    summary: `Needs confirmation on destination for ${fileName}.`,
    reasoning: "No strong module signature detected in filename or contents.",
    documentCategory: "COMPANY",
    linkedPropertyHint: null,
    extractedTextPreview: extracted.textContent.slice(0, 600),
    extractedRecords: extracted.structuredRows.slice(0, 50),
    recordCount: extracted.structuredRows.length,
  };
}

function buildWealthWednesdayRecords(extracted: ExtractedFilePayload): Array<Record<string, unknown>> {
  if (extracted.structuredRows.length > 0) return extracted.structuredRows.slice(0, 30);
  const lines = extracted.textContent
    .split(/\r?\n/)
    .map((l) => l.replace(/^[\d.\-*•]+\s*/, "").trim())
    .filter((l) => l.length >= 8 && l.length <= 160);
  return lines.slice(0, 15).map((topic) => ({ topic, details: `Teaching session covering: ${topic}` }));
}

export async function classifyIntakeFileWithAI(params: {
  fileName: string;
  relativePath: string;
  mimeType: string;
  extracted: ExtractedFilePayload;
  userInstruction?: string;
}): Promise<Omit<AnalyzedIntakeItem, "id" | "stagingKey" | "fileName" | "relativePath" | "mimeType" | "sizeBytes" | "selected">> {
  const { fileName, relativePath, mimeType, extracted, userInstruction } = params;
  const groqKey = process.env.GROQ_API_KEY;

  if (!groqKey) {
    return heuristicClassify(fileName, relativePath, extracted);
  }

  try {
    const prompt = `You are the AI Smart File Sorter for Dr. Joe Asamoah's real estate & wealth-building Admin OS.
Analyze the uploaded file below and decide EXACTLY where it belongs.

Valid destinations:
- "PROPERTIES": Property lists, addresses, building portfolios, acquisition sheets.
- "TENANTS": Tenant rosters, renter info, lease agreements, move-in/eviction docs.
- "WEALTH_WEDNESDAY": Wealth Wednesday live show topics, teaching outlines, YouTube/Facebook Live episode schedules.
- "EMAIL_CONTACTS": Email marketing lists, investor/lead/subscriber contacts for bulk email blasts.
- "FINANCE": Rent ledgers, HAP payment logs, expenses, invoices, receipts, NOI statements.
- "MAINTENANCE": Repair requests, work orders, contractor quotes, inspection repairs.
- "TASKS": Staff to-do lists, action items, operational checklists.
- "MEETINGS": Meeting schedules, agendas, call lists.
- "SECTION8": Section 8 vouchers, HUD NSPIRE/HQS inspection reports, housing authority notices.
- "COMPANY_DRIVE": General official company documents, templates, contracts, photos.
- "FILE_SHARING": Internal staff notes, shared team resources.
- "NEEDS_CLARIFICATION": ONLY use this when the file is genuinely ambiguous (for example: a generic filename like "notes.pdf" or "list.csv" with unclear purpose, or a list of names/emails where you cannot tell if they are Tenants or Email Marketing Leads). When using NEEDS_CLARIFICATION, write a short, friendly, direct question asking Dr. Joe where to place it!

File Metadata:
- Folder/Path: ${relativePath || fileName}
- Filename: ${fileName}
- Type: ${extracted.fileKind} (${mimeType || "unknown"})
- Spreadsheet Columns: ${extracted.columns.join(", ") || "None"}
- Row Count: ${extracted.structuredRows.length}
${userInstruction ? `- User Instruction: "${userInstruction}"` : ""}

File Content Sample:
"""
${extracted.textContent.slice(0, 4500)}
"""

Return STRICT JSON with these exact keys:
{
  "destination": "ONE_OF_THE_VALID_DESTINATIONS",
  "confidence": "HIGH" | "MEDIUM" | "LOW",
  "needsClarification": boolean,
  "clarificationQuestion": string or null,
  "suggestedDestinations": ["TOP_2_OR_3_DESTINATIONS"],
  "summary": "Clear 1-sentence plain-English summary of what this file contains",
  "reasoning": "Short reason why you chose this destination",
  "documentCategory": "COMPANY" | "PROPERTY" | "TENANT" | "STAFF" | "FINANCIAL" | "MAINTENANCE" | "CONTRACT" | "SECTION8" | "MEETING" | "MARKETING",
  "linkedPropertyHint": string or null,
  "extractedRecords": [
    // IMPORTANT: If the file is a PDF/Word/TXT containing PROPERTIES, extract EVERY property with:
    // { "name": "...", "addressLine1": "...", "city": "...", "state": "...", "zipCode": "...", "propertyType": "SINGLE_FAMILY|MULTI_FAMILY|DUPLEX|TOWNHOUSE|APARTMENT|COMMERCIAL", "currentValue": 450000, "acquisitionPrice": 380000, "ownershipInfo": "...", "notes": "...", "units": [{ "unitNumber": "101", "bedrooms": 3, "bathrooms": 2, "marketRent": 2200, "status": "OCCUPIED|VACANT", "tenantName": "optional" }] }
    // If it contains Wealth Wednesday topics, tasks, tenants, meetings, or expenses, extract up to 20 clean objects here!
    // For spreadsheets, leave extractedRecords as [] (the server already parsed all rows).
  ]
}`;

    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${groqKey}`,
      },
      body: JSON.stringify({
        model: "openai/gpt-oss-120b",
        temperature: 0.15,
        max_tokens: 1800,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: "You are a precise JSON-only real estate document classification and extraction engine." },
          { role: "user", content: prompt },
        ],
      }),
    });

    if (!res.ok) {
      return heuristicClassify(fileName, relativePath, extracted);
    }

    const json = await res.json();
    const rawContent = json.choices?.[0]?.message?.content || "{}";
    const parsed = JSON.parse(rawContent);

    const validDests = new Set(INTAKE_DESTINATIONS.map((d) => d.value));
    const destination: IntakeDestination = validDests.has(parsed.destination)
      ? parsed.destination
      : "NEEDS_CLARIFICATION";

    const needsClarification = Boolean(parsed.needsClarification) || destination === "NEEDS_CLARIFICATION";
    const aiRecords = Array.isArray(parsed.extractedRecords) ? parsed.extractedRecords : [];
    const finalRecords =
      extracted.structuredRows.length > 0 ? extracted.structuredRows.slice(0, 150) : aiRecords.slice(0, 30);

    const suggested: IntakeDestination[] = Array.isArray(parsed.suggestedDestinations)
      ? parsed.suggestedDestinations.filter((d: unknown) => validDests.has(d as IntakeDestination))
      : ["COMPANY_DRIVE", "FILE_SHARING"];

    return {
      fileKind: extracted.fileKind,
      destination,
      confidence: parsed.confidence === "HIGH" || parsed.confidence === "MEDIUM" ? parsed.confidence : "LOW",
      needsClarification,
      clarificationQuestion:
        parsed.clarificationQuestion ||
        (needsClarification
          ? `Where would you like me to place "${fileName}"? Tell me in the chat or pick a destination.`
          : null),
      suggestedDestinations: suggested.length > 0 ? suggested : ["COMPANY_DRIVE", "FILE_SHARING"],
      summary: String(parsed.summary || `Analyzed ${fileName}.`),
      reasoning: String(parsed.reasoning || "Classified by Dr. Joe AI."),
      documentCategory: String(parsed.documentCategory || "COMPANY"),
      linkedPropertyHint: parsed.linkedPropertyHint ? String(parsed.linkedPropertyHint) : null,
      extractedTextPreview: extracted.textContent.slice(0, 600),
      extractedRecords: finalRecords,
      extractedImages: extracted.extractedImages,
      recordCount: finalRecords.length,
    };
  } catch {
    return heuristicClassify(fileName, relativePath, extracted);
  }
}
