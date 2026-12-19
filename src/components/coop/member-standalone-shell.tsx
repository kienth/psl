"use client";

import React, { useEffect, useState } from "react";
import {
  Landmark,
  HardDrive,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Info,
} from "lucide-react";
import { useCoop } from "@/context/coop-context";
import { formatCurrency } from "@/lib/utils";
import { MemberPortalView } from "@/components/coop/member-portal-view";
import { Button } from "@/components/ui/button";

export function MemberStandaloneShell() {
  const { data, syncing, dataSource, syncPull, toasts, dismissToast } =
    useCoop();
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);

  // Support direct links like /member/?code=MEM-001
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const code = params.get("code")?.trim().toLowerCase();
    if (code && data.members.length > 0) {
      const match = data.members.find(
        (m) => m.memberCode.toLowerCase() === code
      );
      if (match) setSelectedMemberId(match.id);
    }
  }, [data.members]);

  const hasSheet = Boolean(data.settings.appsScriptUrl);

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Top Global Sync Progress Bar */}
      {syncing && (
        <div className="fixed top-0 inset-x-0 z-50 h-0.5 overflow-hidden bg-primary/15">
          <div className="h-full w-1/2 bg-primary animate-sync-bar" />
        </div>
      )}

      {/* Clean Member-Only Header (No Admin Sidebar or Links) */}
      <header className="sticky top-0 z-30 border-b border-border/80 bg-card/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-teal-600 to-emerald-700 text-white shadow-xs">
              <Landmark className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-bold leading-tight">
                {data.settings.coopName}
              </div>
              <div className="text-[11px] text-muted-foreground">
                Member Portal • 1 Share ={" "}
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
                {dataSource === "sheets" ? "Live" : "Refresh"}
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
          className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8 animate-page-enter"
        >
          <MemberPortalView
            selectedMemberId={selectedMemberId}
            onSelectMember={setSelectedMemberId}
            memberOnly
          />
        </div>
      </main>

      {/* Toast Notifications */}
      {toasts.length > 0 && (
        <div className="fixed bottom-6 right-4 z-50 flex flex-col gap-2 max-w-xs sm:max-w-sm">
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
