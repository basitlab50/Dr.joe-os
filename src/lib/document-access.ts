import bcrypt from "bcryptjs";
import { AuthenticatedUser } from "./auth";

export interface ShareableItem {
  visibility: string;
  sharedWithIds: string[];
  createdById?: string;
  uploadedById?: string;
}

export function canAccessSharedItem(user: AuthenticatedUser, item: ShareableItem): boolean {
  const ownerId = item.createdById || item.uploadedById;
  if (ownerId && ownerId === user.id) return true;
  if (item.visibility === "ALL_STAFF") return true;
  if (item.visibility === "ONLY_ME") {
    return ownerId === user.id;
  }
  if (item.visibility === "SPECIFIC_STAFF") {
    return item.sharedWithIds.includes(user.id) || user.roleSlug === "owner";
  }
  return false;
}

export async function hashOptionalPassword(password?: string | null): Promise<string | null> {
  const trimmed = (password || "").trim();
  if (!trimmed) return null;
  return bcrypt.hash(trimmed, 8);
}

export async function verifyItemPassword(password: string, hash?: string | null): Promise<boolean> {
  if (!hash) return true;
  if (!password) return false;
  return bcrypt.compare(password, hash);
}
