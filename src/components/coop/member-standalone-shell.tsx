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
  Settings,
  UserCheck,
  ShieldCheck,
  LogOut,
} from "lucide-react";
import { useCoop } from "@/context/coop-context";
import {
  authenticateMemberByEmail,
  clearMemberAuth,
  getSavedMemberSession,
} from "@/lib/member-auth";
import { formatCurrency } from "@/lib/utils";
import { MemberPortalView } from "@/components/coop/member-portal-view";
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

  // Support email deep links like /member/?tab=loans&subtab=pending&member=...
  useEffect(() => {
    if (!isUnifiedAdmin || typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const tab = params.get("tab") as UnifiedTab | null;
    if (tab && VALID_UNIFIED_TABS.includes(tab)) {
      setActiveTab(tab);
    }
  }, [isUnifiedAdmin]);

  // If admin permission is revoked or member logs out, reset tab back to personal portal
  useEffect(() => {
    if (!isUnifiedAdmin && activeTab !== "my_portal") {
      setActiveTab("my_portal");
    }
  }, [isUnifiedAdmin, activeTab]);

  const handleSignOut = () => {
    clearMemberAuth();
    setSelectedMemberId(null);
    setActiveTab("my_portal");
    notify("Signed out", "default");
  };

  const hasSheet = Boolean(data.settings.appsScriptUrl);

  const toastOverlay = toasts.length > 0 && (
    <div
      className={`fixed left-3.5 right-3.5 sm:left-auto sm:right-5 z-50 flex flex-col gap-2 sm:max-w-sm ${
        isUnifiedAdmin ? "bottom-20 lg:bottom-6" : "bottom-6"
      }`}
      role="status"
      aria-live="polite"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          onClick={() => dismissToast(t.id)}
          className={`animate-toast-in relative overflow-hidden flex items-center justify-between gap-2.5 cursor-pointer rounded-xl border px-4 py-3 text-sm font-medium shadow-xl backdrop-blur-md transition-all hover:scale-[1.01] ${
            t.variant === "success"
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
    const adminNavItems: {
      id: Exclude<UnifiedTab, "my_portal">;
      label: string;
      shortLabel: string;
      icon: React.ComponentType<{ className?: string }>;
      badge?: number;
    }[] = [
      {
        id: "dashboard",
        label: "Overview",
        shortLabel: "Overview",
        icon: LayoutDashboard,
      },
      { id: "members", label: "Members", shortLabel: "Members", icon: Users },
      {
        id: "shares",
        label: "Shares",
        shortLabel: "Shares",
        icon: Coins,
        badge: stats.pendingSharesCount,
      },
      {
        id: "loans",
        label: "Loans",
        shortLabel: "Loans",
        icon: HandCoins,
        badge: stats.pendingLoansCount + stats.pendingRepaymentsCount,
      },
      {
        id: "settings",
        label: "Settings",
        shortLabel: "Settings",
        icon: Settings,
      },
    ];

    const mobileNavItems: {
      id: UnifiedTab;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
      badge?: number;
    }[] = [
      { id: "my_portal", label: "My Portal", icon: UserCheck },
      ...adminNavItems.map((i) => ({
        id: i.id,
        label: i.shortLabel,
        icon: i.icon,
        badge: i.badge,
      })),
    ];

    return (
      <div className="min-h-screen bg-background text-foreground flex flex-col lg:flex-row">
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
                className={`group relative flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-150 cursor-pointer ${
                  activeTab === "my_portal"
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
                    className={`h-4 w-4 transition-transform duration-150 ${
                      activeTab === "my_portal"
                        ? "scale-105 text-primary"
                        : "group-hover:scale-105"
                    }`}
                  />
                  My Portal
                </span>
              </button>
            </div>

            {/* Admin Controls Section */}
            <div className="space-y-1">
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
                    className={`group relative flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-150 cursor-pointer ${
                      active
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
                        className={`h-4 w-4 transition-transform duration-150 ${
                          active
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
                        className={`relative inline-flex h-2 w-2 rounded-full ${
                          dataSource === "sheets"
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

          <div className="flex items-center gap-1.5 shrink-0">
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
                    className={`relative inline-flex h-2 w-2 rounded-full ${
                      dataSource === "sheets"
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
        <main className="flex-1 min-w-0 lg:pl-56 xl:pl-64 pb-24 lg:pb-10">
          <div
            key={activeTab}
            className="mx-auto max-w-7xl px-3.5 py-5 sm:px-5 lg:px-6 xl:px-8 lg:py-7 animate-page-enter"
          >
            {activeTab === "my_portal" && (
              <MemberPortalView
                selectedMemberId={selectedMemberId}
                onSelectMember={setSelectedMemberId}
                memberOnly
              />
            )}
            {activeTab === "dashboard" && (
              <DashboardView onNavigate={(t) => setActiveTab(t)} />
            )}
            {activeTab === "members" && <MembersView />}
            {activeTab === "shares" && <SharesView />}
            {activeTab === "loans" && <LoansView />}
            {activeTab === "settings" && <SettingsView />}
          </div>
        </main>

        {/* Mobile / Tablet Bottom Navigation (My Portal + Admin Tabs) */}
        <nav
          className="fixed bottom-0 inset-x-0 z-30 border-t border-border/80 bg-card/94 backdrop-blur-md pb-safe lg:hidden shadow-[0_-4px_16px_rgba(15,23,42,0.05)]"
          aria-label="Mobile unified navigation"
        >
          <div className="grid grid-cols-6 h-16 px-0.5 max-w-xl mx-auto">
            {mobileNavItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-all duration-150 cursor-pointer active:scale-95 ${
                    active
                      ? "text-primary font-semibold"
                      : "text-muted-foreground"
                  }`}
                >
                  <div
                    className={`relative flex items-center justify-center rounded-full px-2.5 py-1 transition-all duration-200 ${
                      active ? "bg-primary/12 scale-105" : "bg-transparent"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {item.badge ? (
                      <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[9px] font-bold tabular-nums text-white shadow-xs ring-2 ring-card">
                        {item.badge}
                      </span>
                    ) : null}
                  </div>
                  <span className="truncate max-w-full px-0.5">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>

        {toastOverlay}
      </div>
    );
  }

  // --- Standard Member-Only Standalone Portal ---
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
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
              <div className="truncate text-[11px] text-muted-foreground tabular-nums">
                Member Portal • 1 Share ={" "}
                {formatCurrency(
                  data.settings.shareValue,
                  data.settings.currencySymbol
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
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
                    className={`relative inline-flex h-2 w-2 rounded-full ${
                      dataSource === "sheets"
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
      <main className="flex-1 pb-12">
        <div
          key={selectedMemberId || "login"}
          className="mx-auto max-w-5xl px-3.5 py-6 sm:px-6 sm:py-8 space-y-5 animate-page-enter"
        >
          <InstallAppControl
            variant="banner"
            appName={data.settings.coopName}
          />
          <MemberPortalView
            selectedMemberId={selectedMemberId}
            onSelectMember={setSelectedMemberId}
            memberOnly
          />
        </div>
      </main>

      {toastOverlay}
    </div>
  );
}
