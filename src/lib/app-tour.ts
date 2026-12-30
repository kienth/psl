export type ReleaseChangeKind = "new" | "updated" | "fixed";

export interface ReleaseHighlight {
  kind: ReleaseChangeKind;
  title: string;
  description: string;
}

export interface TourStep {
  id: string;
  title: string;
  description: string;
  /** Optional desktop CSS selector to spotlight (e.g. `[data-tour="..."]`). */
  target?: string;
  /** Optional mobile (<1024px) CSS selector when mobile layout differs from desktop. */
  mobileTarget?: string;
  /** Optional badge shown on the step card (great for new/updated/fixed features). */
  badge?: {
    kind: ReleaseChangeKind;
    label: string;
  };
  /** Optional bulleted highlights (used for Welcome or What's New release cards). */
  highlights?: ReleaseHighlight[];
  /** Extra tip shown in a subtle callout inside the step. */
  tip?: string;
}

export interface ReleaseUpdateEntry {
  version: string;
  date: string;
  title: string;
  summary: string;
  /** Steps shown automatically to returning users when this version goes live. */
  memberSteps: TourStep[];
  adminSteps?: TourStep[];
}

/**
 * ============================================================================
 * RELEASE & TUTORIAL VERSION CONTROL
 * ----------------------------------------------------------------------------
 * Whenever you ship new features, UI updates, or important fixes:
 *   1. Bump `APP_RELEASE_VERSION` below (e.g. "2026.12.2").
 *   2. Add a new entry at the TOP of `RELEASE_UPDATES` describing what changed
 *      (and optionally targeting `[data-tour="..."]` elements).
 *
 * Returning users whose saved version differs from `APP_RELEASE_VERSION` will
 * automatically see the "What's New" guided walkthrough on their next visit!
 * Brand-new users always see the full first-access tutorial and are marked up
 * to date with the latest `APP_RELEASE_VERSION`.
 * ============================================================================
 */
export const APP_RELEASE_VERSION = "2026.12.2";

export const RELEASE_UPDATES: ReleaseUpdateEntry[] = [
  {
    version: "2026.12.2",
    date: "Dec 2026",
    title: "Monthly Share Target, Responsive Sheets & Privacy Notice",
    summary:
      "Set your expected monthly shares with year-end totals, enjoy cleaner mobile sheets, and view our Privacy Notice anytime.",
    memberSteps: [
      {
        id: "whats-new-2026-12-2",
        title: "What's New in This Update",
        description:
          "We've added monthly share targets, improved mobile screen fit across all dialogs, and included a plain-English Privacy Notice.",
        badge: { kind: "new", label: "What's New • v2026.12.2" },
        highlights: [
          {
            kind: "new",
            title: "Expected Monthly Shares",
            description:
              "Set how many shares you plan to submit each month (₱500/share) to see your year-end total and pre-fill Add Shares.",
          },
          {
            kind: "updated",
            title: "Cleaner Mobile Sheets & Dialogs",
            description:
              "Pinned headers, stacked mobile loan details, and better screen-width fit so nothing overlaps on phones.",
          },
          {
            kind: "new",
            title: "Privacy Notice & Terms",
            description:
              "Tap Privacy Notice & Terms at the bottom anytime to see how this browser app protects your device and data.",
          },
        ],
      },
      {
        id: "whats-new-2026-12-2-shares",
        title: "Your Share Capital & Monthly Target",
        description:
          "Your Share Capital card now displays your monthly share target alongside your confirmed shares, and Add Shares pre-fills it for you.",
        target: '[data-tour="kpi-cards"]',
        badge: { kind: "updated", label: "Updated" },
      },
    ],
    adminSteps: [
      {
        id: "whats-new-2026-12-2-admin",
        title: "Manage Member Monthly Targets",
        description:
          "In Members, you can now set each member's Expected Shares / Month and inspect mobile-friendly Member Ledger & Loan Details sheets.",
        target: '[data-tour="desktop-admin-nav"]',
        mobileTarget: '[data-tour="mobile-admin-more"]',
        badge: { kind: "updated", label: "Updated for Admins" },
      },
    ],
  },
  {
    version: "2026.12.1",
    date: "Dec 2026",
    title: "Mobile Bottom Tabs & Admin More Menu",
    summary:
      "We upgraded mobile navigation so your filters and admin tools are always one tap away.",
    memberSteps: [
      {
        id: "whats-new-2026-12-1",
        title: "What's New in This Update",
        description:
          "We've refreshed the mobile experience to make navigating your account faster and cleaner.",
        badge: { kind: "new", label: "What's New • v2026.12.1" },
        highlights: [
          {
            kind: "new",
            title: "Always-Visible Mobile Bottom Tabs",
            description:
              "Switch between Dashboard, Shares, Loans, and Repayments right from the bottom of your screen.",
          },
          {
            kind: "new",
            title: "Admin Access More (•••) Menu",
            description:
              "Admin accounts can tap More at the bottom right on mobile to jump to Overview, Members, Shares, Loans, and Settings.",
          },
          {
            kind: "updated",
            title: "Interactive Guided Tour",
            description:
              "Replay this guide anytime using the Help (?) button in the top bar.",
          },
        ],
      },
      {
        id: "whats-new-2026-12-1-tabs",
        title: "Dedicated Section Tabs",
        description:
          "Use Dashboard for your profile, balances, and pending requests — or tap Shares, Loans, and Repayments for each dedicated list.",
        target: '[data-tour="desktop-history-tabs"]',
        mobileTarget: '[data-tour="mobile-bottom-tabs"]',
        badge: { kind: "updated", label: "Updated" },
      },
    ],
    adminSteps: [
      {
        id: "whats-new-2026-12-1-admin-more",
        title: "Admin Access in One Tap",
        description:
          "Tap the More (•••) tab on mobile — or use Admin Controls on desktop — to manage Overview, Members, Shares, Loans, and Settings.",
        target: '[data-tour="desktop-admin-nav"]',
        mobileTarget: '[data-tour="mobile-admin-more"]',
        badge: { kind: "new", label: "New for Admins" },
      },
    ],
  },
];

const TOUR_STORAGE_PREFIX = "psl_coop_tour_state_v1:";

export interface SavedTourState {
  completedOnboarding: boolean;
  lastSeenReleaseVersion: string;
  updatedAt: string;
}

export function getTourStorageKey(scopeId: string): string {
  return `${TOUR_STORAGE_PREFIX}${scopeId}`;
}

export function readSavedTourState(scopeId: string): SavedTourState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(getTourStorageKey(scopeId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedTourState>;
    if (typeof parsed.lastSeenReleaseVersion !== "string") return null;
    return {
      completedOnboarding: Boolean(parsed.completedOnboarding),
      lastSeenReleaseVersion: parsed.lastSeenReleaseVersion,
      updatedAt:
        typeof parsed.updatedAt === "string"
          ? parsed.updatedAt
          : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function saveTourState(scopeId: string): void {
  if (typeof window === "undefined") return;
  try {
    const payload: SavedTourState = {
      completedOnboarding: true,
      lastSeenReleaseVersion: APP_RELEASE_VERSION,
      updatedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(
      getTourStorageKey(scopeId),
      JSON.stringify(payload)
    );
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export type AutoTourMode = "first_access" | "release_update" | null;

/**
 * Determines whether the tutorial should automatically open for this user:
 * - "first_access": brand new user who has never completed/skipped the tour.
 * - "release_update": returning user who hasn't seen the latest `APP_RELEASE_VERSION`.
 * - null: user is already up to date.
 */
export function getAutoTourMode(scopeId: string): AutoTourMode {
  const saved = readSavedTourState(scopeId);
  if (!saved || !saved.completedOnboarding) {
    return "first_access";
  }
  if (saved.lastSeenReleaseVersion !== APP_RELEASE_VERSION) {
    return "release_update";
  }
  return null;
}

/**
 * Full first-access tutorial steps for the Member Portal (regular & unified admin).
 */
export function buildMemberOnboardingSteps(options: {
  coopName: string;
  isAdmin: boolean;
}): TourStep[] {
  const { coopName, isAdmin } = options;

  const steps: TourStep[] = [
    {
      id: "welcome",
      title: `Welcome to ${coopName}`,
      description:
        "Here's a quick walkthrough of your portal buttons, balances, and navigation so you can get started in seconds.",
      badge: { kind: "new", label: "Quick Guide" },
      highlights: [
        {
          kind: "new",
          title: "Track Shares & Loans",
          description:
            "View your confirmed share capital, active loan balance, and remaining loanable cap.",
        },
        {
          kind: "new",
          title: "Submit Requests with Receipts",
          description:
            "Send share deposits, loan requests, or repayment proofs directly to cooperative officers.",
        },
        ...(isAdmin
          ? [
              {
                kind: "new" as const,
                title: "Unified Admin Access",
                description:
                  "Your account also has Admin permissions to manage members, approvals, and settings.",
              },
            ]
          : []),
      ],
    },
    {
      id: "kpi-cards",
      title: "Your Account Summary",
      description:
        "On Dashboard, these cards show your confirmed Share Capital, Active Loan Balance (with due date), and your Remaining Loanable Limit.",
      target: '[data-tour="kpi-cards"]',
    },
    {
      id: "history-tabs",
      title: "Switch Between Sections",
      description:
        "Use Dashboard for your profile, balances, and pending items — or switch to Shares, Loans, and Repayments to view each list and submit new requests.",
      target: '[data-tour="desktop-history-tabs"]',
      mobileTarget: '[data-tour="mobile-bottom-tabs"]',
      tip: "On mobile, these tabs stay pinned at the bottom of your screen for 1-tap switching.",
    },
    {
      id: "history-list",
      title: "Pending Requests & Receipts",
      description:
        "Track pending approvals here on Dashboard, and tap Receipt on any record to view the uploaded proof image.",
      target: '[data-tour="history-section"]',
    },
  ];

  if (isAdmin) {
    steps.push({
      id: "admin-access",
      title: "Admin Access & Pages",
      description:
        "Open Admin Access to switch between Overview, Members, Shares, Loans, and Settings, and see badges for pending approvals.",
      target: '[data-tour="desktop-admin-nav"]',
      mobileTarget: '[data-tour="mobile-admin-more"]',
      badge: { kind: "new", label: "Admin" },
      tip: "On mobile, tap the More (•••) tab at the bottom right to open all Admin pages.",
    });
  }

  steps.push({
    id: "header-tools",
    title: "Sync, Help & Sign Out",
    description:
      "Use Refresh to pull the latest Google Sheets updates, tap (?) anytime to replay this guide, or Sign Out when using a shared device.",
    target: '[data-tour="header-help-btn"]',
    mobileTarget: '[data-tour="mobile-header-actions"]',
  });

  return steps;
}

/**
 * Steps shown to returning Member Portal users when `APP_RELEASE_VERSION` updates.
 */
export function buildMemberReleaseSteps(isAdmin: boolean): TourStep[] {
  const latest = RELEASE_UPDATES[0];
  if (!latest) return [];
  const steps = [...latest.memberSteps];
  if (isAdmin && latest.adminSteps?.length) {
    steps.push(...latest.adminSteps);
  }
  return steps;
}

/**
 * Full first-access tutorial steps for the standalone Admin Console (`/`).
 */
export function buildAdminConsoleSteps(coopName: string): TourStep[] {
  return [
    {
      id: "admin-welcome",
      title: `Welcome to ${coopName} Admin`,
      description:
        "Let's take a quick tour of the main admin controls so you can manage members, approvals, and cooperative settings effortlessly.",
      badge: { kind: "new", label: "Admin Guide" },
    },
    {
      id: "admin-nav",
      title: "Admin Navigation",
      description:
        "Switch between Overview, Members, Shares, Loans, and Settings. Amber badges alert you whenever member requests need approval.",
      target: '[data-tour="admin-console-sidebar-nav"]',
      mobileTarget: '[data-tour="admin-console-bottom-nav"]',
    },
    {
      id: "admin-member-portal-link",
      title: "Open Member Portal & Sync",
      description:
        "Jump directly to the Member Portal, refresh live data from Google Sheets, or replay this guide anytime with the (?) button.",
      target: '[data-tour="admin-console-footer"]',
      mobileTarget: '[data-tour="admin-console-mobile-actions"]',
    },
  ];
}

export function buildAdminConsoleReleaseSteps(): TourStep[] {
  const latest = RELEASE_UPDATES[0];
  if (!latest) return [];
  return [
    {
      id: `admin-console-release-${latest.version}`,
      title: `What's New • v${latest.version}`,
      description: latest.summary,
      badge: { kind: "new", label: latest.date },
      highlights: latest.memberSteps[0]?.highlights,
    },
  ];
}
