export interface PropertyInventoryPhoto {
  id: string;
  label: string;
  dataUrl: string;
  uploadedAt: string;
}

export interface ParsedPropertyInventory {
  plainNotes: string;
  facilities: string[];
  inventoryPhotos: PropertyInventoryPhoto[];
}

export const FACILITY_GROUPS: Array<{ group: string; items: string[] }> = [
  {
    group: "Facilities & Amenities",
    items: [
      "Gym",
      "Swimming Pool",
      "Parking / Garage",
      "Laundry Room",
      "Backyard / Patio",
      "Security System",
      "Central AC & Heating",
      "High-Speed Wi-Fi",
      "Balcony",
      "Elevator",
    ],
  },
  {
    group: "Appliances & Kitchen",
    items: [
      "Refrigerator",
      "Stove / Oven",
      "Microwave",
      "Dishwasher",
      "Washer & Dryer",
      "Kitchen Utensils",
      "Coffee Maker",
      "Water Heater",
    ],
  },
  {
    group: "Furniture & Move-In Items",
    items: [
      "Beds",
      "Sofa / Couch",
      "Dining Table",
      "Chairs",
      "Wardrobe / Closet",
      "TV & Stand",
      "Study Desk",
      "Curtains / Blinds",
    ],
  },
];

const MARKER_START = "\n<!--DRJOE_INVENTORY_JSON:";
const MARKER_END = ":DRJOE_INVENTORY_JSON-->";

export function encodePropertyNotes(data: ParsedPropertyInventory): string | null {
  const cleanNotes = (data.plainNotes || "").trim();
  const hasMeta = data.facilities.length > 0 || data.inventoryPhotos.length > 0;
  if (!hasMeta) return cleanNotes || null;
  const payload = JSON.stringify({
    facilities: data.facilities,
    inventoryPhotos: data.inventoryPhotos,
  });
  return `${cleanNotes}${MARKER_START}${payload}${MARKER_END}`;
}

export function parsePropertyNotes(raw: string | null | undefined): ParsedPropertyInventory {
  if (!raw) return { plainNotes: "", facilities: [], inventoryPhotos: [] };
  const startIdx = raw.indexOf(MARKER_START);
  const endIdx = raw.indexOf(MARKER_END);
  if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) {
    return { plainNotes: raw.trim(), facilities: [], inventoryPhotos: [] };
  }
  const plainNotes = raw.slice(0, startIdx).trim();
  const jsonStr = raw.slice(startIdx + MARKER_START.length, endIdx);
  try {
    const parsed = JSON.parse(jsonStr);
    return {
      plainNotes,
      facilities: Array.isArray(parsed.facilities) ? parsed.facilities : [],
      inventoryPhotos: Array.isArray(parsed.inventoryPhotos) ? parsed.inventoryPhotos : [],
    };
  } catch {
    return { plainNotes, facilities: [], inventoryPhotos: [] };
  }
}

export async function compressPropertyPhotoToDataUrl(file: File, maxDim = 1100, quality = 0.78): Promise<string> {
  const objUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = objUrl;
    });
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable");
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL("image/jpeg", quality);
  } finally {
    URL.revokeObjectURL(objUrl);
  }
}
