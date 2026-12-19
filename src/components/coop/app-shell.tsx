"use client";

import React, { useState } from "react";
import {
  LayoutDashboard,
  Users,
  Coins,
  HandCoins,
  Settings,
  Landmark,
  Cloud,
  HardDrive,
  RefreshCw,
} from "lucide-react";
import { useCoop } from "@/context/coop-context";
import { formatCurrency } from "@/lib/utils";
import { DashboardView } from "@/components/coop/dashboard-view";
import { MembersView } from "@/components/coop/members-view";
import { SharesView } from "@/components/coop/shares-view";
import { LoansView } from "@/components/coop/loans-view";
import { SettingsView } from "@/components/coop/settings-view";
import { Button } from "@/components/ui/button";

type NavTab = "dashboard" | "members" | "shares" | "loans" | "settings";

export function AppShell() {
  const { data, stats, syncing, dataSource, syncPull, toasts, dismissToast } = useCoop();
  const [activeTab, setActiveTab] = useState<NavTab>("dashboard");

  const navItems: {
    id: NavTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: "dashboard", label: "Overview", icon: LayoutDashboard },
    { id: "members", label: "Members", icon: Users },
    { id: "shares", label: "Shares", icon: Coins },
    {
      id: "loans",
      label: "Loans",
      icon: HandCoins,
      badge: stats.pendingLoansCount,
    },
    { id: "settings", label: "Settings", icon: Settings },
  ];

  const hasSheet = Boolean(data.settings.appsScriptUrl);

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r bg-card">
        <div className="flex h-16 items-center gap-2.5 border-b px-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
            <Landmark className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-bold leading-tight">
              {data.settings.coopName}
            </div>
            <div className="text-xs text-muted-foreground">
              1 Share ={" "}
              {formatCurrency(
                data.settings.shareValue,
                data.settings.currencySymbol
              )}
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
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-accent hover:text-foreground"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4" />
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

        {/* Sync Status Footer */}
        <div className="border-t p-3 space-y-2">
          <div className="flex items-center justify-between rounded-lg bg-muted/60 px-3 py-2 text-xs">
            <span className="flex items-center gap-1.5 font-medium text-muted-foreground">
              {hasSheet ? (
                <>
                  <Cloud className="h-3.5 w-3.5 text-emerald-600" />
                  {dataSource === "sheets" ? "Live: Sheets" : "Sheets (Cached)"}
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
        </div>
      </aside>

      {/* Mobile / Tablet Top Header */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-card/95 px-4 backdrop-blur-xs lg:hidden">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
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

        <div className="flex items-center gap-2">
          {hasSheet ? (
            <Button
              size="sm"
              variant="outline"
              disabled={syncing}
              onClick={() => syncPull()}
              className="h-8 px-2.5 text-xs"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`}
              />
              {dataSource === "sheets" ? "Live" : "Refresh"}
            </Button>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
              <HardDrive className="h-3 w-3" /> Local
            </span>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 lg:pl-64 pb-20 lg:pb-8">
        <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 lg:px-8 lg:py-8">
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
      <nav className="fixed bottom-0 inset-x-0 z-30 border-t bg-card/95 backdrop-blur-xs lg:hidden">
        <div className="grid grid-cols-5 h-16">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors cursor-pointer ${
                  active ? "text-primary" : "text-muted-foreground"
                }`}
              >
                <div className="relative">
                  <Icon className="h-5 w-5" />
                  {item.badge ? (
                    <span className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-white">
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
        <div className="fixed bottom-20 right-4 z-50 flex flex-col gap-2 lg:bottom-6">
          {toasts.map((t) => (
            <div
              key={t.id}
              onClick={() => dismissToast(t.id)}
              className={`cursor-pointer rounded-lg border px-4 py-2.5 text-sm font-medium shadow-lg transition-all ${
                t.variant === "success"
                  ? "border-emerald-200 bg-emerald-600 text-white"
                  : t.variant === "error"
                  ? "border-rose-200 bg-rose-600 text-white"
                  : "border-border bg-slate-900 text-white"
              }`}
            >
              {t.title}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
