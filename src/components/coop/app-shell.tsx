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
} from "lucide-react";
import { useCoop } from "@/context/coop-context";
import { formatCurrency } from "@/lib/utils";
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

type NavTab = "dashboard" | "members" | "shares" | "loans" | "settings";

export function AppShell() {
  const { data, stats, syncing, dataSource, syncPull, toasts, dismissToast } =
    useCoop();
  const [activeTab, setActiveTab] = useState<NavTab>("dashboard");
  const [authChecked, setAuthChecked] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);

  useEffect(() => {
    setAuthenticated(isAdminAuthenticatedToday());
    setAuthChecked(true);
  }, []);

  const handleLogout = () => {
    clearAdminAuth();
    setAuthenticated(false);
  };

  if (!authChecked) {
    return <div className="min-h-screen bg-background" />;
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
    <div className="min-h-screen bg-background text-foreground flex flex-col lg:flex-row">
      {/* Top Global Sync Progress Bar */}
      {syncing && (
        <div className="fixed top-0 inset-x-0 z-50 h-0.5 overflow-hidden bg-primary/15">
          <div className="h-full w-1/2 bg-primary animate-sync-bar" />
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-border/80 bg-card/95 backdrop-blur-xs">
        <div className="flex h-16 items-center gap-3 border-b border-border/70 px-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-teal-600 to-emerald-700 text-white shadow-sm">
            <Landmark className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-bold leading-tight tracking-tight">
              {data.settings.coopName}
            </div>
            <div className="text-xs text-muted-foreground">
              1 Share ={" "}
              <span className="font-medium text-foreground/80">
                {formatCurrency(
                  data.settings.shareValue,
                  data.settings.currencySymbol
                )}
              </span>
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`group relative flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-150 cursor-pointer ${
                  active
                    ? "bg-primary/10 text-primary shadow-[inset_0_0_0_1px_rgba(15,118,110,0.12)]"
                    : "text-muted-foreground hover:bg-accent hover:text-foreground"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`h-4 w-4 transition-transform duration-150 ${
                      active ? "scale-105" : "group-hover:scale-105"
                    }`}
                  />
                  {item.label}
                </span>
                {item.badge ? (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        {/* Sync Status & Member Portal Link Footer */}
        <div className="border-t border-border/70 p-3 space-y-2">
          <Link
            href="/member"
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-8 w-full items-center justify-between rounded-lg border border-input bg-card px-3 text-xs font-medium shadow-xs transition-colors hover:bg-accent hover:text-accent-foreground"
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
                    {dataSource === "sheets" ? "Live: Sheets" : "Sheets Cached"}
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
            onClick={handleLogout}
            className="w-full justify-start text-xs text-muted-foreground hover:text-rose-700 hover:bg-rose-50"
          >
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </Button>
        </div>
      </aside>

      {/* Mobile / Tablet Top Header */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border/80 bg-card/90 px-4 backdrop-blur-md lg:hidden">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-teal-600 to-emerald-700 text-white shadow-xs">
            <Landmark className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-bold leading-tight">
              {data.settings.coopName}
            </div>
            <div className="text-[11px] text-muted-foreground">
              1 Share ={" "}
              {formatCurrency(
                data.settings.shareValue,
                data.settings.currencySymbol
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <Link
            href="/member"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-input bg-card px-2.5 text-xs font-medium shadow-xs hover:bg-accent"
          >
            <UserCheck className="h-3.5 w-3.5 text-primary" /> Member
          </Link>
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
                    dataSource === "sheets" ? "bg-emerald-500" : "bg-amber-400"
                  }`}
                />
              </span>
              <RefreshCw
                className={`h-3 w-3 ${syncing ? "animate-spin" : ""}`}
              />
              {dataSource === "sheets" ? "Live" : "Refresh"}
            </Button>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
              <HardDrive className="h-3 w-3" /> Local
            </span>
          )}
          <Button
            size="icon"
            variant="ghost"
            onClick={handleLogout}
            className="h-8 w-8 text-muted-foreground hover:text-rose-700"
            title="Sign Out"
            aria-label="Sign Out"
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </header>

      {/* Main Content with Page Transition */}
      <main className="flex-1 lg:pl-64 pb-24 lg:pb-10">
        <div
          key={activeTab}
          className="mx-auto max-w-6xl px-4 py-5 sm:px-6 lg:px-8 lg:py-8 animate-page-enter"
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
      <nav className="fixed bottom-0 inset-x-0 z-30 border-t border-border/80 bg-card/92 backdrop-blur-md lg:hidden">
        <div className="grid grid-cols-5 h-16 px-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer active:scale-95 ${
                  active ? "text-primary" : "text-muted-foreground"
                }`}
              >
                <div
                  className={`relative flex items-center justify-center rounded-full px-3 py-1 transition-all duration-200 ${
                    active ? "bg-primary/12" : "bg-transparent"
                  }`}
                >
                  <Icon className="h-4.5 w-4.5" />
                  {item.badge ? (
                    <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-white shadow-xs">
                      {item.badge}
                    </span>
                  ) : null}
                </div>
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Toast Notifications */}
      {toasts.length > 0 && (
        <div className="fixed bottom-20 right-4 z-50 flex flex-col gap-2 lg:bottom-6 max-w-xs sm:max-w-sm">
          {toasts.map((t) => (
            <div
              key={t.id}
              onClick={() => dismissToast(t.id)}
              className={`animate-toast-in flex items-center gap-2.5 cursor-pointer rounded-xl border px-4 py-2.5 text-sm font-medium shadow-lg transition-all ${
                t.variant === "success"
                  ? "border-emerald-500/30 bg-emerald-600 text-white"
                  : t.variant === "error"
                  ? "border-rose-500/30 bg-rose-600 text-white"
                  : "border-slate-700 bg-slate-900 text-white"
              }`}
            >
              {t.variant === "success" ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : t.variant === "error" ? (
                <AlertCircle className="h-4 w-4 shrink-0" />
              ) : (
                <Info className="h-4 w-4 shrink-0" />
              )}
              <span>{t.title}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
