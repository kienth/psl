import { CoopData } from "@/types/coop";
import { DEFAULT_COOP_DATA } from "@/lib/seed-data";

const STORAGE_KEY = "psl_coop_mvp_data_v1";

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

/**
 * Pull full CoopData from a deployed Google Apps Script Web App.
 * Uses a simple GET request with no custom headers to avoid CORS preflight.
 */
export async function pullFromAppsScript(url: string): Promise<CoopData> {
  const cleanUrl = url.trim();
  if (!cleanUrl) throw new Error("Apps Script Web App URL is empty.");

  const sep = cleanUrl.includes("?") ? "&" : "?";
  const res = await fetch(`${cleanUrl}${sep}action=getAll`, {
    method: "GET",
    redirect: "follow",
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: Failed to fetch from Apps Script.`);
  }

  const json = await res.json();
  if (json.error) {
    throw new Error(json.error);
  }

  return {
    settings: {
      ...DEFAULT_COOP_DATA.settings,
      ...(json.settings ?? {}),
      appsScriptUrl: cleanUrl,
    },
    members: Array.isArray(json.members) ? json.members : [],
    shares: Array.isArray(json.shares) ? json.shares : [],
    loans: Array.isArray(json.loans) ? json.loans : [],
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

  const res = await fetch(cleanUrl, {
    method: "POST",
    headers: {
      "Content-Type": "text/plain;charset=utf-8",
    },
    redirect: "follow",
    body: JSON.stringify({
      action: "syncAll",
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
