export interface TutorialScene {
  id: string;
  title: string;
  caption: string;
  narration: string;
  badge: string;
  durationSec: number;
  visualKey:
    | "overview-kpis"
    | "ai-chat-voice"
    | "ai-plus-upload"
    | "ai-folder-sort"
    | "ai-duplicate-alert"
    | "property-dossier"
    | "property-pnl"
    | "costs-insurance"
    | "tenant-pdf-whatsapp"
    | "tenant-bulk-yearly"
    | "wealth-wednesday"
    | "csv-campaigns";
}

export interface TutorialLesson {
  id: string;
  number: number;
  title: string;
  duration: string;
  category: string;
  summary: string;
  href: string;
  actionLabel: string;
  scenes: TutorialScene[];
}

export interface GuidedTourStep {
  id: string;
  stepNumber: number;
  title: string;
  moduleName: string;
  href: string;
  description: string;
  tryItTip: string;
}

export interface ChecklistItem {
  id: string;
  title: string;
  description: string;
  href: string;
  matchPath: string;
}

export interface PageGuide {
  title: string;
  summary: string;
  tips: string[];
  lessonId: string;
}

export const TUTORIAL_LESSONS: TutorialLesson[] = [
  {
    id: "lesson-ai-assistant",
    number: 1,
    title: "Using Dr. Joe AI (Voice, Text & File Uploads)",
    duration: "1:15",
    category: "AI Core",
    summary: "Talk or type multi-step orders, attach PDFs/images with the + button, preview files, and import data automatically.",
    href: "/dashboard/ai",
    actionLabel: "Open AI Assistant",
    scenes: [
      {
        id: "s1-1",
        title: "Give Executive Orders by Voice or Text",
        caption: "Tap the Mic or type naturally — Dr. Joe AI chains multiple actions like checking overdue tenants, creating tasks, and drafting emails.",
        narration: "In Dr. Joe AI Assistant, you can type or tap the microphone to give executive commands. The AI connects directly to your live database to answer questions, assign staff tasks, and draft letters.",
        badge: "Multi-Step AI",
        durationSec: 7,
        visualKey: "ai-chat-voice",
      },
      {
        id: "s1-2",
        title: "Click + to Attach PDFs, Images & Folders",
        caption: "Files load into a preview box right above the text bar. Click any file to preview it, remove unwanted files with X, add your instructions, then press Send.",
        narration: "Click the plus button next to the message box to attach property PDFs, photos, or spreadsheets. You can tap any attached file to preview it before sending, type your instructions below, and press Enter.",
        badge: "Pre-Send Preview",
        durationSec: 8,
        visualKey: "ai-plus-upload",
      },
    ],
  },
  {
    id: "lesson-ai-upload",
    number: 2,
    title: "Upload with AI — Smart Folder Auto-Sorter",
    duration: "1:10",
    category: "Smart Intake",
    summary: "Drop entire folders with mixed PDFs, CSVs, Excel sheets, and photos. AI sorts every item and alerts you on duplicates.",
    href: "/dashboard/ai-upload",
    actionLabel: "Open Upload with AI",
    scenes: [
      {
        id: "s2-1",
        title: "Drop an Entire Folder & Let AI Sort Everything",
        caption: "AI reads PDFs (including embedded house photos), CSVs, Excel, and Word docs, routing Properties, Tenants, Wealth Wednesday topics, and Email lists automatically.",
        narration: "With Upload with AI, you can drop an entire mixed folder. The AI reads every document, extracts property details and photos, and sorts each file into its exact module.",
        badge: "Auto-Sorting",
        durationSec: 8,
        visualKey: "ai-folder-sort",
      },
      {
        id: "s2-2",
        title: "Duplicate Protection & AI Clarification",
        caption: "If a file or property already exists, AI pauses with a Duplicate Alert so you can choose Skip, Update Existing, or Keep Both — and asks when anything is unclear.",
        narration: "If the AI detects a duplicate property or file, it pauses and alerts you so you can choose to skip, update the existing record, or keep both. If a file is unclear, it asks you right in the chat.",
        badge: "Zero Duplicates",
        durationSec: 8,
        visualKey: "ai-duplicate-alert",
      },
    ],
  },
  {
    id: "lesson-properties",
    number: 3,
    title: "Properties, Exterior Photos & 1-Page P&L PDFs",
    duration: "1:05",
    category: "Portfolio",
    summary: "Click any property to inspect tenants, rent roll, open & past maintenance, and export an investor-ready P&L PDF.",
    href: "/dashboard/properties",
    actionLabel: "Open Properties",
    scenes: [
      {
        id: "s3-1",
        title: "Full Property Dossiers & Rent Roll",
        caption: "Every property card opens a complete dossier with exterior photos, units, Section 8 HAP splits, next rent collection date, and open vs. completed repairs.",
        narration: "Click any property card to open its full dossier. You immediately see the exterior photo, monthly rent roll, Section 8 voucher splits, what needs repair right now, and past completed maintenance.",
        badge: "Property Dossier",
        durationSec: 7,
        visualKey: "property-dossier",
      },
      {
        id: "s3-2",
        title: "Export 1-Page Property Profit & Loss (PDF)",
        caption: "Click 'Export Property P&L (PDF)' on any property to generate a clean CPA and investor statement showing Income minus Maintenance, Insurance & Custom Costs.",
        narration: "At the top of every property dossier, click Export Property P and L PDF to generate a branded one-page profit and loss statement ready to print or share with your CPA and partners.",
        badge: "Investor P&L",
        durationSec: 7,
        visualKey: "property-pnl",
      },
    ],
  },
  {
    id: "lesson-costs",
    number: 4,
    title: "Maintenance, Insurance & Custom Property Costs",
    duration: "1:00",
    category: "Operations",
    summary: "Dispatch repairmen on work orders AND log Insurance, Taxes, Utilities, or any custom property cost synced to NOI.",
    href: "/dashboard/maintenance",
    actionLabel: "Open Maintenance & Costs",
    scenes: [
      {
        id: "s4-1",
        title: "Track Maintenance, Insurance & Any Custom Cost",
        caption: "Switch to 'All Property Costs' and click 'Add Cost (Insurance / Other)' to log Insurance, Taxes, Utilities, or any custom category — auto-linked to Finance & NOI.",
        narration: "Under Maintenance and Costs, you can dispatch technicians on repair tickets and also track insurance, property taxes, utilities, or any custom cost category. Every entry updates your Finance NOI automatically and exports to CSV or Excel.",
        badge: "Linked to NOI",
        durationSec: 8,
        visualKey: "costs-insurance",
      },
    ],
  },
  {
    id: "lesson-tenants",
    number: 5,
    title: "Tenant Yearly Reports, Email & WhatsApp Sharing",
    duration: "1:10",
    category: "Tenants",
    summary: "Click any tenant to export Yearly PDF statements, Rent/Maintenance CSVs, email reports directly, or share via WhatsApp.",
    href: "/dashboard/tenants",
    actionLabel: "Open Tenants",
    scenes: [
      {
        id: "s5-1",
        title: "Export PDF Statements & Share on Email or WhatsApp",
        caption: "Inside any Tenant Dossier, pick a year (2026, 2025, All Time) to export Yearly Report PDF, Rent CSV, or click Email / Share via WhatsApp in 1 tap.",
        narration: "Click any tenant to open their dossier. Choose the report year to download their yearly PDF statement, rent ledger, or maintenance history, or share it directly via email or WhatsApp in one click.",
        badge: "Email + WhatsApp",
        durationSec: 8,
        visualKey: "tenant-pdf-whatsapp",
      },
      {
        id: "s5-2",
        title: "Batch-Send Yearly Reports to All Active Tenants",
        caption: "At year-end, click 'Send Yearly Reports to All' in the Tenants header to email every active tenant their individualized statement in one batch.",
        narration: "At the end of the year, click Send Yearly Reports to All to automatically email every active tenant their own personalized rent and maintenance statement, logged in your audit trail.",
        badge: "1-Click Year-End",
        durationSec: 7,
        visualKey: "tenant-bulk-yearly",
      },
    ],
  },
  {
    id: "lesson-growth",
    number: 6,
    title: "Overview KPIs, Wealth Wednesday & Bulk CSV Email",
    duration: "1:15",
    category: "Growth",
    summary: "Click every KPI card, open AI-prepared Wealth Wednesday speaker guides, and import CSV contacts for bulk email blasts.",
    href: "/dashboard/campaigns",
    actionLabel: "Open Email Campaigns",
    scenes: [
      {
        id: "s6-1",
        title: "Clickable Executive Dashboard & Wealth Wednesday Guides",
        caption: "Every KPI card on Overview opens a live breakdown. In Wealth Wednesday, click any upcoming episode for an AI-prepared speaker & teaching sheet.",
        narration: "On the Executive Overview, every single KPI card is clickable for instant drill-down. In Wealth Wednesday, click any episode to open your full AI-prepared speaker guide ready for YouTube and Facebook Live.",
        badge: "Executive Control",
        durationSec: 7,
        visualKey: "wealth-wednesday",
      },
      {
        id: "s6-2",
        title: "Import CSV Contacts & Launch Direct or Bulk Emails",
        caption: "In Email Campaigns, upload any CSV contact list, filter by group, check recipients, and send Direct Emails or Bulk Campaigns straight from the dashboard.",
        narration: "In Email Campaigns, click Import CSV Contacts to upload your full email list. You can export contacts anytime, send direct one-to-one emails, or launch bulk campaigns to any group.",
        badge: "Bulk Messaging",
        durationSec: 7,
        visualKey: "csv-campaigns",
      },
    ],
  },
];

export const GUIDED_TOUR_STEPS: GuidedTourStep[] = [
  {
    id: "tour-overview",
    stepNumber: 1,
    title: "Executive Overview Dashboard",
    moduleName: "Overview",
    href: "/dashboard",
    description: "Your real-time command center showing Net Operating Income, Occupancy, Section 8 HAP, Overdue Rent, and Open Repairs. Every card and row is clickable.",
    tryItTip: "Click any KPI card (like Net Operating Income or Open Maintenance) to inspect its live breakdown.",
  },
  {
    id: "tour-ai",
    stepNumber: 2,
    title: "Dr. Joe AI Assistant (Voice, Text & + Upload)",
    moduleName: "AI Assistant",
    href: "/dashboard/ai",
    description: "Speak or type multi-step executive orders. Click the + button in the text bar to attach property PDFs, photos, or spreadsheets, preview them, and tell the AI what to do.",
    tryItTip: "Try clicking + to attach a PDF, tap the chip to preview it, then tell the AI 'Import this into Properties'.",
  },
  {
    id: "tour-upload",
    stepNumber: 3,
    title: "Upload with AI (Smart Folder Sorter)",
    moduleName: "Upload with AI",
    href: "/dashboard/ai-upload",
    description: "Drop an entire folder containing mixed properties, tenants, Wealth Wednesday topics, and CSVs. The AI sorts every file, detects duplicates, and asks if anything is unclear.",
    tryItTip: "Use 'Select Entire Folder' or drag-and-drop multiple files at once.",
  },
  {
    id: "tour-properties",
    stepNumber: 4,
    title: "Properties & 1-Page P&L PDFs",
    moduleName: "Properties",
    href: "/dashboard/properties",
    description: "View all properties with exterior photos, unit rent rolls, Section 8 splits, open vs. past maintenance, and export a 1-page Property Profit & Loss PDF.",
    tryItTip: "Click any property card, then click 'Export Property P&L (PDF)' in the top right.",
  },
  {
    id: "tour-tenants",
    stepNumber: 5,
    title: "Tenants, Yearly PDF Reports & WhatsApp",
    moduleName: "Tenants",
    href: "/dashboard/tenants",
    description: "Click any tenant to open their full dossier, export Yearly Reports (PDF/CSV), email statements directly, or share summaries via WhatsApp in 1 click.",
    tryItTip: "Click any tenant row to see the green Export & Share Tenant Reports bar.",
  },
  {
    id: "tour-costs",
    stepNumber: 6,
    title: "Maintenance, Insurance & Custom Costs",
    moduleName: "Maintenance & Costs",
    href: "/dashboard/maintenance",
    description: "Dispatch repair technicians on work orders and log Insurance, Property Taxes, Utilities, or any custom cost — all synced directly to Finance & NOI.",
    tryItTip: "Click 'Add Cost (Insurance / Other)' to log an insurance policy or custom expense.",
  },
  {
    id: "tour-campaigns",
    stepNumber: 7,
    title: "Email Campaigns & CSV Contact Directory",
    moduleName: "Email Campaigns",
    href: "/dashboard/campaigns",
    description: "Import or export CSV email lists, search all company contacts, send direct emails, or launch bulk campaigns to Investors, Tenants, or Wealth Leads.",
    tryItTip: "Click 'Import CSV Contacts' or switch to 'All Email Contacts' to select recipients.",
  },
  {
    id: "tour-wealth",
    stepNumber: 8,
    title: "Wealth Wednesday & Reports Preview",
    moduleName: "Wealth Wednesday",
    href: "/dashboard/wealth-wednesday",
    description: "Manage upcoming Wednesday YouTube & Facebook Live topics with AI-generated speaker guides, and preview live financial reports in-app under Reports.",
    tryItTip: "Click any episode card in Wealth Wednesday to open Dr. Joe's full speaker guide.",
  },
];

export const SETUP_CHECKLIST: ChecklistItem[] = [
  {
    id: "chk-ai",
    title: "Ask Dr. Joe AI a question or attach a file with +",
    description: "Test voice, text, or pre-send file previews in AI Assistant.",
    href: "/dashboard/ai",
    matchPath: "/dashboard/ai",
  },
  {
    id: "chk-upload",
    title: "Explore Upload with AI (Smart Folder Sorter)",
    description: "See how mixed folders, PDFs, and duplicate alerts work.",
    href: "/dashboard/ai-upload",
    matchPath: "/dashboard/ai-upload",
  },
  {
    id: "chk-properties",
    title: "Open a Property Dossier & P&L PDF",
    description: "Inspect rent roll, maintenance history, and export P&L.",
    href: "/dashboard/properties",
    matchPath: "/dashboard/properties",
  },
  {
    id: "chk-tenants",
    title: "Open a Tenant Dossier & Yearly Report",
    description: "Preview Yearly PDF, Email Report, or Share via WhatsApp.",
    href: "/dashboard/tenants",
    matchPath: "/dashboard/tenants",
  },
  {
    id: "chk-costs",
    title: "Check Maintenance, Insurance & Custom Costs",
    description: "View work orders or add an Insurance / custom property cost.",
    href: "/dashboard/maintenance",
    matchPath: "/dashboard/maintenance",
  },
  {
    id: "chk-campaigns",
    title: "Explore Bulk Email Campaigns & CSV Contacts",
    description: "Import CSV lists or launch a direct/bulk email.",
    href: "/dashboard/campaigns",
    matchPath: "/dashboard/campaigns",
  },
];

export const PAGE_GUIDES: Record<string, PageGuide> = {
  "/dashboard": {
    title: "Executive Overview",
    summary: "Every KPI card and activity row here is clickable for instant drill-down.",
    tips: [
      "Click Net Operating Income or Overdue Rent to see itemized breakdowns",
      "Use Upload with AI in the top bar anytime to auto-sort folders & PDFs",
    ],
    lessonId: "lesson-growth",
  },
  "/dashboard/ai": {
    title: "Dr. Joe AI Assistant",
    summary: "Speak, type multi-step orders, or click + to attach PDFs, photos, and spreadsheets.",
    tips: [
      "Click + to stage files above the text box — tap any file to preview before sending",
      "Your draft text and chat history stay saved even when you switch to another page",
    ],
    lessonId: "lesson-ai-assistant",
  },
  "/dashboard/ai-upload": {
    title: "Upload with AI — Smart Folder Sorter",
    summary: "Drop entire folders or mixed files and let AI sort them into the right tabs.",
    tips: [
      "AI extracts embedded photos & unit details directly from Property PDFs",
      "Duplicates are flagged automatically with Skip, Update Existing, or Keep Both options",
    ],
    lessonId: "lesson-ai-upload",
  },
  "/dashboard/properties": {
    title: "Property Portfolio",
    summary: "Click any property card to open its full dossier, rent roll, repairs, and P&L PDF.",
    tips: [
      "Click 'Export Property P&L (PDF)' inside any property for an investor-ready statement",
      "New properties can be added manually or imported from a PDF using AI Assistant",
    ],
    lessonId: "lesson-properties",
  },
  "/dashboard/tenants": {
    title: "Tenants & Yearly Reports",
    summary: "Click any tenant row to inspect balances, complaints, and export or share reports.",
    tips: [
      "Inside any Tenant Dossier, export Yearly PDF, Rent CSV, or share via Email / WhatsApp",
      "Use 'Send Yearly Reports to All' at year-end to email every active tenant at once",
    ],
    lessonId: "lesson-tenants",
  },
  "/dashboard/maintenance": {
    title: "Maintenance & Property Costs",
    summary: "Manage repair work orders AND track Insurance, Taxes, Utilities, or custom costs.",
    tips: [
      "Click any work order to dispatch an internal technician or outside contractor",
      "Click 'Add Cost (Insurance / Other)' to log expenses synced straight to Finance & NOI",
    ],
    lessonId: "lesson-costs",
  },
  "/dashboard/campaigns": {
    title: "Email Campaigns & Contacts",
    summary: "Upload CSV contact lists, manage all emails, and send direct or bulk campaigns.",
    tips: [
      "Click 'Import CSV Contacts' to upload email lists or download the sample CSV template",
      "Check multiple contacts in All Email Contacts to send a targeted bulk email",
    ],
    lessonId: "lesson-growth",
  },
  "/dashboard/wealth-wednesday": {
    title: "Wealth Wednesday Live Hub",
    summary: "Plan upcoming YouTube & Facebook Live episodes with AI-prepared speaker guides.",
    tips: [
      "Click the Next Episode Spotlight or any topic card to open Dr. Joe's full Speaker Sheet",
    ],
    lessonId: "lesson-growth",
  },
  "/dashboard/reports": {
    title: "Reports & Business Intelligence",
    summary: "Preview live financial, Section 8, and overdue reports in-app before downloading.",
    tips: [
      "Click 'Preview Report' on any card to inspect KPIs and filter rows without downloading",
    ],
    lessonId: "lesson-properties",
  },
  "/dashboard/meetings": {
    title: "Meetings & Rooms",
    summary: "Click any meeting card to see attendees, edit agenda notes, or launch the room.",
    tips: [
      "Use 'Copy Room Link' or 'Launch Meeting Room' inside any meeting's detail modal",
    ],
    lessonId: "lesson-growth",
  },
  "/dashboard/calendar": {
    title: "Internal Company Calendar",
    summary: "Click any Section 8 inspection, meeting, or lease renewal to view full details.",
    tips: [
      "Use the category filter pills at the top to isolate Inspections, Meetings, or Leases",
    ],
    lessonId: "lesson-growth",
  },
  "/dashboard/tasks": {
    title: "Task & Workflow Management",
    summary: "Click any task row to edit instructions, change priority, or mark it completed.",
    tips: [
      "You can also assign or complete tasks by speaking to Dr. Joe AI Assistant",
    ],
    lessonId: "lesson-ai-assistant",
  },
};
