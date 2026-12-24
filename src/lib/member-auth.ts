import { Member } from "@/types/coop";

export const MEMBER_AUTH_STORAGE_KEY = "psl_coop_member_auth_email";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return EMAIL_PATTERN.test(normalizeEmail(email));
}

export function getSavedMemberAuthEmail(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(MEMBER_AUTH_STORAGE_KEY);
    return raw ? normalizeEmail(raw) : null;
  } catch {
    return null;
  }
}

export function saveMemberAuthEmail(email: string): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(
      MEMBER_AUTH_STORAGE_KEY,
      normalizeEmail(email)
    );
  } catch {
    // ignore storage errors
  }
}

export function clearMemberAuth(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(MEMBER_AUTH_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export type MemberEmailAuthResult =
  | { ok: true; member: Member }
  | { ok: false; error: string };

/**
 * Authenticates a member strictly by their assigned email address.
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
