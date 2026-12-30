"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  LayoutDashboard,
  Users,
  Coins,
  HandCoins,
  Settings,
  Landmark,
  HardDrive,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Info,
  UserCheck,
  ExternalLink,
  LogOut,
  X,
  HelpCircle,
} from "lucide-react";
import { useCoop } from "@/context/coop-context";
import { formatCurrency } from "@/lib/utils";
import {
  buildAdminConsoleReleaseSteps,
  buildAdminConsoleSteps,
  getAutoTourMode,
  saveTourState,
  TourStep,
} from "@/lib/app-tour";
import { OnboardingTour } from "@/components/coop/onboarding-tour";
import { DashboardView } from "@/components/coop/dashboard-view";
import { MembersView } from "@/components/coop/members-view";
import { SharesView } from "@/components/coop/shares-view";
import { LoansView } from "@/components/coop/loans-view";
import { SettingsView } from "@/components/coop/settings-view";
import {
  AdminLoginGate,
  clearAdminAuth,
  isAdminAuthenticatedToday,
} from "@/components/coop/admin-login-gate";
import { Button } from "@/components/ui/button";
import { AppShellSkeleton } from "@/components/ui/skeleton";
import { InstallAppControl } from "@/components/coop/install-app-prompt";
import {
  authenticateMemberByEmail,
  getSavedMemberSession,
} from "@/lib/member-auth";

type NavTab = "dashboard" | "members" | "shares" | "loans" | "settings";
const VALID_ADMIN_TABS: NavTab[] = [
  "dashboard",
  "members",
  "shares",
  "loans",
  "settings",
];

export function AppShell() {
  const {
    data,
    hydrated,
    stats,
    syncing,
    dataSource,
    syncPull,
    toasts,
    dismissToast,
  } = useCoop();
  const [activeTab, setActiveTab] = useState<NavTab>("dashboard");
  const [authChecked, setAuthChecked] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [tourMode, setTourMode] = useState<
    "first_access" | "release_update" | "manual"
  >("first_access");
  const [tourSteps, setTourSteps] = useState<TourStep[]>([]);

  useEffect(() => {
    setAuthenticated(isAdminAuthenticatedToday());
    setAuthChecked(true);
  }, []);

  // Support deep links from emails like /?tab=loans&subtab=pending&member=...
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const tab = params.get("tab") as NavTab | null;
    if (tab && VALID_ADMIN_TABS.includes(tab)) {
      setActiveTab(tab);
    }
  }, []);

  // If an assigned Admin-Member opens an admin deep-link on "/", redirect seamlessly
  // to their unified portal at "/member/" preserving all query parameters.
  useEffect(() => {
    if (!authChecked || !hydrated || authenticated) return;
    if (typeof window === "undefined") return;
    const saved = getSavedMemberSession();
    if (!saved) return;
    const res = authenticateMemberByEmail(data.members, saved.email);
    if (res.ok && res.member.isAdmin) {
      const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
      window.location.replace(`${basePath}/member/${window.location.search}`);
    }
  }, [authChecked, hydrated, authenticated, data.members]);

  const handleLogout = () => {
    clearAdminAuth();
    setAuthenticated(false);
    setTourOpen(false);
  };

  // Auto-launch Admin Console tutorial on first access or when a new release goes live
  useEffect(() => {
    if (!authChecked || !hydrated || !authenticated) return;
    const autoMode = getAutoTourMode("admin-console");
    if (!autoMode) return;

    const steps =
      autoMode === "release_update"
        ? buildAdminConsoleReleaseSteps()
        : buildAdminConsoleSteps(data.settings.coopName);

    if (steps.length === 0) return;

    const timer = window.setTimeout(() => {
      setTourMode(autoMode);
      setTourSteps(steps);
      setTourOpen(true);
    }, 450);

    return () => window.clearTimeout(timer);
  }, [authChecked, hydrated, authenticated, data.settings.coopName]);

  const handleOpenManualTour = () => {
    setTourMode("manual");
    setTourSteps(buildAdminConsoleSteps(data.settings.coopName));
    setTourOpen(true);
  };

  const handleSwitchToFullTour = () => {
    setTourMode("manual");
    setTourSteps(buildAdminConsoleSteps(data.settings.coopName));
  };

  const handleCloseTour = () => {
    saveTourState("admin-console");
    setTourOpen(false);
  };

  if (!authChecked || !hydrated) {
    return <AppShellSkeleton />;
  }

  if (!authenticated) {
    return <AdminLoginGate onSuccess={() => setAuthenticated(true)} />;
  }

  const navItems: {
    id: NavTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: "dashboard", label: "Overview", icon: LayoutDashboard },
    { id: "members", label: "Members", icon: Users },
    {
      id: "shares",
      label: "Shares",
      icon: Coins,
      badge: stats.pendingSharesCount,
    },
    {
      id: "loans",
      label: "Loans",
      icon: HandCoins,
      badge: stats.pendingLoansCount + stats.pendingRepaymentsCount,
    },
    { id: "settings", label: "Settings", icon: Settings },
  ];

  const hasSheet = Boolean(data.settings.appsScriptUrl);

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

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-56 xl:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-border/80 bg-card/95 backdrop-blur-md">
        <div className="flex h-16 items-center gap-3 border-b border-border/70 px-5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-teal-600 to-emerald-700 text-white shadow-[0_2px_8px_rgba(15,118,110,0.28)]">
            <Landmark className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="truncate font-display text-sm font-bold leading-tight tracking-tight">
              {data.settings.coopName}
            </div>
            <div className="text-xs text-muted-foreground tabular-nums">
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
          data-tour="admin-console-sidebar-nav"
          className="flex-1 space-y-1 p-3"
          aria-label="Main navigation"
        >
          {navItems.map((item) => {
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
        </nav>

        {/* Sync Status & Member Portal Link Footer */}
        <div
          data-tour="admin-console-footer"
          className="border-t border-border/70 p-3 space-y-2"
        >
          <InstallAppControl
            variant="sidebar"
            appName={data.settings.coopName}
          />
          <Link
            href="/member"
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-9 w-full items-center justify-between rounded-xl border border-input bg-card px-3 text-xs font-medium shadow-xs transition-all hover:border-primary/40 hover:bg-primary/[0.04] hover:text-primary"
          >
            <span className="inline-flex items-center gap-2">
              <UserCheck className="h-3.5 w-3.5 text-primary" /> Member Portal
            </span>
            <ExternalLink className="h-3 w-3 text-muted-foreground" />
          </Link>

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
            onClick={handleOpenManualTour}
            className="w-full justify-start text-xs text-muted-foreground hover:text-primary hover:bg-primary/5"
          >
            <HelpCircle className="h-3.5 w-3.5" /> App Guide
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleLogout}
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
            <div className="truncate font-display text-sm font-bold leading-tight">
              {data.settings.coopName}
            </div>
            <div className="truncate text-[11px] text-muted-foreground tabular-nums">
              1 Share ={" "}
              {formatCurrency(
                data.settings.shareValue,
                data.settings.currencySymbol
              )}
            </div>
          </div>
        </div>

        <div
          data-tour="admin-console-mobile-actions"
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
          <Link
            href="/member"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-input bg-card px-2 sm:px-2.5 text-xs font-medium shadow-xs transition-colors hover:bg-accent"
            title="Open Member Portal"
          >
            <UserCheck className="h-3.5 w-3.5 text-primary" />
            <span className="hidden xs:inline sm:inline">Member</span>
          </Link>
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
                    dataSource === "sheets" ? "bg-emerald-500" : "bg-amber-400"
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
              <span className="hidden sm:inline">Local</span>
            </span>
          )}
          <Button
            size="icon"
            variant="ghost"
            onClick={handleLogout}
            className="h-8 w-8 text-muted-foreground hover:text-rose-700 hover:bg-rose-50"
            title="Sign Out"
            aria-label="Sign Out"
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </header>

      {/* Main Content with Page Transition */}
      <main className="flex-1 min-w-0 flex flex-col lg:pl-56 xl:pl-64 pb-24 lg:pb-10">
        <div
          key={activeTab}
          className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-3.5 py-5 sm:px-5 lg:px-6 xl:px-8 lg:py-7 animate-page-enter"
        >
          {activeTab === "dashboard" && (
            <DashboardView onNavigate={setActiveTab} />
          )}
          {activeTab === "members" && <MembersView />}
          {activeTab === "shares" && <SharesView />}
          {activeTab === "loans" && <LoansView />}
          {activeTab === "settings" && <SettingsView />}
        </div>
      </main>

      {/* Mobile / Tablet Bottom Navigation */}
      <nav
        data-tour="admin-console-bottom-nav"
        className="fixed bottom-0 inset-x-0 z-30 border-t border-border/80 bg-card/94 backdrop-blur-md pb-safe lg:hidden shadow-[0_-4px_16px_rgba(15,23,42,0.05)]"
        aria-label="Mobile navigation"
      >
        <div className="grid grid-cols-5 h-16 px-1 max-w-lg mx-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                aria-current={active ? "page" : undefined}
                className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-all duration-150 cursor-pointer active:scale-95 ${
                  active ? "text-primary font-semibold" : "text-muted-foreground"
                }`}
              >
                <div
                  className={`relative flex items-center justify-center rounded-full px-3.5 py-1 transition-all duration-200 ${
                    active ? "bg-primary/12 scale-105" : "bg-transparent"
                  }`}
                >
                  <Icon className="h-4.5 w-4.5" />
                  {item.badge ? (
                    <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold tabular-nums text-white shadow-xs ring-2 ring-card">
                      {item.badge}
                    </span>
                  ) : null}
                </div>
                <span className="truncate max-w-full px-0.5">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <OnboardingTour
        open={tourOpen}
        steps={tourSteps}
        mode={tourMode}
        onFinish={handleCloseTour}
        onSkip={handleCloseTour}
        onSwitchToFullTour={handleSwitchToFullTour}
      />

      {/* Toast Notifications with Auto-Dismiss Bar */}
      {toasts.length > 0 && (
        <div
          className="fixed bottom-20 left-3.5 right-3.5 sm:left-auto sm:right-5 z-50 flex flex-col gap-2 lg:bottom-6 sm:max-w-sm"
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
      )}
    </div>
  );
}
