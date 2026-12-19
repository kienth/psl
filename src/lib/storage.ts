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

function toYmd(val: unknown): string {
  if (!val) return "";
  const str = String(val);
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.slice(0, 10);
  const d = new Date(str);
  if (Number.isNaN(d.getTime())) return str;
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
    ? json.members.map((m: Record<string, unknown>) => ({
        id: String(m.id ?? ""),
        memberCode: String(m.memberCode ?? ""),
        name: String(m.name ?? ""),
        email: String(m.email ?? ""),
        phone: String(m.phone ?? ""),
        joinedDate: toYmd(m.joinedDate),
        status: m.status === "inactive" ? ("inactive" as const) : ("active" as const),
      }))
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
      }))
    : [];

  const loans = Array.isArray(json.loans)
    ? json.loans.map((l: Record<string, unknown>) => ({
        id: String(l.id ?? ""),
        memberId: String(l.memberId ?? ""),
        type: l.type === "repayment" ? ("repayment" as const) : ("loan" as const),
        amount: Number(l.amount) || 0,
        status: (["pending", "approved", "rejected", "paid"].includes(String(l.status))
          ? String(l.status)
          : "pending") as "pending" | "approved" | "rejected" | "paid",
        date: toYmd(l.date),
        dueDate: l.dueDate ? toYmd(l.dueDate) : undefined,
        purpose: String(l.purpose ?? ""),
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
