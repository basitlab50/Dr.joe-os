export const ALL_PERMISSIONS = [
  "dashboard:read",
  "ai:use",
  "ai:execute",
  "properties:read",
  "properties:write",
  "properties:delete",
  "tenants:read",
  "tenants:write",
  "tenants:delete",
  "section8:read",
  "section8:write",
  "staff:read",
  "staff:write",
  "roles:manage",
  "maintenance:read",
  "maintenance:write",
  "maintenance:assign",
  "finance:read",
  "finance:write",
  "finance:export",
  "documents:read",
  "documents:write",
  "documents:confidential",
  "tasks:read",
  "tasks:write",
  "reports:read",
  "reports:export",
  "settings:read",
  "settings:write",
  "audit:read",
  "meetings:read",
  "calendar:read",
  "messages:read",
  "campaigns:read",
  "automations:read",
] as const;

export type Permission = (typeof ALL_PERMISSIONS)[number];

export interface RoleTemplate {
  slug: string;
  name: string;
  description: string;
  permissions: Permission[];
}

export const SYSTEM_ROLES: RoleTemplate[] = [
  {
    slug: "owner",
    name: "Owner / Super Administrator",
    description: "Unrestricted executive control across all modules, financials, staff, and AI operations.",
    permissions: [...ALL_PERMISSIONS],
  },
  {
    slug: "administrator",
    name: "Administrator",
    description: "Broad operational and administrative authority across departments and settings.",
    permissions: ALL_PERMISSIONS.filter((p) => p !== "roles:manage"),
  },
  {
    slug: "property_manager",
    name: "Property Manager",
    description: "Manages assigned properties, units, tenants, leases, Section 8 records, and maintenance.",
    permissions: [
      "dashboard:read",
      "ai:use",
      "properties:read",
      "properties:write",
      "tenants:read",
      "tenants:write",
      "section8:read",
      "section8:write",
      "maintenance:read",
      "maintenance:write",
      "maintenance:assign",
      "documents:read",
      "documents:write",
      "tasks:read",
      "tasks:write",
      "reports:read",
      "calendar:read",
      "meetings:read",
      "messages:read",
    ],
  },
  {
    slug: "finance_manager",
    name: "Finance Manager",
    description: "Full access to financial ledger, Section 8 payments, rent tracking, and reporting exports.",
    permissions: [
      "dashboard:read",
      "ai:use",
      "properties:read",
      "tenants:read",
      "section8:read",
      "finance:read",
      "finance:write",
      "finance:export",
      "documents:read",
      "documents:write",
      "documents:confidential",
      "tasks:read",
      "tasks:write",
      "reports:read",
      "reports:export",
      "messages:read",
    ],
  },
  {
    slug: "maintenance_manager",
    name: "Maintenance Manager",
    description: "Oversees maintenance requests, contractors, repair schedules, and technician assignments.",
    permissions: [
      "dashboard:read",
      "ai:use",
      "properties:read",
      "tenants:read",
      "maintenance:read",
      "maintenance:write",
      "maintenance:assign",
      "documents:read",
      "documents:write",
      "tasks:read",
      "tasks:write",
      "calendar:read",
      "messages:read",
    ],
  },
  {
    slug: "maintenance_technician",
    name: "Maintenance Technician",
    description: "Views and updates assigned maintenance jobs, uploads completion notes and costs.",
    permissions: [
      "maintenance:read",
      "maintenance:write",
      "documents:read",
      "documents:write",
      "tasks:read",
      "tasks:write",
      "calendar:read",
      "messages:read",
    ],
  },
  {
    slug: "marketing_manager",
    name: "Marketing Manager",
    description: "Manages email campaigns, contact segments, property listings, and marketing analytics.",
    permissions: [
      "dashboard:read",
      "ai:use",
      "properties:read",
      "documents:read",
      "documents:write",
      "tasks:read",
      "tasks:write",
      "campaigns:read",
      "reports:read",
      "calendar:read",
      "meetings:read",
      "messages:read",
    ],
  },
  {
    slug: "marketing_staff",
    name: "Marketing Staff",
    description: "Drafts email campaigns, manages approved contact lists, and completes marketing tasks.",
    permissions: [
      "properties:read",
      "documents:read",
      "tasks:read",
      "tasks:write",
      "campaigns:read",
      "messages:read",
    ],
  },
  {
    slug: "general_staff",
    name: "General Staff",
    description: "Standard workspace access for assigned tasks, calendar, internal messaging, and shared files.",
    permissions: [
      "documents:read",
      "tasks:read",
      "tasks:write",
      "calendar:read",
      "messages:read",
    ],
  },
];

export function hasPermission(userPermissions: string[], required: Permission): boolean {
  return userPermissions.includes(required);
}

export function canAccessProperty(
  roleSlug: string,
  assignedPropertyIds: string[],
  propertyId: string
): boolean {
  if (roleSlug === "owner" || roleSlug === "administrator" || roleSlug === "finance_manager") {
    return true;
  }
  if (assignedPropertyIds.length === 0) {
    return true;
  }
  return assignedPropertyIds.includes(propertyId);
}
