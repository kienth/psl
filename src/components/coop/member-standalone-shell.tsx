"use client";

import React, { useEffect, useState } from "react";
import {
  Landmark,
  HardDrive,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Info,
  X,
} from "lucide-react";
import { useCoop } from "@/context/coop-context";
import {
  authenticateMemberByEmail,
  clearMemberAuth,
  getSavedMemberSession,
} from "@/lib/member-auth";
import { formatCurrency } from "@/lib/utils";
import { MemberPortalView } from "@/components/coop/member-portal-view";
import { Button } from "@/components/ui/button";
import { DashboardSkeleton } from "@/components/ui/skeleton";

export function MemberStandaloneShell() {
  const { data, hydrated, syncing, dataSource, syncPull, toasts, dismissToast } =
    useCoop();
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [sessionChecked, setSessionChecked] = useState(false);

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

  const hasSheet = Boolean(data.settings.appsScriptUrl);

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

      {/* Clean Member-Only Header (No Admin Sidebar or Links) */}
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
          key={!hydrated || !sessionChecked ? "loading" : selectedMemberId || "login"}
          className="mx-auto max-w-5xl px-3.5 py-6 sm:px-6 sm:py-8 animate-page-enter"
        >
          {!hydrated || !sessionChecked ? (
            <DashboardSkeleton />
          ) : (
            <MemberPortalView
              selectedMemberId={selectedMemberId}
              onSelectMember={setSelectedMemberId}
              memberOnly
            />
          )}
        </div>
      </main>

      {/* Toast Notifications */}
      {toasts.length > 0 && (
        <div
          className="fixed bottom-6 left-3.5 right-3.5 sm:left-auto sm:right-5 z-50 flex flex-col gap-2 sm:max-w-sm"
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
