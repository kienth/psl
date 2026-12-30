import { CoopData } from "@/types/coop";
import { DEFAULT_COOP_DATA } from "@/lib/seed-data";

export const STORAGE_KEY = "psl_coop_mvp_data_v1";

export function loadLocalData(): CoopData {
  if (typeof window === "undefined") return DEFAULT_COOP_DATA;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_COOP_DATA;
    const parsed = JSON.parse(raw) as Partial<CoopData>;
    return {
      settings: {
        ...DEFAULT_COOP_DATA.settings,
        ...(parsed.settings ?? {}),
        appsScriptUrl:
          parsed.settings?.appsScriptUrl?.trim() ||
          DEFAULT_COOP_DATA.settings.appsScriptUrl,
      },
      members: Array.isArray(parsed.members)
        ? parsed.members
        : DEFAULT_COOP_DATA.members,
      shares: Array.isArray(parsed.shares)
        ? parsed.shares
        : DEFAULT_COOP_DATA.shares,
      loans: Array.isArray(parsed.loans)
        ? parsed.loans
        : DEFAULT_COOP_DATA.loans,
      lastSyncedAt: parsed.lastSyncedAt,
    };
  } catch {
    return DEFAULT_COOP_DATA;
  }
}

export function saveLocalData(data: CoopData): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore quota errors
  }
}

export function resetLocalData(): CoopData {
  if (typeof window !== "undefined") {
    window.localStorage.removeItem(STORAGE_KEY);
  }
  return DEFAULT_COOP_DATA;
}

function toYmd(val: unknown): string {
  if (!val) return "";
  const str = String(val).trim();
  // Plain calendar date (what the app writes) — keep as-is.
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  // Google Sheets converts date-like text into real Date cells, which Apps Script
  // serializes as UTC ISO timestamps (e.g. 2026-01-30T16:00:00.000Z for Jan 31 in
  // Manila). Parse it and read LOCAL calendar parts so the day doesn't shift.
  const d = new Date(str);
  if (Number.isNaN(d.getTime())) {
    return /^\d{4}-\d{2}-\d{2}/.test(str) ? str.slice(0, 10) : str;
  }
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Pull full CoopData from a deployed Google Apps Script Web App.
 * Uses a simple GET request with no custom headers to avoid CORS preflight.
 */
export async function pullFromAppsScript(url: string): Promise<CoopData> {
  const cleanUrl = url.trim();
  if (!cleanUrl) throw new Error("Apps Script Web App URL is empty.");

  const sep = cleanUrl.includes("?") ? "&" : "?";
  const res = await fetch(`${cleanUrl}${sep}action=getAll&_t=${Date.now()}`, {
    method: "GET",
    redirect: "follow",
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: Failed to fetch from Apps Script.`);
  }

  const json = await res.json();
  if (json.error) {
    throw new Error(json.error);
  }

  const members = Array.isArray(json.members)
    ? json.members.map((m: Record<string, unknown>) => {
        const parsedMonthly = Number(m.monthlyShares);
        const monthlyShares =
          Number.isFinite(parsedMonthly) && parsedMonthly > 0
            ? Math.floor(parsedMonthly)
            : undefined;
        return {
          id: String(m.id ?? ""),
          name: String(m.name ?? ""),
          email: String(m.email ?? ""),
          phone: String(m.phone ?? ""),
          joinedDate: toYmd(m.joinedDate),
          status:
            m.status === "inactive"
              ? ("inactive" as const)
              : ("active" as const),
          isAdmin:
            m.isAdmin === true ||
            String(m.isAdmin || "").trim().toLowerCase() === "true",
          ...(monthlyShares !== undefined ? { monthlyShares } : {}),
        };
      })
    : [];

  const shares = Array.isArray(json.shares)
    ? json.shares.map((s: Record<string, unknown>) => ({
        id: String(s.id ?? ""),
        memberId: String(s.memberId ?? ""),
        type: s.type === "out" ? ("out" as const) : ("in" as const),
        shares: Number(s.shares) || 0,
        unitValue: Number(s.unitValue) || 0,
        date: toYmd(s.date),
        notes: String(s.notes ?? ""),
        status: (["pending", "approved", "rejected"].includes(String(s.status))
          ? String(s.status)
          : "approved") as "pending" | "approved" | "rejected",
        attachmentUrl: s.attachmentUrl ? String(s.attachmentUrl) : undefined,
        attachmentName: s.attachmentName ? String(s.attachmentName) : undefined,
      }))
    : [];

  const loans = Array.isArray(json.loans)
    ? json.loans.map((l: Record<string, unknown>) => ({
        id: String(l.id ?? ""),
        memberId: String(l.memberId ?? ""),
        type:
          l.type === "repayment"
            ? ("repayment" as const)
            : l.type === "interest"
            ? ("interest" as const)
            : ("loan" as const),
        amount: Number(l.amount) || 0,
        status: (["pending", "approved", "rejected", "paid"].includes(String(l.status))
          ? String(l.status)
          : "pending") as "pending" | "approved" | "rejected" | "paid",
        date: toYmd(l.date),
        dueDate: l.dueDate ? toYmd(l.dueDate) : undefined,
        purpose: String(l.purpose ?? ""),
        adminFeeNote: l.adminFeeNote ? String(l.adminFeeNote) : undefined,
        attachmentUrl: l.attachmentUrl ? String(l.attachmentUrl) : undefined,
        attachmentName: l.attachmentName ? String(l.attachmentName) : undefined,
      }))
    : [];

  return {
    settings: {
      ...DEFAULT_COOP_DATA.settings,
      ...(json.settings ?? {}),
      appsScriptUrl: cleanUrl,
    },
    members,
    shares,
    loans,
    lastSyncedAt: new Date().toISOString(),
  };
}

/**
 * Push full CoopData to a deployed Google Apps Script Web App.
 * Uses Content-Type: text/plain;charset=utf-8 so browsers treat it as a
 * simple CORS request (Google Apps Script does not answer OPTIONS preflight).
 */
export async function pushToAppsScript(
  url: string,
  data: CoopData
): Promise<void> {
  const cleanUrl = url.trim();
  if (!cleanUrl) throw new Error("Apps Script Web App URL is empty.");

  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
  const frontendUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}${basePath}`
      : "";

  const res = await fetch(cleanUrl, {
    method: "POST",
    headers: {
      "Content-Type": "text/plain;charset=utf-8",
    },
    redirect: "follow",
    body: JSON.stringify({
      action: "syncAll",
      webAppUrl: cleanUrl,
      frontendUrl,
      payload: data,
    }),
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: Failed to sync to Apps Script.`);
  }

  const json = await res.json();
  if (json.error) {
    throw new Error(json.error);
  }
}

/**
 * Resize and compress an image File on the client before uploading to Google Drive.
 */
export async function compressImageFile(
  file: File,
  maxDimension = 1280,
  quality = 0.8
): Promise<{ base64Data: string; dataUrl: string; mimeType: string; fileName: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image file."));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas not supported in this browser."));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const mimeType = "image/jpeg";
        const dataUrl = canvas.toDataURL(mimeType, quality);
        const base64Data = dataUrl.split(",")[1] || "";
        const baseName = file.name.replace(/\.[^.]+$/, "") || "receipt";
        resolve({
          base64Data,
          dataUrl,
          mimeType,
          fileName: `${baseName}.jpg`,
        });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Upload an image attachment to Google Drive via the deployed Apps Script Web App.
 * Falls back to a compressed local data URL when running in Local Demo mode.
 */
export async function uploadAttachmentToDrive(
  appsScriptUrl: string,
  file: File,
  memberName: string
): Promise<{ url: string; fileName: string; storage: "gdrive" | "local" }> {
  const compressed = await compressImageFile(file);
  const cleanUrl = appsScriptUrl.trim();

  if (!cleanUrl) {
    return {
      url: compressed.dataUrl,
      fileName: compressed.fileName,
      storage: "local",
    };
  }

  const res = await fetch(cleanUrl, {
    method: "POST",
    headers: {
      "Content-Type": "text/plain;charset=utf-8",
    },
    redirect: "follow",
    body: JSON.stringify({
      action: "uploadAttachment",
      fileName: compressed.fileName,
      mimeType: compressed.mimeType,
      base64Data: compressed.base64Data,
      memberName,
    }),
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: Failed to upload attachment to Google Drive.`);
  }

  const json = await res.json();
  if (json.error) {
    throw new Error(json.error);
  }

  return {
    url: String(json.url),
    fileName: String(json.fileName || compressed.fileName),
    storage: "gdrive",
  };
}

export interface RequestPinResponse {
  status: "ok";
  expiresInSeconds: number;
  cooldownSeconds: number;
  maskedEmail: string;
}

export interface VerifyPinResponse {
  status: "ok";
  memberId: string;
  email: string;
}

/**
 * Ask the deployed Google Apps Script Web App to email a 6-digit verification PIN
 * to the member's assigned email address.
 */
export async function requestMemberPinFromAppsScript(
  appsScriptUrl: string,
  email: string
): Promise<RequestPinResponse> {
  const cleanUrl = appsScriptUrl.trim();
  if (!cleanUrl) {
    throw new Error("Google Apps Script Web App URL is not configured.");
  }

  const res = await fetch(cleanUrl, {
    method: "POST",
    headers: {
      "Content-Type": "text/plain;charset=utf-8",
    },
    redirect: "follow",
    body: JSON.stringify({
      action: "requestMemberPin",
      email: email.trim().toLowerCase(),
    }),
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: Failed to send verification PIN.`);
  }

  const json = await res.json();
  if (json.error) {
    const err = new Error(String(json.error)) as Error & {
      retryAfterSeconds?: number;
    };
    if (typeof json.retryAfterSeconds === "number") {
      err.retryAfterSeconds = json.retryAfterSeconds;
    }
    throw err;
  }

  return {
    status: "ok",
    expiresInSeconds: Number(json.expiresInSeconds) || 600,
    cooldownSeconds: Number(json.cooldownSeconds) || 45,
    maskedEmail: String(json.maskedEmail || email),
  };
}

/**
 * Verify the 6-digit PIN entered by the member via the deployed Apps Script Web App.
 */
export async function verifyMemberPinWithAppsScript(
  appsScriptUrl: string,
  email: string,
  pin: string
): Promise<VerifyPinResponse> {
  const cleanUrl = appsScriptUrl.trim();
  if (!cleanUrl) {
    throw new Error("Google Apps Script Web App URL is not configured.");
  }

  const res = await fetch(cleanUrl, {
    method: "POST",
    headers: {
      "Content-Type": "text/plain;charset=utf-8",
    },
    redirect: "follow",
    body: JSON.stringify({
      action: "verifyMemberPin",
      email: email.trim().toLowerCase(),
      pin: pin.replace(/\D/g, ""),
    }),
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: Failed to verify PIN code.`);
  }

  const json = await res.json();
  if (json.error) {
    throw new Error(String(json.error));
  }

  return {
    status: "ok",
    memberId: String(json.memberId),
    email: String(json.email || email).trim().toLowerCase(),
  };
}
