export const PROPERTY_IMAGE_PRESETS = [
  { label: "Brick Apartment Building", url: "/properties/emerald-oaks.jpg" },
  { label: "Classic Brick Townhomes", url: "/properties/capitol-view.jpg" },
  { label: "Suburban Colonial Duplex", url: "/properties/maplewood-duplex.jpg" },
  { label: "Modern Coastal Residences", url: "/properties/harbor-point.jpg" },
];

export function getPropertyImageUrl(property: {
  imageUrl?: string | null;
  name?: string;
  propertyType?: string;
}): string {
  if (property.imageUrl && property.imageUrl.trim()) {
    return property.imageUrl;
  }
  const n = (property.name || "").toLowerCase();
  if (n.includes("emerald")) return "/properties/emerald-oaks.jpg";
  if (n.includes("capitol") || property.propertyType === "TOWNHOUSE") return "/properties/capitol-view.jpg";
  if (n.includes("silver") || n.includes("duplex") || property.propertyType === "DUPLEX" || property.propertyType === "SINGLE_FAMILY") {
    return "/properties/maplewood-duplex.jpg";
  }
  if (n.includes("harbor") || property.propertyType === "MULTI_FAMILY") return "/properties/harbor-point.jpg";
  return "/properties/emerald-oaks.jpg";
}

export function getNextRentCollectionDate(now = new Date()): Date {
  // Rent is collected on the 1st of each month; if today is the 1st, today is collection day, else 1st of next month
  if (now.getDate() === 1) {
    return new Date(now.getFullYear(), now.getMonth(), 1);
  }
  return new Date(now.getFullYear(), now.getMonth() + 1, 1);
}
