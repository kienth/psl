"use client";

import React, { useEffect, useState } from "react";
import {
  ShieldCheck,
  EyeOff,
  PhoneOff,
  MessageSquareOff,
  CameraOff,
  FolderLock,
  Database,
  FileCheck2,
  Lock,
  Smartphone,
  UserCheck,
  Clock,
  CheckCircle2,
  HelpCircle,
} from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

type PrivacyTab = "privacy" | "terms";

interface PrivacyTermsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  coopName: string;
  defaultTab?: PrivacyTab;
}

const NEVER_ACCESSED_ITEMS = [
  {
    icon: PhoneOff,
    title: "Contacts & Calls",
    status: "Never accessed",
  },
  {
    icon: MessageSquareOff,
    title: "Messages & SMS",
    status: "Never accessed",
  },
  {
    icon: CameraOff,
    title: "Camera, Mic & GPS",
    status: "Never accessed",
  },
  {
    icon: FolderLock,
    title: "Gallery & Files",
    status: "Only receipts you pick",
  },
] as const;

export function PrivacyTermsDialog({
  open,
  onOpenChange,
  coopName,
  defaultTab = "privacy",
}: PrivacyTermsDialogProps) {
  const [activeTab, setActiveTab] = useState<PrivacyTab>(defaultTab);

  useEffect(() => {
    if (open) {
      setActiveTab(defaultTab);
    }
  }, [open, defaultTab]);

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Privacy Notice & Terms"
      description={`Plain-English guide to how ${coopName} protects your device and cooperative records.`}
      className="sm:max-w-xl"
    >
      <div className="space-y-4">
        {/* Segmented Tab Switcher */}
        <div
          role="tablist"
          aria-label="Privacy and Terms sections"
          className="grid grid-cols-2 gap-1 rounded-xl border border-border/80 bg-muted/50 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "privacy"}
            onClick={() => setActiveTab("privacy")}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-all cursor-pointer ${
              activeTab === "privacy"
                ? "bg-card text-primary shadow-xs ring-1 ring-border/70"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Privacy &amp; Safety
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "terms"}
            onClick={() => setActiveTab("terms")}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-all cursor-pointer ${
              activeTab === "terms"
                ? "bg-card text-primary shadow-xs ring-1 ring-border/70"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <FileCheck2 className="h-3.5 w-3.5" />
            Terms of Use
          </button>
        </div>

        {/* TAB 1: PRIVACY & SAFETY */}
        {activeTab === "privacy" ? (
          <div className="space-y-3.5 animate-card-enter">
            {/* Hero Reassurance Banner */}
            <div className="relative overflow-hidden rounded-2xl border border-emerald-200/90 bg-gradient-to-br from-emerald-50/90 via-teal-50/60 to-card p-4">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-xs">
                  <EyeOff className="h-4.5 w-4.5" />
                </div>
                <div className="space-y-1 min-w-0">
                  <div className="text-sm font-bold text-emerald-950">
                    Zero Spying — Your Device Stays Private
                  </div>
                  <p className="text-xs leading-relaxed text-emerald-950/80">
                    This portal runs strictly inside your web browser. By
                    design, it <strong>cannot spy on you</strong>, monitor your
                    screen, run hidden background trackers, or pull private
                    information from your phone or computer.
                  </p>
                </div>
              </div>
            </div>

            {/* 2x2 App Privacy Label Grid */}
            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Device Data Never Accessed
              </div>
              <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-2">
                {NEVER_ACCESSED_ITEMS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className="flex items-start gap-2.5 rounded-xl border border-border/80 bg-card p-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.02)] min-w-0"
                    >
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70">
                        <Icon className="h-3.5 w-3.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-foreground leading-snug">
                          {item.title}
                        </div>
                        <div className="text-[11px] font-medium text-emerald-700 leading-tight mt-0.5">
                          {item.status}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* What Data Is Actually Used */}
            <div className="rounded-xl border border-border/80 bg-muted/30 p-3.5 space-y-2.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-foreground">
                What This App Actually Uses
              </div>
              <div className="space-y-2 text-xs text-muted-foreground leading-relaxed">
                <div className="flex items-start gap-2.5">
                  <UserCheck className="h-4 w-4 shrink-0 mt-0.5 text-primary" />
                  <span>
                    <strong className="text-foreground">
                      Cooperative records only:
                    </strong>{" "}
                    your name, login email (for 6-digit PINs &amp; email
                    updates), optional phone number, shares, loans, and receipts
                    you manually choose to upload.
                  </span>
                </div>
                <div className="flex items-start gap-2.5">
                  <Database className="h-4 w-4 shrink-0 mt-0.5 text-primary" />
                  <span>
                    <strong className="text-foreground">
                      Private cooperative storage:
                    </strong>{" "}
                    saved only in {coopName}&apos;s private Google Sheet &amp;
                    Drive managed by your officers — never sold or shared with
                    ads or third parties.
                  </span>
                </div>
                <div className="flex items-start gap-2.5">
                  <Smartphone className="h-4 w-4 shrink-0 mt-0.5 text-primary" />
                  <span>
                    <strong className="text-foreground">
                      Minimal browser storage:
                    </strong>{" "}
                    only saves your sign-in session if you check{" "}
                    <em>&ldquo;Remember this device&rdquo;</em>, and clears it
                    immediately when you sign out.
                  </span>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* TAB 2: TERMS OF USE */
          <div className="space-y-2.5 animate-card-enter">
            <div className="flex items-start gap-3 rounded-xl border border-border/80 bg-card p-3.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700 ring-1 ring-teal-200/70">
                <CheckCircle2 className="h-4 w-4" />
              </div>
              <div className="space-y-0.5 text-xs leading-relaxed">
                <div className="font-semibold text-foreground">
                  Officer Verification Required
                </div>
                <p className="text-muted-foreground">
                  All share deposits, loan applications, and loan repayments
                  submitted in the portal remain <strong>Pending</strong> until
                  reviewed and confirmed by a cooperative officer.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-xl border border-border/80 bg-card p-3.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700 ring-1 ring-amber-200/70">
                <Clock className="h-4 w-4" />
              </div>
              <div className="space-y-0.5 text-xs leading-relaxed">
                <div className="font-semibold text-foreground">
                  Keep Your Login PIN Private
                </div>
                <p className="text-muted-foreground">
                  Your one-time 6-digit email PIN is strictly personal and
                  expires after <strong>10 minutes</strong>. Never share your
                  PIN with anyone, and sign out if using a shared device.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-xl border border-border/80 bg-card p-3.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-700 ring-1 ring-sky-200/70">
                <HelpCircle className="h-4 w-4" />
              </div>
              <div className="space-y-0.5 text-xs leading-relaxed">
                <div className="font-semibold text-foreground">
                  Record Accuracy &amp; Corrections
                </div>
                <p className="text-muted-foreground">
                  This portal mirrors {coopName}&apos;s official ledger. If you
                  spot any discrepancy in your shares, payments, or loan
                  balance, contact your cooperative treasurer or officer for
                  immediate review.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-border/70 pt-3">
          <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground min-w-0">
            <Lock className="h-3 w-3 text-emerald-600 shrink-0" />
            <span className="truncate">
              Browser-sandboxed • {coopName}
            </span>
          </span>
          <Button
            type="button"
            size="sm"
            onClick={() => onOpenChange(false)}
            className="shrink-0"
          >
            Got it
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
