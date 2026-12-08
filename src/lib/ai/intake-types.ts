export type IntakeDestination =
  | "PROPERTIES"
  | "TENANTS"
  | "WEALTH_WEDNESDAY"
  | "EMAIL_CONTACTS"
  | "FINANCE"
  | "MAINTENANCE"
  | "TASKS"
  | "MEETINGS"
  | "SECTION8"
  | "COMPANY_DRIVE"
  | "FILE_SHARING"
  | "NEEDS_CLARIFICATION";

export interface DestinationOption {
  value: IntakeDestination;
  label: string;
  description: string;
  href: string;
}

export const INTAKE_DESTINATIONS: DestinationOption[] = [
  { value: "PROPERTIES", label: "Properties & Units", description: "Create property records & attach property docs", href: "/dashboard/properties" },
  { value: "TENANTS", label: "Tenants & Leases", description: "Add tenant profiles & store lease documents", href: "/dashboard/tenants" },
  { value: "WEALTH_WEDNESDAY", label: "Wealth Wednesday", description: "Create live broadcast episodes & teaching topics", href: "/dashboard/wealth-wednesday" },
  { value: "EMAIL_CONTACTS", label: "Email Campaigns (Contacts)", description: "Import contacts for direct & bulk email blasts", href: "/dashboard/campaigns" },
  { value: "FINANCE", label: "Finance & Ledger", description: "Log rent payments, HAP, or operating expenses", href: "/dashboard/finance" },
  { value: "MAINTENANCE", label: "Maintenance Work Orders", description: "Create repair requests & attach repair quotes", href: "/dashboard/maintenance" },
  { value: "TASKS", label: "Tasks & Workflows", description: "Create assignable staff action items", href: "/dashboard/tasks" },
  { value: "MEETINGS", label: "Meetings & Calendar", description: "Schedule meetings & save agendas", href: "/dashboard/meetings" },
  { value: "SECTION8", label: "Section 8 & Inspections", description: "Store voucher packets & HUD inspection files", href: "/dashboard/section8" },
  { value: "COMPANY_DRIVE", label: "Company Drive", description: "Archive official documents & contracts", href: "/dashboard/documents" },
  { value: "FILE_SHARING", label: "Staff File Sharing Vault", description: "Share files & notes with team members", href: "/dashboard/file-sharing" },
  { value: "NEEDS_CLARIFICATION", label: "Needs Your Input", description: "AI is unsure — tell AI where to place this", href: "/dashboard/ai-upload" },
];

export interface AnalyzedIntakeItem {
  id: string;
  stagingKey: string;
  fileName: string;
  relativePath: string;
  mimeType: string;
  sizeBytes: number;
  fileKind: "spreadsheet" | "pdf" | "word" | "text" | "image" | "other";
  destination: IntakeDestination;
  confidence: "HIGH" | "MEDIUM" | "LOW";
  needsClarification: boolean;
  clarificationQuestion: string | null;
  suggestedDestinations: IntakeDestination[];
  summary: string;
  reasoning: string;
  documentCategory: string;
  linkedPropertyHint: string | null;
  extractedTextPreview: string;
  extractedRecords: Array<Record<string, unknown>>;
  extractedImages?: Array<{ pageNumber: number; dataUrl: string; width: number; height: number }>;
  recordCount: number;
  isDuplicate?: boolean;
  duplicateReason?: string | null;
  duplicateAction?: "SKIP" | "OVERWRITE" | "KEEP_BOTH";
  selected: boolean;
}
