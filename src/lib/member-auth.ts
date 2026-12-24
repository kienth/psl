import { CoopData, Member } from "@/types/coop";
import {
  pullFromAppsScript,
  requestMemberPinFromAppsScript,
  verifyMemberPinWithAppsScript,
} from "@/lib/storage";

// Bumped key so prior email-only sessions must re-verify with a PIN
export const MEMBER_AUTH_SESSION_KEY = "psl_coop_member_verified_session_v2";
const LEGACY_MEMBER_AUTH_KEY = "psl_coop_member_auth_email";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return EMAIL_PATTERN.test(normalizeEmail(email));
}

export function maskEmailAddress(email: string): string {
  const normalized = normalizeEmail(email);
  const [local, domain] = normalized.split("@");
  if (!local || !domain) return normalized;
  const visible =
    local.length <= 2
      ? `${local[0]}*`
      : `${local[0]}${"*".repeat(Math.min(4, Math.max(2, local.length - 2)))}${
          local[local.length - 1]
        }`;
  return `${visible}@${domain}`;
}

export interface MemberAuthSession {
  email: string;
  memberId: string;
  verifiedAt: number;
  rememberDevice?: boolean;
}

function parseSavedSession(raw: string | null): MemberAuthSession | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<MemberAuthSession>;
    if (!parsed.email || !parsed.memberId || !parsed.verifiedAt) return null;
    return {
      email: normalizeEmail(parsed.email),
      memberId: String(parsed.memberId),
      verifiedAt: Number(parsed.verifiedAt),
      rememberDevice: Boolean(parsed.rememberDevice),
    };
  } catch {
    return null;
  }
}

export function getSavedMemberSession(): MemberAuthSession | null {
  if (typeof window === "undefined") return null;
  try {
    // Clean up legacy unverified email-only key
    window.sessionStorage.removeItem(LEGACY_MEMBER_AUTH_KEY);
    const persistent = parseSavedSession(
      window.localStorage.getItem(MEMBER_AUTH_SESSION_KEY)
    );
    if (persistent) return persistent;
    return parseSavedSession(
      window.sessionStorage.getItem(MEMBER_AUTH_SESSION_KEY)
    );
  } catch {
    return null;
  }
}

export function saveMemberSession(
  email: string,
  memberId: string,
  rememberDevice = true
): void {
  if (typeof window === "undefined") return;
  try {
    const payload: MemberAuthSession = {
      email: normalizeEmail(email),
      memberId,
      verifiedAt: Date.now(),
      rememberDevice,
    };
    const serialized = JSON.stringify(payload);
    if (rememberDevice) {
      window.localStorage.setItem(MEMBER_AUTH_SESSION_KEY, serialized);
      window.sessionStorage.removeItem(MEMBER_AUTH_SESSION_KEY);
    } else {
      window.sessionStorage.setItem(MEMBER_AUTH_SESSION_KEY, serialized);
      window.localStorage.removeItem(MEMBER_AUTH_SESSION_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function clearMemberAuth(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(MEMBER_AUTH_SESSION_KEY);
    window.sessionStorage.removeItem(MEMBER_AUTH_SESSION_KEY);
    window.sessionStorage.removeItem(LEGACY_MEMBER_AUTH_KEY);
  } catch {
    // ignore
  }
}

export type MemberEmailAuthResult =
  | { ok: true; member: Member }
  | { ok: false; error: string };

/**
 * Checks whether an email matches an active member record locally.
 */
export function authenticateMemberByEmail(
  members: Member[],
  rawEmail: string
): MemberEmailAuthResult {
  const email = normalizeEmail(rawEmail);
  if (!email) {
    return {
      ok: false,
      error: "Please enter your assigned email address.",
    };
  }
  if (!isValidEmail(email)) {
    return {
      ok: false,
      error: "Please enter a valid email address (e.g., name@example.com).",
    };
  }

  const match = members.find(
    (m) => Boolean(m.email?.trim()) && normalizeEmail(m.email) === email
  );

  if (!match) {
    return {
      ok: false,
      error:
        "No member account is assigned to this email address. Please contact a cooperative officer.",
    };
  }

  if (match.status !== "active") {
    return {
      ok: false,
      error:
        "This member account is currently inactive. Please contact a cooperative officer.",
    };
  }

  return { ok: true, member: match };
}

// Local-demo fallback OTP store (only used when no Apps Script URL is configured)
interface DemoOtpEntry {
  pin: string;
  memberId: string;
  expiresAt: number;
  attempts: number;
}
const demoOtpStore = new Map<string, DemoOtpEntry>();

export type RequestPinResult =
  | {
      ok: true;
      maskedEmail: string;
      cooldownSeconds: number;
      expiresInSeconds: number;
      demoPin?: string;
    }
  | {
      ok: false;
      error: string;
      retryAfterSeconds?: number;
    };

export async function requestMemberLoginPin(params: {
  appsScriptUrl: string;
  members: Member[];
  email: string;
}): Promise<RequestPinResult> {
  const normalized = normalizeEmail(params.email);
  if (!normalized) {
    return { ok: false, error: "Please enter your assigned email address." };
  }
  if (!isValidEmail(normalized)) {
    return {
      ok: false,
      error: "Please enter a valid email address (e.g., name@example.com).",
    };
  }

  const cleanUrl = params.appsScriptUrl.trim();

  // When Google Sheets backend is configured, ALWAYS validate directly against
  // the live Google Sheet (never reject against stale or still-loading local cache).
  if (cleanUrl) {
    try {
      const res = await requestMemberPinFromAppsScript(cleanUrl, normalized);
      return {
        ok: true,
        maskedEmail: res.maskedEmail,
        cooldownSeconds: res.cooldownSeconds,
        expiresInSeconds: res.expiresInSeconds,
      };
    } catch (err) {
      const e = err as Error & { retryAfterSeconds?: number };
      return {
        ok: false,
        error: e.message || "Could not send verification PIN. Please try again.",
        retryAfterSeconds: e.retryAfterSeconds,
      };
    }
  }

  // Local Demo Mode (no Apps Script backend connected)
  const localCheck = authenticateMemberByEmail(params.members, normalized);
  if (!localCheck.ok) {
    return localCheck;
  }

  const pin = String(Math.floor(100000 + Math.random() * 900000));
  demoOtpStore.set(normalized, {
    pin,
    memberId: localCheck.member.id,
    expiresAt: Date.now() + 600_000,
    attempts: 0,
  });

  return {
    ok: true,
    maskedEmail: maskEmailAddress(normalized),
    cooldownSeconds: 30,
    expiresInSeconds: 600,
    demoPin: pin,
  };
}

export type VerifyPinResult =
  | { ok: true; member: Member; refreshedData?: CoopData }
  | { ok: false; error: string };

export async function verifyMemberLoginPin(params: {
  appsScriptUrl: string;
  members: Member[];
  email: string;
  pin: string;
  preferFreshSync?: boolean;
}): Promise<VerifyPinResult> {
  const normalized = normalizeEmail(params.email);
  const cleanPin = params.pin.replace(/\D/g, "");

  if (cleanPin.length !== 6) {
    return {
      ok: false,
      error: "Please enter the complete 6-digit PIN code.",
    };
  }

  const cleanUrl = params.appsScriptUrl.trim();

  if (cleanUrl) {
    try {
      const res = await verifyMemberPinWithAppsScript(
        cleanUrl,
        normalized,
        cleanPin
      );
      let memberList = params.members;
      let refreshedData: CoopData | undefined;

      let member = memberList.find(
        (m) =>
          m.id === res.memberId ||
          (Boolean(m.email?.trim()) && normalizeEmail(m.email) === normalized)
      );

      // If local state hasn't synced this member's email/role yet, pull live Sheets data now
      if (!member || !member.email || params.preferFreshSync) {
        try {
          refreshedData = await pullFromAppsScript(cleanUrl);
          memberList = refreshedData.members;
          member = memberList.find(
            (m) =>
              m.id === res.memberId ||
              (Boolean(m.email?.trim()) &&
                normalizeEmail(m.email) === normalized)
          );
        } catch {
          // Keep whatever member we already matched locally if pull fails
        }
      }

      if (!member) {
        return {
          ok: false,
          error:
            "Verified, but your member profile could not be loaded. Please tap Refresh and try again.",
        };
      }
      if (member.status !== "active") {
        return {
          ok: false,
          error:
            "This member account is currently inactive. Please contact a cooperative officer.",
        };
      }
      return { ok: true, member, refreshedData };
    } catch (err) {
      return {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : "PIN verification failed. Please try again.",
      };
    }
  }

  // Local Demo Mode verification
  const entry = demoOtpStore.get(normalized);
  if (!entry || Date.now() > entry.expiresAt) {
    demoOtpStore.delete(normalized);
    return {
      ok: false,
      error: "Your PIN code has expired. Please request a new PIN.",
    };
  }

  if (entry.pin !== cleanPin) {
    entry.attempts += 1;
    if (entry.attempts >= 5) {
      demoOtpStore.delete(normalized);
      return {
        ok: false,
        error: "Too many incorrect attempts. Please request a new PIN code.",
      };
    }
    const left = 5 - entry.attempts;
    return {
      ok: false,
      error: `Incorrect PIN code. ${left} attempt${left === 1 ? "" : "s"} remaining.`,
    };
  }

  demoOtpStore.delete(normalized);
  const localCheck = authenticateMemberByEmail(params.members, normalized);
  if (!localCheck.ok) return localCheck;
  return { ok: true, member: localCheck.member };
}
