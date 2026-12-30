"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Landmark,
  HardDrive,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Info,
  X,
  LayoutDashboard,
  Users,
  Coins,
  HandCoins,
  Receipt,
  MoreHorizontal,
  Settings,
  UserCheck,
  ShieldCheck,
  LogOut,
  ChevronRight,
  Check,
  HelpCircle,
} from "lucide-react";
import { useCoop } from "@/context/coop-context";
import {
  authenticateMemberByEmail,
  clearMemberAuth,
  getSavedMemberSession,
} from "@/lib/member-auth";
import { formatCurrency } from "@/lib/utils";
import {
  buildMemberOnboardingSteps,
  buildMemberReleaseSteps,
  getAutoTourMode,
  saveTourState,
  TourStep,
} from "@/lib/app-tour";
import {
  MemberHistoryTab,
  MemberPortalView,
} from "@/components/coop/member-portal-view";
import { OnboardingTour } from "@/components/coop/onboarding-tour";
import { DashboardView } from "@/components/coop/dashboard-view";
import { MembersView } from "@/components/coop/members-view";
import { SharesView } from "@/components/coop/shares-view";
import { LoansView } from "@/components/coop/loans-view";
import { SettingsView } from "@/components/coop/settings-view";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MemberAvatar } from "@/components/ui/avatar";
import { AppShellSkeleton, DashboardSkeleton } from "@/components/ui/skeleton";
import { InstallAppControl } from "@/components/coop/install-app-prompt";

type UnifiedTab =
  | "my_portal"
  | "dashboard"
  | "members"
  | "shares"
  | "loans"
  | "settings";

const VALID_UNIFIED_TABS: UnifiedTab[] = [
  "my_portal",
  "dashboard",
  "members",
  "shares",
  "loans",
  "settings",
];

export function MemberStandaloneShell() {
  const {
    data,
    hydrated,
    stats,
    syncing,
    dataSource,
    syncPull,
    toasts,
    dismissToast,
    notify,
  } = useCoop();
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [sessionChecked, setSessionChecked] = useState(false);
  const [activeTab, setActiveTab] = useState<UnifiedTab>("my_portal");
  const [historyTab, setHistoryTab] = useState<MemberHistoryTab>("dashboard");
  const [adminSheetOpen, setAdminSheetOpen] = useState(false);
  const [adminSheetRendered, setAdminSheetRendered] = useState(false);
  const [adminSheetClosing, setAdminSheetClosing] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [tourMode, setTourMode] = useState<
    "first_access" | "release_update" | "manual"
  >("first_access");
  const [tourSteps, setTourSteps] = useState<TourStep[]>([]);

  // Restore & re-validate PIN-verified member session against live member records
  useEffect(() => {
    if (!hydrated) return;
    const savedSession = getSavedMemberSession();
    if (!savedSession) {
      setSelectedMemberId(null);
      setSessionChecked(true);
      return;
    }

    const result = authenticateMemberByEmail(data.members, savedSession.email);
    if (result.ok) {
      setSelectedMemberId(result.member.id);
    } else {
      // Wait for initial Sheets pull if still syncing before clearing session
      if (!syncing) {
        clearMemberAuth();
        setSelectedMemberId(null);
      }
    }
    setSessionChecked(true);
  }, [hydrated, data.members, syncing]);

  const activeMember = useMemo(
    () => data.members.find((m) => m.id === selectedMemberId) ?? null,
    [data.members, selectedMemberId]
  );

  const isUnifiedAdmin = Boolean(
    activeMember && activeMember.status === "active" && activeMember.isAdmin
  );

  // Support email deep links like /member/?history=loans
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const h = params.get("history");
    if (h === "dashboard" || h === "pending") {
      setHistoryTab("dashboard");
    } else if (h === "shares" || h === "loans" || h === "repayments") {
      setHistoryTab(h);
    }
  }, []);

  // Support email deep links like /member/?tab=loans&subtab=pending&member=...
  useEffect(() => {
    if (!isUnifiedAdmin || typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const tab = params.get("tab") as UnifiedTab | null;
    if (tab && VALID_UNIFIED_TABS.includes(tab)) {
      setActiveTab(tab);
    }
  }, [isUnifiedAdmin]);

  // If admin permission is revoked or member logs out, reset tab & close admin menu
  useEffect(() => {
    if (!isUnifiedAdmin) {
      setAdminSheetOpen(false);
      if (activeTab !== "my_portal") {
        setActiveTab("my_portal");
      }
    }
  }, [isUnifiedAdmin, activeTab]);

  // Keep Admin More sheet mounted briefly while playing the smooth slide-down exit animation
  useEffect(() => {
    if (adminSheetOpen) {
      setAdminSheetRendered(true);
      setAdminSheetClosing(false);
      return;
    }

    if (!adminSheetRendered) return;

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reducedMotion) {
      setAdminSheetRendered(false);
      setAdminSheetClosing(false);
      return;
    }

    setAdminSheetClosing(true);
    const timer = window.setTimeout(() => {
      setAdminSheetRendered(false);
      setAdminSheetClosing(false);
    }, 200);

    return () => window.clearTimeout(timer);
  }, [adminSheetOpen, adminSheetRendered]);

  // Lock body scroll & support Escape key when mobile Admin More sheet is open
  useEffect(() => {
    if (!adminSheetRendered) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAdminSheetOpen(false);
    };
    document.addEventListener("keydown", handleKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.style.overflow = "";
    };
  }, [adminSheetRendered]);

  // Automatically launch tutorial on first access OR when a new release update goes live
  useEffect(() => {
    if (!hydrated || !sessionChecked || !activeMember) {
      setTourOpen(false);
      return;
    }
    if (activeTab !== "my_portal") return;

    const scopeId = `member:${activeMember.id}`;
    const autoMode = getAutoTourMode(scopeId);
    if (!autoMode) return;

    const steps =
      autoMode === "release_update"
        ? buildMemberReleaseSteps(isUnifiedAdmin)
        : buildMemberOnboardingSteps({
          coopName: data.settings.coopName,
          isAdmin: isUnifiedAdmin,
        });

    if (steps.length === 0) return;

    const timer = window.setTimeout(() => {
      setAdminSheetOpen(false);
      setTourMode(autoMode);
      setTourSteps(steps);
      setTourOpen(true);
    }, 450);

    return () => window.clearTimeout(timer);
  }, [
    hydrated,
    sessionChecked,
    activeMember,
    activeTab,
    isUnifiedAdmin,
    data.settings.coopName,
  ]);

  const handleOpenManualTour = () => {
    if (!activeMember) return;
    const needsSwitch = activeTab !== "my_portal" || historyTab !== "dashboard";
    setAdminSheetOpen(false);
    if (activeTab !== "my_portal") {
      setActiveTab("my_portal");
    }
    if (historyTab !== "dashboard") {
      setHistoryTab("dashboard");
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
    setTourMode("manual");
    setTourSteps(
      buildMemberOnboardingSteps({
        coopName: data.settings.coopName,
        isAdmin: isUnifiedAdmin,
      })
    );
    window.setTimeout(() => setTourOpen(true), needsSwitch ? 180 : 40);
  };

  const handleSwitchToFullTour = () => {
    setTourMode("manual");
    setTourSteps(
      buildMemberOnboardingSteps({
        coopName: data.settings.coopName,
        isAdmin: isUnifiedAdmin,
      })
    );
  };

  const handleCloseTour = () => {
    if (activeMember) {
      saveTourState(`member:${activeMember.id}`);
    }
    setTourOpen(false);
  };

  const memberPendingCount = useMemo(() => {
    if (!activeMember) return 0;
    const pendingShares = data.shares.filter(
      (s) => s.memberId === activeMember.id && s.status === "pending"
    ).length;
    const pendingLoans = data.loans.filter(
      (l) =>
        l.memberId === activeMember.id &&
        l.type !== "interest" &&
        l.status === "pending"
    ).length;
    return pendingShares + pendingLoans;
  }, [activeMember, data.shares, data.loans]);

  const adminPendingTotal =
    stats.pendingSharesCount +
    stats.pendingLoansCount +
    stats.pendingRepaymentsCount;

  const adminNavItems: {
    id: Exclude<UnifiedTab, "my_portal">;
    label: string;
    description: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
      {
        id: "dashboard",
        label: "Overview",
        description: "Fund summary, KPIs & recent activity",
        icon: LayoutDashboard,
      },
      {
        id: "members",
        label: "Members",
        description: "Member directory, profiles & roles",
        icon: Users,
      },
      {
        id: "shares",
        label: "Shares",
        description: "Review & confirm share deposits",
        icon: Coins,
        badge: stats.pendingSharesCount,
      },
      {
        id: "loans",
        label: "Loans",
        description: "Approve loans & verify repayments",
        icon: HandCoins,
        badge: stats.pendingLoansCount + stats.pendingRepaymentsCount,
      },
      {
        id: "settings",
        label: "Settings",
        description: "Cooperative rules, rates & sync",
        icon: Settings,
      },
    ];

  const handleSelectMobileFilterTab = (tab: MemberHistoryTab) => {
    setAdminSheetOpen(false);
    if (activeTab !== "my_portal") {
      setActiveTab("my_portal");
    }
    setHistoryTab(tab);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSelectAdminPage = (tab: Exclude<UnifiedTab, "my_portal">) => {
    setActiveTab(tab);
    setAdminSheetOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSignOut = () => {
    clearMemberAuth();
    setSelectedMemberId(null);
    setActiveTab("my_portal");
    setHistoryTab("dashboard");
    setAdminSheetOpen(false);
    notify("Signed out", "default");
  };

  const hasSheet = Boolean(data.settings.appsScriptUrl);

  const mobileFilterTabs: {
    id: MemberHistoryTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
      {
        id: "dashboard",
        label: "Dashboard",
        icon: LayoutDashboard,
        badge: memberPendingCount,
      },
      { id: "shares", label: "Shares", icon: Coins },
      { id: "loans", label: "Loans", icon: HandCoins },
      { id: "repayments", label: "Repayments", icon: Receipt },
    ];

  const mobileBottomBar = activeMember ? (
    <>
      {/* Admin More Pages Bottom Sheet (Mobile / Tablet) */}
      {isUnifiedAdmin && adminSheetRendered && (
        <div
          className={`fixed inset-0 z-40 flex items-end justify-center lg:hidden ${adminSheetClosing ? "pointer-events-none" : ""
            }`}
          role="dialog"
          aria-modal="true"
          aria-label="Admin Access Pages"
        >
          <div
            className={`fixed inset-0 bg-slate-950/45 backdrop-blur-[3px] ${adminSheetClosing ? "animate-overlay-out" : "animate-overlay-in"
              }`}
            onClick={() => {
              if (!adminSheetClosing) setAdminSheetOpen(false);
            }}
          />
          <div
            className={`relative z-10 flex w-full max-w-xl flex-col max-h-[85dvh] overflow-hidden rounded-t-2xl border-t border-x border-border/90 bg-card shadow-2xl will-change-transform ${adminSheetClosing ? "animate-sheet-down" : "animate-sheet-up"
              }`}
          >
            {/* Pinned Drag Handle & Header */}
            <div className="shrink-0 border-b border-border/70 px-4 pt-3 pb-3">
              <div
                className="mx-auto mb-2.5 h-1.5 w-10 rounded-full bg-slate-300/80"
                aria-hidden="true"
              />
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-display text-base font-bold leading-tight text-foreground truncate">
                      Admin Access
                    </h2>
                    <p className="text-xs text-muted-foreground truncate">
                      Manage cooperative pages &amp; approvals
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAdminSheetOpen(false)}
                  className="shrink-0 rounded-lg p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors cursor-pointer active:scale-95"
                  aria-label="Close admin menu"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Scrollable Admin Pages List */}
            <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain px-4 pt-3 pb-[calc(6rem+env(safe-area-inset-bottom))] space-y-1.5">
              {adminNavItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectAdminPage(item.id)}
                    aria-current={active ? "page" : undefined}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-3 text-left transition-all duration-150 cursor-pointer active:scale-[0.99] ${active
                        ? "border-primary/30 bg-primary/8 text-primary shadow-xs"
                        : "border-border/70 bg-background/40 text-foreground hover:bg-accent/70"
                      }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${active
                            ? "bg-primary text-primary-foreground shadow-xs"
                            : "bg-muted text-muted-foreground"
                          }`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold leading-tight">
                          {item.label}
                        </div>
                        <div className="truncate text-xs text-muted-foreground mt-0.5">
                          {item.description}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {item.badge ? (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold tabular-nums text-amber-800 ring-1 ring-amber-200/80">
                          {item.badge}
                        </span>
                      ) : null}
                      {active ? (
                        <Check className="h-4 w-4 text-primary" />
                      ) : (
                        <ChevronRight className="h-4 w-4 text-muted-foreground/70" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>


          </div>
        </div>
      )}

      {/* Fixed Bottom Tab Bar (Always displayed on Mobile / Tablet) */}
      <nav
        data-tour="mobile-bottom-tabs"
        className="fixed bottom-0 inset-x-0 z-40 border-t border-border/80 bg-card/95 backdrop-blur-md pb-safe lg:hidden shadow-[0_-4px_16px_rgba(15,23,42,0.06)]"
        aria-label="Mobile navigation tabs"
      >
        <div
          className={`grid h-16 px-1 mx-auto max-w-lg ${isUnifiedAdmin ? "grid-cols-5" : "grid-cols-4"
            }`}
        >
          {mobileFilterTabs.map((item) => {
            const Icon = item.icon;
            const active =
              activeTab === "my_portal" &&
              !adminSheetOpen &&
              historyTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectMobileFilterTab(item.id)}
                aria-current={active ? "page" : undefined}
                className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-all duration-150 cursor-pointer active:scale-95 ${active ? "text-primary font-semibold" : "text-muted-foreground"
                  }`}
              >
                <div
                  className={`relative flex items-center justify-center rounded-full px-3.5 py-1 transition-all duration-200 ${active ? "bg-primary/12 scale-105" : "bg-transparent"
                    }`}
                >
                  <Icon className="h-4.5 w-4.5" />
                  {item.badge ? (
                    <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold tabular-nums text-white shadow-xs ring-2 ring-card">
                      {item.badge}
                    </span>
                  ) : null}
                </div>
                <span className="truncate max-w-full px-0.5 leading-tight">
                  {item.label}
                </span>
              </button>
            );
          })}

          {isUnifiedAdmin && (
            <button
              type="button"
              data-tour="mobile-admin-more"
              onClick={() => setAdminSheetOpen((prev) => !prev)}
              aria-expanded={adminSheetOpen}
              aria-haspopup="dialog"
              className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-all duration-150 cursor-pointer active:scale-95 ${adminSheetOpen || activeTab !== "my_portal"
                  ? "text-primary font-semibold"
                  : "text-muted-foreground"
                }`}
            >
              <div
                className={`relative flex items-center justify-center rounded-full px-3.5 py-1 transition-all duration-200 ${adminSheetOpen || activeTab !== "my_portal"
                    ? "bg-primary/12 scale-105"
                    : "bg-transparent"
                  }`}
              >
                <MoreHorizontal className="h-4.5 w-4.5" />
                {adminPendingTotal > 0 ? (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold tabular-nums text-white shadow-xs ring-2 ring-card">
                    {adminPendingTotal}
                  </span>
                ) : null}
              </div>
              <span className="truncate max-w-full px-0.5 leading-tight">
                More
              </span>
            </button>
          )}
        </div>
      </nav>
    </>
  ) : null;

  const toastOverlay = toasts.length > 0 && (
    <div
      className={`fixed left-3.5 right-3.5 sm:left-auto sm:right-5 z-[60] flex flex-col gap-2 sm:max-w-sm ${activeMember ? "bottom-20 lg:bottom-6" : "bottom-6"
        }`}
      role="status"
      aria-live="polite"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          onClick={() => dismissToast(t.id)}
          className={`animate-toast-in relative overflow-hidden flex items-center justify-between gap-2.5 cursor-pointer rounded-xl border px-4 py-3 text-sm font-medium shadow-xl backdrop-blur-md transition-all hover:scale-[1.01] ${t.variant === "success"
              ? "border-emerald-400/30 bg-emerald-600/95 text-white"
              : t.variant === "error"
                ? "border-rose-400/30 bg-rose-600/95 text-white"
                : "border-slate-700/80 bg-slate-900/95 text-white"
            }`}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            {t.variant === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : t.variant === "error" ? (
              <AlertCircle className="h-4 w-4 shrink-0" />
            ) : (
              <Info className="h-4 w-4 shrink-0" />
            )}
            <span className="leading-snug">{t.title}</span>
          </span>
          <X className="h-3.5 w-3.5 shrink-0 opacity-70 hover:opacity-100" />
          <div className="absolute bottom-0 inset-x-0 h-0.5 bg-white/20">
            <div className="h-full w-full bg-white/75 animate-toast-progress" />
          </div>
        </div>
      ))}
    </div>
  );

  if (!hydrated || !sessionChecked) {
    return isUnifiedAdmin ? (
      <AppShellSkeleton />
    ) : (
      <div className="min-h-screen bg-background">
        <div className="mx-auto max-w-5xl px-3.5 py-8 sm:px-6">
          <DashboardSkeleton />
        </div>
      </div>
    );
  }

  // --- Unified Member + Admin Portal (for Members assigned as Admin) ---
  if (isUnifiedAdmin && activeMember) {
    return (
      <div className="min-h-[100dvh] bg-background text-foreground flex flex-col lg:flex-row">
        {/* Top Global Sync Progress Bar */}
        {syncing && (
          <div
            className="fixed top-0 inset-x-0 z-50 h-0.5 overflow-hidden bg-primary/15"
            role="progressbar"
            aria-label="Syncing with Google Sheets"
          >
            <div className="h-full w-1/2 bg-gradient-to-r from-teal-500 via-emerald-500 to-teal-500 animate-sync-bar" />
          </div>
        )}

        {/* Desktop Unified Sidebar */}
        <aside className="hidden lg:flex lg:w-56 xl:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-border/80 bg-card/95 backdrop-blur-md">
          <div className="flex h-16 items-center gap-3 border-b border-border/70 px-5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-teal-600 to-emerald-700 text-white shadow-[0_2px_8px_rgba(15,118,110,0.28)]">
              <Landmark className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="truncate font-display text-sm font-bold leading-tight tracking-tight">
                {data.settings.coopName}
              </div>
              <div className="text-[11px] text-muted-foreground tabular-nums">
                1 Share ={" "}
                <span className="font-semibold text-foreground/85">
                  {formatCurrency(
                    data.settings.shareValue,
                    data.settings.currencySymbol
                  )}
                </span>
              </div>
            </div>
          </div>

          <nav
            className="flex-1 overflow-y-auto p-3 space-y-5"
            aria-label="Unified navigation"
          >
            {/* Personal Member Portal Section */}
            <div className="space-y-1">
              <div className="px-3 text-[10px] font-bold uppercase tracking-wider text-muted-foreground/80">
                My Account
              </div>
              <button
                type="button"
                onClick={() => setActiveTab("my_portal")}
                aria-current={activeTab === "my_portal" ? "page" : undefined}
                className={`group relative flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-150 cursor-pointer ${activeTab === "my_portal"
                    ? "bg-primary/10 text-primary shadow-[inset_0_0_0_1px_rgba(15,118,110,0.14)]"
                    : "text-muted-foreground hover:bg-accent/80 hover:text-foreground"
                  }`}
              >
                {activeTab === "my_portal" && (
                  <span
                    className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-1 rounded-r-full bg-primary"
                    aria-hidden="true"
                  />
                )}
                <span className="flex items-center gap-3">
                  <UserCheck
                    className={`h-4 w-4 transition-transform duration-150 ${activeTab === "my_portal"
                        ? "scale-105 text-primary"
                        : "group-hover:scale-105"
                      }`}
                  />
                  My Portal
                </span>
              </button>
            </div>

            {/* Admin Controls Section */}
            <div data-tour="desktop-admin-nav" className="space-y-1">
              <div className="flex items-center justify-between px-3 text-[10px] font-bold uppercase tracking-wider text-muted-foreground/80">
                <span>Admin Controls</span>
                <ShieldCheck className="h-3 w-3 text-primary" />
              </div>
              {adminNavItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    aria-current={active ? "page" : undefined}
                    className={`group relative flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-150 cursor-pointer ${active
                        ? "bg-primary/10 text-primary shadow-[inset_0_0_0_1px_rgba(15,118,110,0.14)]"
                        : "text-muted-foreground hover:bg-accent/80 hover:text-foreground"
                      }`}
                  >
                    {active && (
                      <span
                        className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-1 rounded-r-full bg-primary"
                        aria-hidden="true"
                      />
                    )}
                    <span className="flex items-center gap-3">
                      <Icon
                        className={`h-4 w-4 transition-transform duration-150 ${active
                            ? "scale-105 text-primary"
                            : "group-hover:scale-105"
                          }`}
                      />
                      {item.label}
                    </span>
                    {item.badge ? (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold tabular-nums text-amber-800 ring-1 ring-amber-200/80">
                        {item.badge}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </nav>

          {/* Signed-in Admin-Member Identity + Sync Footer */}
          <div className="border-t border-border/70 p-3 space-y-2">
            <InstallAppControl
              variant="sidebar"
              appName={data.settings.coopName}
            />
            <div className="flex items-center gap-2.5 rounded-xl border border-border/70 bg-muted/35 px-2.5 py-2">
              <MemberAvatar name={activeMember.name} size="sm" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-semibold text-foreground">
                  {activeMember.name}
                </div>
                <div className="flex items-center gap-1 text-[10px] text-primary font-semibold">
                  <ShieldCheck className="h-3 w-3 shrink-0" />
                  <span>Member + Admin</span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-border/60 bg-muted/40 px-3 py-2 text-xs">
              <span className="flex items-center gap-2 font-medium text-muted-foreground">
                {hasSheet ? (
                  <>
                    <span className="relative flex h-2 w-2">
                      {dataSource === "sheets" && (
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                      )}
                      <span
                        className={`relative inline-flex h-2 w-2 rounded-full ${dataSource === "sheets"
                            ? "bg-emerald-500"
                            : "bg-amber-400"
                          }`}
                      />
                    </span>
                    <span className="text-foreground/85">
                      {syncing
                        ? "Syncing..."
                        : dataSource === "sheets"
                          ? "Live: Sheets"
                          : "Sheets Cached"}
                    </span>
                  </>
                ) : (
                  <>
                    <HardDrive className="h-3.5 w-3.5" />
                    Local Demo
                  </>
                )}
              </span>
              {hasSheet && (
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={syncing}
                  onClick={() => syncPull()}
                  className="h-6 px-2 text-xs"
                  title="Pull latest data from Google Sheets"
                >
                  <RefreshCw
                    className={`h-3 w-3 ${syncing ? "animate-spin" : ""}`}
                  />
                  Refresh
                </Button>
              )}
            </div>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              data-tour="header-help-btn"
              onClick={handleOpenManualTour}
              className="w-full justify-start text-xs text-muted-foreground hover:text-primary hover:bg-primary/5"
            >
              <HelpCircle className="h-3.5 w-3.5" /> App Guide
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleSignOut}
              className="w-full justify-start text-xs text-muted-foreground hover:text-rose-700 hover:bg-rose-50"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign Out
            </Button>
          </div>
        </aside>

        {/* Mobile / Tablet Top Header */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-border/80 bg-card/90 px-3.5 sm:px-5 backdrop-blur-md lg:hidden">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-teal-600 to-emerald-700 text-white shadow-xs">
              <Landmark className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="truncate font-display text-sm font-bold leading-tight">
                  {data.settings.coopName}
                </span>
                <Badge
                  variant="info"
                  className="shrink-0 gap-0.5 text-[10px] px-1.5 py-0"
                >
                  <ShieldCheck className="h-2.5 w-2.5" /> Admin
                </Badge>
              </div>
              <div className="truncate text-[11px] text-muted-foreground">
                {activeMember.name}
              </div>
            </div>
          </div>

          <div
            data-tour="mobile-header-actions"
            className="flex items-center gap-1.5 shrink-0"
          >
            <Button
              size="icon"
              variant="ghost"
              onClick={handleOpenManualTour}
              className="h-8 w-8 text-muted-foreground hover:text-primary hover:bg-primary/5"
              title="App Guide & Tutorial"
              aria-label="Open App Guide"
            >
              <HelpCircle className="h-4 w-4" />
            </Button>
            <InstallAppControl variant="icon" appName={data.settings.coopName} />
            {hasSheet ? (
              <Button
                size="sm"
                variant="outline"
                disabled={syncing}
                onClick={() => syncPull()}
                className="h-8 px-2 sm:px-2.5 text-xs gap-1.5"
                title="Refresh from Google Sheets"
              >
                <span className="relative flex h-2 w-2">
                  {dataSource === "sheets" && (
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  )}
                  <span
                    className={`relative inline-flex h-2 w-2 rounded-full ${dataSource === "sheets"
                        ? "bg-emerald-500"
                        : "bg-amber-400"
                      }`}
                  />
                </span>
                <RefreshCw
                  className={`h-3 w-3 ${syncing ? "animate-spin" : ""}`}
                />
                <span className="hidden sm:inline">
                  {syncing
                    ? "Syncing"
                    : dataSource === "sheets"
                      ? "Live"
                      : "Refresh"}
                </span>
              </Button>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-1 text-[11px] font-medium text-muted-foreground">
                <HardDrive className="h-3 w-3" />
              </span>
            )}
            <Button
              size="icon"
              variant="ghost"
              onClick={handleSignOut}
              className="h-8 w-8 text-muted-foreground hover:text-rose-700 hover:bg-rose-50"
              title="Sign Out"
              aria-label="Sign Out"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </header>

        {/* Unified Main Content */}
        <main className="flex-1 min-w-0 flex flex-col lg:pl-56 xl:pl-64 pb-24 lg:pb-10">
          <div
            key={activeTab}
            className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-3.5 py-5 sm:px-5 lg:px-6 xl:px-8 lg:py-7 animate-page-enter"
          >
            {activeTab === "my_portal" && (
              <MemberPortalView
                selectedMemberId={selectedMemberId}
                onSelectMember={setSelectedMemberId}
                memberOnly
                historyTab={historyTab}
                onHistoryTabChange={setHistoryTab}
                suppressMonthlyPrompt={tourOpen}
              />
            )}
            {activeTab === "dashboard" && (
              <DashboardView onNavigate={(t) => handleSelectAdminPage(t)} />
            )}
            {activeTab === "members" && <MembersView />}
            {activeTab === "shares" && <SharesView />}
            {activeTab === "loans" && <LoansView />}
            {activeTab === "settings" && <SettingsView />}
          </div>
        </main>

        {mobileBottomBar}

        <OnboardingTour
          open={tourOpen}
          steps={tourSteps}
          mode={tourMode}
          onFinish={handleCloseTour}
          onSkip={handleCloseTour}
          onSwitchToFullTour={handleSwitchToFullTour}
        />

        {toastOverlay}
      </div>
    );
  }

  // --- Standard Member-Only Standalone Portal ---
  return (
    <div className="min-h-[100dvh] bg-background text-foreground flex flex-col">
      {/* Top Global Sync Progress Bar */}
      {syncing && (
        <div
          className="fixed top-0 inset-x-0 z-50 h-0.5 overflow-hidden bg-primary/15"
          role="progressbar"
          aria-label="Syncing with Google Sheets"
        >
          <div className="h-full w-1/2 bg-gradient-to-r from-teal-500 via-emerald-500 to-teal-500 animate-sync-bar" />
        </div>
      )}

      {/* Clean Member-Only Header */}
      <header className="sticky top-0 z-30 border-b border-border/80 bg-card/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-2 px-3.5 sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-teal-600 to-emerald-700 text-white shadow-xs">
              <Landmark className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="truncate font-display text-sm font-bold leading-tight">
                {data.settings.coopName}
              </div>
              <div className="truncate text-[11px] text-muted-foreground">
                Member Portal
              </div>
            </div>
          </div>

          <div
            data-tour="mobile-header-actions"
            className="flex items-center gap-1.5 sm:gap-2 shrink-0"
          >
            {activeMember && (
              <Button
                size="icon"
                variant="ghost"
                data-tour="header-help-btn"
                onClick={handleOpenManualTour}
                className="h-8 w-8 text-muted-foreground hover:text-primary hover:bg-primary/5"
                title="App Guide & Tutorial"
                aria-label="Open App Guide"
              >
                <HelpCircle className="h-4 w-4" />
              </Button>
            )}
            <InstallAppControl variant="icon" appName={data.settings.coopName} />
            {hasSheet ? (
              <Button
                size="sm"
                variant="outline"
                disabled={syncing}
                onClick={() => syncPull()}
                className="h-8 px-2.5 text-xs gap-1.5"
              >
                <span className="relative flex h-2 w-2">
                  {dataSource === "sheets" && (
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  )}
                  <span
                    className={`relative inline-flex h-2 w-2 rounded-full ${dataSource === "sheets"
                        ? "bg-emerald-500"
                        : "bg-amber-400"
                      }`}
                  />
                </span>
                <RefreshCw
                  className={`h-3 w-3 ${syncing ? "animate-spin" : ""}`}
                />
                <span className="hidden xs:inline sm:inline">
                  {syncing
                    ? "Syncing"
                    : dataSource === "sheets"
                      ? "Live"
                      : "Refresh"}
                </span>
              </Button>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
                <HardDrive className="h-3 w-3" /> Local
              </span>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className={`flex-1 flex flex-col ${activeMember ? "pb-24 lg:pb-12" : "pb-12"}`}>
        <div
          key={selectedMemberId || "login"}
          className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-3.5 py-6 sm:px-6 sm:py-8 gap-5 animate-page-enter"
        >
          <div className={historyTab === "dashboard" ? "" : "hidden lg:block"}>
            <InstallAppControl
              variant="banner"
              appName={data.settings.coopName}
            />
          </div>
          <MemberPortalView
            selectedMemberId={selectedMemberId}
            onSelectMember={setSelectedMemberId}
            memberOnly
            historyTab={historyTab}
            onHistoryTabChange={setHistoryTab}
            suppressMonthlyPrompt={tourOpen}
          />
        </div>
      </main>

      {mobileBottomBar}

      <OnboardingTour
        open={tourOpen}
        steps={tourSteps}
        mode={tourMode}
        onFinish={handleCloseTour}
        onSkip={handleCloseTour}
        onSwitchToFullTour={handleSwitchToFullTour}
      />

      {toastOverlay}
    </div>
  );
}
