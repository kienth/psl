"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Coins,
  HandCoins,
  Wallet,
  Plus,
  Upload,
  Paperclip,
  LogOut,
  CheckCircle2,
  Clock,
  XCircle,
  AlertCircle,
  Landmark,
  ShieldCheck,
  Image as ImageIcon,
  Copy,
  ArrowDownLeft,
  ArrowUpRight,
  Mail,
  Loader2,
  ArrowRight,
  ArrowLeft,
  Lock,
  KeyRound,
  RefreshCw,
  Calendar,
  ChevronRight,
  Receipt,
  Eye,
  Search,
  X,
} from "lucide-react";
import { LoanTransaction } from "@/types/coop";
import { useCoop } from "@/context/coop-context";
import {
  clearMemberAuth,
  requestMemberLoginPin,
  saveMemberSession,
  verifyMemberLoginPin,
} from "@/lib/member-auth";
import { uploadAttachmentToDrive } from "@/lib/storage";
import {
  formatCurrency,
  formatDate,
  formatDueDate,
  formatHumanTimestamp,
  todayISO,
} from "@/lib/utils";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { MemberAvatar } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/empty-state";
import {
  ReceiptAttachment,
  ReceiptDialog,
} from "@/components/coop/receipt-dialog";
import { LoanDetailsDialog } from "@/components/coop/loan-details-dialog";
import { PrivacyTermsDialog } from "@/components/coop/privacy-terms-dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export type MemberHistoryTab =
  | "dashboard"
  | "shares"
  | "loans"
  | "repayments";

type RequestKind = "share_in" | "loan" | "repayment";

const TAB_REQUEST_CONFIG: Record<
  Exclude<MemberHistoryTab, "dashboard">,
  {
    kind: RequestKind;
    buttonLabel: string;
  }
> = {
  shares: {
    kind: "share_in",
    buttonLabel: "Add Shares",
  },
  loans: {
    kind: "loan",
    buttonLabel: "Add Loan",
  },
  repayments: {
    kind: "repayment",
    buttonLabel: "Add Repayment",
  },
};

const TAB_SECTION_META: Record<MemberHistoryTab, { title: string }> = {
  dashboard: { title: "Pending" },
  shares: { title: "Shares" },
  loans: { title: "Loans" },
  repayments: { title: "Repayments" },
};

const REQUEST_KIND_META: Record<
  RequestKind,
  { dialogTitle: string; submitLabel: string }
> = {
  share_in: {
    dialogTitle: "Add Shares",
    submitLabel: "Submit",
  },
  loan: {
    dialogTitle: "Add Loan",
    submitLabel: "Submit",
  },
  repayment: {
    dialogTitle: "Add Repayment",
    submitLabel: "Submit",
  },
};

interface MemberPortalViewProps {
  selectedMemberId: string | null;
  onSelectMember: (id: string | null) => void;
  onSwitchToAdmin?: () => void;
  memberOnly?: boolean;
  historyTab?: MemberHistoryTab;
  onHistoryTabChange?: (tab: MemberHistoryTab) => void;
  suppressMonthlyPrompt?: boolean;
}

export function MemberPortalView({
  selectedMemberId,
  onSelectMember,
  onSwitchToAdmin,
  memberOnly = false,
  historyTab: controlledHistoryTab,
  onHistoryTabChange,
  suppressMonthlyPrompt = false,
}: MemberPortalViewProps) {
  const {
    data,
    dataSource,
    syncing,
    memberSummaries,
    stats,
    updateMember,
    addShareTx,
    addLoanTx,
    applySyncedData,
    notify,
  } = useCoop();

  const sym = data.settings.currencySymbol;
  const shareValue = data.settings.shareValue;

  // 2-Step Login Gate State (Email + 6-Digit PIN Verification)
  const [authStep, setAuthStep] = useState<"email" | "pin">("email");
  const [emailInput, setEmailInput] = useState("");
  const [maskedEmail, setMaskedEmail] = useState("");
  const [pinDigits, setPinDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [rememberDevice, setRememberDevice] = useState(true);
  const [demoPinHint, setDemoPinHint] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [loginError, setLoginError] = useState("");
  const [loginErrorKey, setLoginErrorKey] = useState(0);
  const [authenticating, setAuthenticating] = useState(false);
  const pinInputRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  useEffect(() => {
    if (authStep === "pin") {
      const t = setTimeout(() => {
        pinInputRefs.current[0]?.focus();
      }, 80);
      return () => clearTimeout(t);
    }
  }, [authStep]);

  // Transaction history filter tab (controlled by shell on mobile, or local fallback)
  const [internalHistoryTab, setInternalHistoryTab] =
    useState<MemberHistoryTab>("dashboard");
  const historyTab = controlledHistoryTab ?? internalHistoryTab;
  const setHistoryTab = (tab: MemberHistoryTab) => {
    if (onHistoryTabChange) {
      onHistoryTabChange(tab);
    } else {
      setInternalHistoryTab(tab);
    }
  };

  // Support email deep links like /member/?history=loans
  useEffect(() => {
    if (controlledHistoryTab !== undefined || typeof window === "undefined") {
      return;
    }
    const params = new URLSearchParams(window.location.search);
    const h = params.get("history");
    if (h === "dashboard" || h === "pending") {
      setInternalHistoryTab("dashboard");
    } else if (h === "shares" || h === "loans" || h === "repayments") {
      setInternalHistoryTab(h);
    }
  }, [controlledHistoryTab]);

  // Request modal state
  const [reqOpen, setReqOpen] = useState(false);
  const [reqKind, setReqKind] = useState<RequestKind>("share_in");
  const [sharesCount, setSharesCount] = useState("1");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayISO());
  const [notes, setNotes] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [reqError, setReqError] = useState("");

  // Attachment & loan details modals
  const [viewingAttachment, setViewingAttachment] =
    useState<ReceiptAttachment | null>(null);
  const [selectedLoan, setSelectedLoan] = useState<LoanTransaction | null>(
    null
  );

  // Monthly shares setup prompt (when member.monthlyShares is 0 or unset)
  const [monthlyPromptOpen, setMonthlyPromptOpen] = useState(false);
  const [dismissedPromptMemberId, setDismissedPromptMemberId] = useState<
    string | null
  >(null);
  const [monthlySharesDraft, setMonthlySharesDraft] = useState("1");
  const [monthlyPromptError, setMonthlyPromptError] = useState("");
  const [privacyOpen, setPrivacyOpen] = useState(false);

  // Per-tab inline filter & search (for Shares, Loans, Repayments)
  const [statusFilter, setStatusFilter] = useState<
    "all" | "confirmed" | "pending" | "rejected"
  >("all");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    setStatusFilter("all");
    setSearchQuery("");
  }, [historyTab]);

  const summary = useMemo(
    () => memberSummaries.find((s) => s.member.id === selectedMemberId) ?? null,
    [memberSummaries, selectedMemberId]
  );

  const needsMonthlyShares = Boolean(
    summary && (!summary.member.monthlyShares || summary.member.monthlyShares <= 0)
  );

  useEffect(() => {
    if (!summary || !needsMonthlyShares) {
      setMonthlyPromptOpen(false);
      return;
    }
    if (syncing || suppressMonthlyPrompt) return;
    if (dismissedPromptMemberId === summary.member.id) return;

    const timer = window.setTimeout(() => {
      setMonthlySharesDraft("1");
      setMonthlyPromptError("");
      setMonthlyPromptOpen(true);
    }, 650);

    return () => window.clearTimeout(timer);
  }, [
    summary,
    needsMonthlyShares,
    syncing,
    suppressMonthlyPrompt,
    dismissedPromptMemberId,
  ]);

  const handleOpenMonthlyPrompt = () => {
    setMonthlySharesDraft(
      summary?.member.monthlyShares && summary.member.monthlyShares > 0
        ? String(summary.member.monthlyShares)
        : "1"
    );
    setMonthlyPromptError("");
    setMonthlyPromptOpen(true);
  };

  const handleCloseMonthlyPrompt = (open: boolean) => {
    setMonthlyPromptOpen(open);
    if (!open && summary) {
      setDismissedPromptMemberId(summary.member.id);
    }
  };

  const handleSaveMonthlyShares = (e: React.FormEvent) => {
    e.preventDefault();
    if (!summary) return;
    const count = Math.floor(Number(monthlySharesDraft));
    if (!Number.isFinite(count) || count < 1) {
      setMonthlyPromptError("Please enter at least 1 share per month.");
      return;
    }
    const yearlyTotal = count * shareValue * 12;
    updateMember(
      {
        ...summary.member,
        monthlyShares: count,
      },
      0,
      `Monthly commitment set to ${count} share(s)/mo (${formatCurrency(
        yearlyTotal,
        sym
      )}/yr)`
    );
    setMonthlyPromptOpen(false);
    setDismissedPromptMemberId(null);
  };

  const memberShares = useMemo(() => {
    if (!selectedMemberId) return [];
    return [...data.shares]
      .filter((s) => s.memberId === selectedMemberId)
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [data.shares, selectedMemberId]);

  const memberLoans = useMemo(() => {
    if (!selectedMemberId) return [];
    return [...data.loans]
      .filter((l) => l.memberId === selectedMemberId)
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [data.loans, selectedMemberId]);

  const cashHistory = useMemo(() => {
    const shareItems = memberShares.map((s) => ({
      id: s.id,
      flow: s.type === "in" ? ("in" as const) : ("out" as const),
      txKind: s.type === "in" ? ("share_in" as const) : ("share_out" as const),
      typeLabel:
        s.type === "in"
          ? `Share Deposit (${s.shares} sh)`
          : `Share Withdrawal (${s.shares} sh)`,
      amount: s.shares * shareValue,
      status: s.status || "approved",
      timestamp: s.date,
      remarks: s.notes || "—",
      attachmentUrl: s.attachmentUrl,
      attachmentName: s.attachmentName,
    }));

    const loanItems = memberLoans
      .filter((l) => l.type !== "interest") // interest charges aren't cash movements
      .map((l) => ({
        id: l.id,
        flow: l.type === "repayment" ? ("in" as const) : ("out" as const),
        txKind: l.type === "loan" ? ("loan" as const) : ("repayment" as const),
        typeLabel: l.type === "loan" ? "Loan" : "Loan Repayment",
        amount: l.amount,
        status: l.status,
        timestamp: l.date,
        dueDate: l.type === "loan" ? l.dueDate : undefined,
        remarks: l.purpose || "—",
        attachmentUrl: l.attachmentUrl,
        attachmentName: l.attachmentName,
        rawLoan: l.type === "loan" ? l : undefined,
      }));

    return [...shareItems, ...loanItems].sort((a, b) =>
      b.timestamp.localeCompare(a.timestamp)
    );
  }, [memberShares, memberLoans, shareValue]);

  const tabHistory = useMemo(() => {
    return cashHistory.filter((item) => {
      if (historyTab === "shares") {
        return item.txKind === "share_in" || item.txKind === "share_out";
      }
      if (historyTab === "loans") return item.txKind === "loan";
      if (historyTab === "repayments") return item.txKind === "repayment";
      if (historyTab === "dashboard") return item.status === "pending";
      return true;
    });
  }, [cashHistory, historyTab]);

  const tabStatusCounts = useMemo(() => {
    let confirmed = 0;
    let pending = 0;
    let rejected = 0;
    tabHistory.forEach((item) => {
      if (item.status === "pending") pending++;
      else if (item.status === "rejected") rejected++;
      else confirmed++;
    });
    return { total: tabHistory.length, confirmed, pending, rejected };
  }, [tabHistory]);

  const filteredHistory = useMemo(() => {
    if (historyTab === "dashboard") return tabHistory;
    const q = searchQuery.trim().toLowerCase();
    return tabHistory.filter((item) => {
      if (statusFilter === "pending" && item.status !== "pending") return false;
      if (statusFilter === "rejected" && item.status !== "rejected")
        return false;
      if (
        statusFilter === "confirmed" &&
        (item.status === "pending" || item.status === "rejected")
      ) {
        return false;
      }
      if (!q) return true;
      return (
        item.typeLabel.toLowerCase().includes(q) ||
        item.remarks.toLowerCase().includes(q) ||
        formatHumanTimestamp(item.timestamp).toLowerCase().includes(q) ||
        item.timestamp.toLowerCase().includes(q) ||
        String(item.amount).includes(q)
      );
    });
  }, [historyTab, tabHistory, statusFilter, searchQuery]);

  const pendingReqCount = useMemo(
    () => cashHistory.filter((r) => r.status === "pending").length,
    [cashHistory]
  );

  const triggerLoginError = (msg: string) => {
    setLoginError(msg);
    setLoginErrorKey((k) => k + 1);
  };

  const handleRequestPin = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setLoginError("");
    setAuthenticating(true);

    const result = await requestMemberLoginPin({
      appsScriptUrl: data.settings.appsScriptUrl,
      members: data.members,
      email: emailInput,
    });

    setAuthenticating(false);

    if (!result.ok) {
      if (result.retryAfterSeconds) {
        setResendCooldown(result.retryAfterSeconds);
      }
      triggerLoginError(result.error);
      return;
    }

    setMaskedEmail(result.maskedEmail);
    setResendCooldown(result.cooldownSeconds);
    setDemoPinHint(result.demoPin ?? null);
    setPinDigits(["", "", "", "", "", ""]);
    setAuthStep("pin");
    notify(
      result.demoPin
        ? "Demo verification PIN generated"
        : `6-digit PIN sent to ${result.maskedEmail}`,
      "success"
    );
  };

  const verifyPinCode = async (code: string) => {
    setLoginError("");
    setAuthenticating(true);

    const result = await verifyMemberLoginPin({
      appsScriptUrl: data.settings.appsScriptUrl,
      members: data.members,
      email: emailInput,
      pin: code,
      preferFreshSync: dataSource !== "sheets",
    });

    setAuthenticating(false);

    if (!result.ok) {
      triggerLoginError(result.error);
      setPinDigits(["", "", "", "", "", ""]);
      setTimeout(() => pinInputRefs.current[0]?.focus(), 50);
      return;
    }

    if (result.refreshedData) {
      applySyncedData(result.refreshedData);
    }
    saveMemberSession(result.member.email, result.member.id, rememberDevice);
    onSelectMember(result.member.id);
    setEmailInput("");
    setPinDigits(["", "", "", "", "", ""]);
    setDemoPinHint(null);
    setAuthStep("email");
    notify(`Welcome back, ${result.member.name}`, "success");
  };

  const handleVerifySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const code = pinDigits.join("");
    if (code.length !== 6) {
      triggerLoginError("Please enter all 6 digits of your verification PIN.");
      return;
    }
    void verifyPinCode(code);
  };

  const handlePinDigitChange = (index: number, rawValue: string) => {
    const digitsOnly = rawValue.replace(/\D/g, "");
    if (!digitsOnly) {
      const next = [...pinDigits];
      next[index] = "";
      setPinDigits(next);
      return;
    }

    // Handle paste or autofill of multiple digits inside a single box
    if (digitsOnly.length > 1) {
      const next = [...pinDigits];
      for (let i = 0; i < digitsOnly.length && index + i < 6; i++) {
        next[index + i] = digitsOnly[i];
      }
      setPinDigits(next);
      const nextFocus = Math.min(5, index + digitsOnly.length);
      pinInputRefs.current[nextFocus]?.focus();
      const joined = next.join("");
      if (joined.length === 6 && !authenticating) {
        void verifyPinCode(joined);
      }
      return;
    }

    const next = [...pinDigits];
    next[index] = digitsOnly;
    setPinDigits(next);
    if (index < 5) {
      pinInputRefs.current[index + 1]?.focus();
    }
    const joined = next.join("");
    if (joined.length === 6 && !authenticating) {
      void verifyPinCode(joined);
    }
  };

  const handlePinKeyDown = (
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (e.key === "Backspace" && !pinDigits[index] && index > 0) {
      pinInputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowLeft" && index > 0) {
      e.preventDefault();
      pinInputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < 5) {
      e.preventDefault();
      pinInputRefs.current[index + 1]?.focus();
    }
  };

  const handlePinPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, 6);
    if (!pasted) return;
    const next = ["", "", "", "", "", ""];
    for (let i = 0; i < pasted.length; i++) {
      next[i] = pasted[i];
    }
    setPinDigits(next);
    const focusIdx = Math.min(5, pasted.length);
    pinInputRefs.current[focusIdx]?.focus();
    if (pasted.length === 6 && !authenticating) {
      void verifyPinCode(pasted);
    }
  };

  const handleBackToEmail = () => {
    setAuthStep("email");
    setPinDigits(["", "", "", "", "", ""]);
    setLoginError("");
    setDemoPinHint(null);
  };

  const handleMemberSignOut = () => {
    clearMemberAuth();
    onSelectMember(null);
    setAuthStep("email");
    setPinDigits(["", "", "", "", "", ""]);
    setDemoPinHint(null);
    notify("Signed out of Member Portal", "default");
  };

  const openRequestModal = (defaultKind: RequestKind) => {
    const defaultMonthlyShares =
      summary?.member.monthlyShares && summary.member.monthlyShares > 0
        ? summary.member.monthlyShares
        : 1;
    setReqKind(defaultKind);
    setSharesCount(String(defaultMonthlyShares));
    setAmount("");
    setDate(todayISO());
    setNotes("");
    setFile(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setReqError("");
    setReqOpen(true);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0] ?? null;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    if (!picked) {
      setFile(null);
      setPreviewUrl(null);
      return;
    }
    if (!picked.type.startsWith("image/")) {
      setReqError("Please select an image file (JPG, PNG, WEBP).");
      return;
    }
    setReqError("");
    setFile(picked);
    setPreviewUrl(URL.createObjectURL(picked));
  };

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!summary) return;
    setReqError("");

    if (reqKind === "share_in") {
      const count = Math.floor(Number(sharesCount) || 0);
      if (count <= 0) {
        setReqError("Please enter at least 1 share.");
        return;
      }
    } else {
      const numAmount = Number(amount);
      if (!Number.isFinite(numAmount) || numAmount <= 0) {
        setReqError("Please enter an amount greater than 0.");
        return;
      }
      if (reqKind === "loan" && numAmount > summary.remainingLoanable) {
        setReqError(
          `Requested amount exceeds your remaining loanable cap (${formatCurrency(
            summary.remainingLoanable,
            sym
          )}).`
        );
        return;
      }
    }

    let attachmentUrl: string | undefined;
    let attachmentName: string | undefined;

    if (file) {
      setUploading(true);
      try {
        const uploaded = await uploadAttachmentToDrive(
          data.settings.appsScriptUrl,
          file,
          summary.member.name
        );
        attachmentUrl = uploaded.url;
        attachmentName = uploaded.fileName;
      } catch (err) {
        setUploading(false);
        setReqError(
          err instanceof Error
            ? err.message
            : "Failed to upload receipt image."
        );
        return;
      }
      setUploading(false);
    }

    if (reqKind === "share_in") {
      const count = Math.floor(Number(sharesCount) || 1);
      addShareTx({
        memberId: summary.member.id,
        type: "in",
        shares: count,
        unitValue: shareValue,
        date,
        notes: notes.trim() || "Member share deposit request",
        status: "pending",
        attachmentUrl,
        attachmentName,
      });
    } else if (reqKind === "loan") {
      addLoanTx({
        memberId: summary.member.id,
        type: "loan",
        amount: Number(amount),
        status: "pending",
        date,
        purpose: notes.trim() || "Member loan request",
        attachmentUrl,
        attachmentName,
      });
    } else {
      addLoanTx({
        memberId: summary.member.id,
        type: "repayment",
        amount: Number(amount),
        status: "pending",
        date,
        purpose: notes.trim() || "Member loan repayment proof",
        attachmentUrl,
        attachmentName,
      });
    }

    setReqOpen(false);
  };

  const handleCopyLink = () => {
    if (!summary || typeof window === "undefined") return;
    const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
    const url = new URL(`${basePath}/member/`, window.location.origin);
    navigator.clipboard
      .writeText(url.toString())
      .then(() => notify("Copied Member Portal link!", "success"))
      .catch(() => notify("Could not copy link", "error"));
  };

  // --- 2-Step Member Email + PIN Login Screen ---
  if (!summary) {
    return (
      <div className="relative mx-auto max-w-md py-6 sm:py-12 space-y-6 animate-page-enter">
        <div
          className="pointer-events-none absolute -top-10 -left-16 h-56 w-56 rounded-full bg-teal-400/12 blur-3xl animate-float-slow"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-10 -right-16 h-56 w-56 rounded-full bg-emerald-400/12 blur-3xl animate-float-slow"
          style={{ animationDelay: "3s" }}
          aria-hidden="true"
        />

        <div className="relative text-center space-y-2.5">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-600 to-emerald-700 text-white shadow-[0_8px_24px_rgba(15,118,110,0.3)]">
            {authStep === "pin" ? (
              <KeyRound className="h-7 w-7" />
            ) : (
              <Landmark className="h-7 w-7" />
            )}
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            {data.settings.coopName}
          </h1>
          <div className="inline-flex items-center gap-2 rounded-full border border-border/80 bg-card/80 px-3 py-1 text-xs font-medium text-muted-foreground shadow-xs">
            <span
              className={`h-2 w-2 rounded-full ${
                authStep === "email" ? "bg-primary" : "bg-emerald-500"
              }`}
            />
            {authStep === "email"
              ? "Step 1 of 2 • Member Email"
              : "Step 2 of 2 • PIN Verification"}
          </div>
        </div>

        <Card
          key={authStep}
          className="relative shadow-[0_12px_36px_rgba(15,23,42,0.06)] border-border/90 animate-card-enter"
        >
          {authStep === "email" ? (
            <>
              <CardHeader className="pb-4">
                <CardTitle className="text-base">
                  Sign in with your Email
                </CardTitle>
                <CardDescription>
                  Enter your assigned cooperative email. We&apos;ll send a
                  one-time 6-digit PIN to protect your account data.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {loginError && (
                  <div
                    key={loginErrorKey}
                    className="animate-shake flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50/90 p-3 text-xs font-medium text-rose-700"
                    role="alert"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{loginError}</span>
                  </div>
                )}

                <form onSubmit={handleRequestPin} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="member-login-email">
                      Assigned Email Address
                    </Label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        id="member-login-email"
                        type="email"
                        value={emailInput}
                        onChange={(e) => setEmailInput(e.target.value)}
                        placeholder="you@example.com"
                        autoComplete="email"
                        className="pl-9"
                        disabled={authenticating}
                        required
                      />
                    </div>
                  </div>

                  <label
                    htmlFor="member-remember-email"
                    className="flex items-start gap-2.5 rounded-xl border border-border/70 bg-muted/30 px-3 py-2.5 text-xs cursor-pointer transition-colors hover:bg-muted/50 select-none"
                  >
                    <input
                      id="member-remember-email"
                      type="checkbox"
                      checked={rememberDevice}
                      onChange={(e) => setRememberDevice(e.target.checked)}
                      disabled={authenticating}
                      className="mt-0.5 h-4 w-4 rounded border-input accent-teal-700 cursor-pointer"
                    />
                    <span className="leading-snug">
                      <span className="font-semibold text-foreground block">
                        Remember this device
                      </span>
                      <span className="text-muted-foreground">
                        Stay signed in automatically when you reopen your
                        browser until you sign out.
                      </span>
                    </span>
                  </label>

                  <Button
                    type="submit"
                    size="lg"
                    className="w-full"
                    disabled={authenticating}
                  >
                    {authenticating ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" /> Sending
                        PIN...
                      </>
                    ) : (
                      <>
                        Send Login PIN <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </Button>
                </form>

                <div className="flex items-start gap-2 rounded-xl border border-border/70 bg-muted/40 p-3 text-xs text-muted-foreground">
                  <Lock className="h-3.5 w-3.5 shrink-0 mt-0.5 text-primary" />
                  <span>
                    Only email addresses registered by your cooperative officer
                    can receive a login PIN. Contact your admin if you need your
                    email assigned or updated.
                  </span>
                </div>
              </CardContent>
            </>
          ) : (
            <>
              <CardHeader className="pb-4">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-base">
                    Enter 6-Digit PIN
                  </CardTitle>
                  <button
                    type="button"
                    onClick={handleBackToEmail}
                    disabled={authenticating}
                    className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-primary transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" /> Change email
                  </button>
                </div>
                <CardDescription>
                  We sent a verification code to{" "}
                  <span className="font-semibold text-foreground">
                    {maskedEmail}
                  </span>
                  . Check your inbox or spam folder.
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-4">
                {demoPinHint && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-teal-200 bg-teal-50/80 px-3.5 py-2.5 text-xs text-teal-900">
                    <span>
                      <strong>Local Demo Mode:</strong> Your test PIN is{" "}
                      <code className="font-mono font-bold text-sm tracking-widest text-teal-800">
                        {demoPinHint}
                      </code>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const chars = demoPinHint.split("");
                        setPinDigits(chars);
                        void verifyPinCode(demoPinHint);
                      }}
                      className="shrink-0 rounded-md bg-teal-700 px-2 py-1 text-[11px] font-semibold text-white hover:bg-teal-800 cursor-pointer"
                    >
                      Auto-fill
                    </button>
                  </div>
                )}

                {loginError && (
                  <div
                    key={loginErrorKey}
                    className="animate-shake flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50/90 p-3 text-xs font-medium text-rose-700"
                    role="alert"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{loginError}</span>
                  </div>
                )}

                <form onSubmit={handleVerifySubmit} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="pin-digit-0" className="sr-only">
                      6-Digit Verification PIN
                    </Label>
                    <div
                      className="grid grid-cols-6 gap-2 sm:gap-2.5"
                      onPaste={handlePinPaste}
                    >
                      {pinDigits.map((digit, idx) => (
                        <input
                          key={idx}
                          id={`pin-digit-${idx}`}
                          ref={(el) => {
                            pinInputRefs.current[idx] = el;
                          }}
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          maxLength={6}
                          autoComplete={idx === 0 ? "one-time-code" : "off"}
                          value={digit}
                          disabled={authenticating}
                          onChange={(e) =>
                            handlePinDigitChange(idx, e.target.value)
                          }
                          onKeyDown={(e) => handlePinKeyDown(idx, e)}
                          aria-label={`PIN digit ${idx + 1}`}
                          className={`h-12 sm:h-14 w-full rounded-xl border text-center font-mono text-xl sm:text-2xl font-bold shadow-xs transition-all duration-150 focus:outline-none focus:border-primary focus:ring-3 focus:ring-primary/20 disabled:opacity-50 ${
                            digit
                              ? "border-primary/60 bg-teal-50/40 text-foreground"
                              : "border-input bg-card text-foreground"
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  <label
                    htmlFor="member-remember-pin"
                    className="flex items-center gap-2.5 text-xs cursor-pointer select-none text-foreground/90"
                  >
                    <input
                      id="member-remember-pin"
                      type="checkbox"
                      checked={rememberDevice}
                      onChange={(e) => setRememberDevice(e.target.checked)}
                      disabled={authenticating}
                      className="h-4 w-4 rounded border-input accent-teal-700 cursor-pointer"
                    />
                    <span>
                      <strong className="font-medium">
                        Remember this device
                      </strong>{" "}
                      <span className="text-muted-foreground">
                        (stay signed in until I sign out)
                      </span>
                    </span>
                  </label>

                  <Button
                    type="submit"
                    size="lg"
                    className="w-full"
                    disabled={authenticating || pinDigits.join("").length < 6}
                  >
                    {authenticating ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" /> Verifying
                        PIN...
                      </>
                    ) : (
                      <>
                        Verify &amp; Sign In <ShieldCheck className="h-4 w-4" />
                      </>
                    )}
                  </Button>
                </form>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-muted-foreground">
                  <span>Expires in 10 minutes</span>
                  {resendCooldown > 0 ? (
                    <span className="tabular-nums font-medium">
                      Resend PIN in {resendCooldown}s
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={authenticating}
                      onClick={() => void handleRequestPin()}
                      className="inline-flex items-center gap-1 font-semibold text-primary hover:underline cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className="h-3 w-3" /> Resend PIN
                    </button>
                  )}
                </div>
              </CardContent>
            </>
          )}
        </Card>

        {/* Privacy Assurance & Terms Trigger on Login Screen */}
        <button
          type="button"
          onClick={() => setPrivacyOpen(true)}
          className="group relative flex w-full items-center justify-between gap-3 rounded-2xl border border-emerald-200/80 bg-emerald-50/55 px-3.5 py-3 text-left transition-all hover:border-emerald-300 hover:bg-emerald-50/90 active:scale-[0.99] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-600/10 text-emerald-700 ring-1 ring-emerald-200/80">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-emerald-950 leading-tight">
                Your device &amp; privacy are safe
              </div>
              <div className="text-[11px] text-emerald-900/75 truncate mt-0.5">
                No spying or device access • Tap for Privacy &amp; Terms
              </div>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-emerald-700 transition-transform group-hover:translate-x-0.5" />
        </button>

        {!memberOnly && onSwitchToAdmin && (
          <div className="text-center">
            <Button variant="ghost" size="sm" onClick={onSwitchToAdmin}>
              <ShieldCheck className="h-4 w-4" /> Switch to Admin / Officer View
            </Button>
          </div>
        )}

        <PrivacyTermsDialog
          open={privacyOpen}
          onOpenChange={setPrivacyOpen}
          coopName={data.settings.coopName}
        />
      </div>
    );
  }

  // --- Logged-In Member Dashboard ---
  const effectiveMaxLoan = Math.max(
    0,
    Math.min(summary.remainingLoanable, Math.max(0, stats.availableFundBalance))
  );
  const latestApprovedLoanDue = memberLoans.find(
    (l) =>
      l.type === "loan" &&
      l.status === "approved" &&
      Boolean(l.dueDate?.trim())
  )?.dueDate;

  const isDashboardTab = historyTab === "dashboard";
  const activeTabRequest =
    historyTab !== "dashboard" ? TAB_REQUEST_CONFIG[historyTab] : null;
  const activeSectionMeta = TAB_SECTION_META[historyTab];
  const activeRequestMeta = REQUEST_KIND_META[reqKind];

  return (
    <div className="space-y-4 sm:space-y-6 animate-page-enter">
      {/* Primary Member Card & Personal Stat Cards: always shown on desktop (lg+); Dashboard tab only on mobile */}
      <div
        className={
          isDashboardTab
            ? "space-y-3.5 sm:space-y-5"
            : "hidden lg:block space-y-5"
        }
      >
        {/* Member Hero Passbook Card */}
        <div className="relative overflow-hidden rounded-2xl border border-teal-700/20 bg-gradient-to-br from-teal-700 via-teal-800 to-emerald-900 p-4 sm:p-6 text-white shadow-[0_12px_32px_rgba(15,118,110,0.2)]">
          <div
            className="pointer-events-none absolute -right-14 -top-14 h-52 w-52 rounded-full bg-emerald-300/15 blur-3xl"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -bottom-16 left-1/4 h-44 w-44 rounded-full bg-teal-300/10 blur-3xl"
            aria-hidden="true"
          />

          <div className="relative space-y-4">
            {/* Top Meta Row: Fiscal Year Pill + Quick Actions */}
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-medium text-teal-50 backdrop-blur-xs tabular-nums">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
                <span>FY {data.settings.fiscalYear}</span>
                <span className="opacity-50">•</span>
                <span>
                  1 Share = {formatCurrency(shareValue, sym)}
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <Button
                  size="sm"
                  onClick={handleCopyLink}
                  className="h-8 px-2.5 text-xs bg-white/12 text-white border border-white/20 hover:bg-white/22 backdrop-blur-xs"
                  title="Copy Member Portal link"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span className="hidden xs:inline sm:inline">Link</span>
                </Button>
                <Button
                  size="sm"
                  onClick={handleMemberSignOut}
                  className="h-8 px-2.5 text-xs bg-white/10 text-white border border-white/15 hover:bg-white/20 backdrop-blur-xs"
                  title="Sign out"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Sign Out</span>
                </Button>
              </div>
            </div>

            {/* Member Identity */}
            <div className="flex items-center gap-3.5 min-w-0">
              <MemberAvatar
                name={summary.member.name}
                className="h-12 w-12 sm:h-14 sm:w-14 text-sm sm:text-base border-white/30 bg-white/18 text-white ring-2 ring-white/15 shadow-sm"
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="truncate font-display text-lg sm:text-2xl font-bold tracking-tight leading-tight">
                    {summary.member.name}
                  </h1>
                  {summary.member.isAdmin && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300/30 bg-emerald-400/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-100">
                      <ShieldCheck className="h-3 w-3" /> Admin
                    </span>
                  )}
                </div>
                {summary.member.email && (
                  <p className="mt-0.5 flex items-center gap-1.5 text-xs sm:text-sm text-teal-100/85 truncate">
                    <Mail className="h-3.5 w-3.5 shrink-0 opacity-80" />
                    <span className="truncate">{summary.member.email}</span>
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Monthly Share Target Setup Banner (shown when monthlyShares is 0 / unset) */}
        {needsMonthlyShares && (
          <div className="flex flex-col gap-3 rounded-2xl border border-teal-200/90 bg-gradient-to-r from-teal-50/90 via-emerald-50/60 to-card p-3.5 sm:flex-row sm:items-center sm:justify-between sm:p-4 shadow-xs animate-card-enter">
            <div className="flex items-start gap-3 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-600 text-white shadow-xs">
                <Coins className="h-4.5 w-4.5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-foreground">
                  Set your monthly share target
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground leading-relaxed">
                  1 share ={" "}
                  <span className="font-semibold text-foreground">
                    {formatCurrency(shareValue, sym)}
                    {sym === "₱" ? ` (${shareValue.toLocaleString()} pesos)` : ""}
                  </span>
                  . Let us know how many shares you plan to submit each month.
                </p>
              </div>
            </div>
            <Button
              size="sm"
              onClick={handleOpenMonthlyPrompt}
              className="w-full sm:w-auto shrink-0"
            >
              Set Monthly Shares
            </Button>
          </div>
        )}

        {/* Personal Stat Cards (2-up compact grid on mobile, 3-up on sm+) */}
        <div
          data-tour="kpi-cards"
          className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4"
        >
          {/* Card 1: My Share Capital */}
          <button
            type="button"
            onClick={() => {
              setHistoryTab("shares");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="group relative overflow-hidden rounded-2xl border border-border/80 bg-card text-left shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-teal-200 hover:shadow-md active:scale-[0.99] cursor-pointer animate-card-enter focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <div className="h-1 w-full bg-gradient-to-r from-teal-500 to-emerald-500" />
            <div className="p-3.5 sm:p-5 flex flex-col justify-between h-[calc(100%-4px)] gap-2.5">
              <div className="flex items-start justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground leading-tight">
                  Share Capital
                </span>
                <div className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-teal-100 transition-transform duration-200 group-hover:scale-105">
                  <Coins className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
                </div>
              </div>

              <div className="space-y-1">
                <div className="font-display text-lg sm:text-2xl font-bold tracking-tight text-emerald-700 tabular-nums truncate">
                  {formatCurrency(summary.shareCapital, sym)}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-muted-foreground">
                  <span className="truncate tabular-nums">
                    {summary.totalShares} shares
                    {summary.pendingShareCount > 0 && (
                      <span className="ml-1 text-amber-700 font-semibold">
                        (+{summary.pendingShareCount})
                      </span>
                    )}
                    {summary.member.monthlyShares ? (
                      <span className="ml-1 text-teal-700 font-medium">
                        • {summary.member.monthlyShares}/mo
                      </span>
                    ) : null}
                  </span>
                  <span className="inline-flex items-center text-teal-700 opacity-75 group-hover:opacity-100 transition-opacity">
                    <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
              </div>
            </div>
          </button>

          {/* Card 2: My Active Loan Balance */}
          <button
            type="button"
            onClick={() => {
              setHistoryTab("loans");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            style={{ animationDelay: "60ms" }}
            className="group relative overflow-hidden rounded-2xl border border-border/80 bg-card text-left shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-200 hover:shadow-md active:scale-[0.99] cursor-pointer animate-card-enter focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <div
              className={`h-1 w-full bg-gradient-to-r ${
                summary.activeLoanBalance > 0
                  ? "from-amber-400 to-orange-500"
                  : "from-slate-200 to-slate-300"
              }`}
            />
            <div className="p-3.5 sm:p-5 flex flex-col justify-between h-[calc(100%-4px)] gap-2.5">
              <div className="flex items-start justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground leading-tight">
                  Active Loan
                </span>
                <div className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 ring-1 ring-amber-100 transition-transform duration-200 group-hover:scale-105">
                  <HandCoins className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
                </div>
              </div>

              <div className="space-y-1">
                <div className="font-display text-lg sm:text-2xl font-bold tracking-tight text-foreground tabular-nums truncate">
                  {formatCurrency(summary.activeLoanBalance, sym)}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-muted-foreground">
                  {summary.activeLoanBalance > 0 && latestApprovedLoanDue ? (
                    <span className="inline-flex items-center gap-1 font-medium text-amber-700 truncate">
                      <Calendar className="h-3 w-3 shrink-0" />
                      <span className="truncate">
                        {formatDueDate(latestApprovedLoanDue)}
                      </span>
                    </span>
                  ) : (
                    <span className="truncate tabular-nums">
                      {formatCurrency(summary.totalRepaid, sym)} repaid
                    </span>
                  )}
                  <span className="inline-flex items-center text-amber-700 opacity-75 group-hover:opacity-100 transition-opacity">
                    <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </div>
                {summary.pendingLoanAmount > 0 && (
                  <div className="text-[10px] font-semibold text-amber-700 truncate tabular-nums">
                    {formatCurrency(summary.pendingLoanAmount, sym)} pending
                  </div>
                )}
              </div>
            </div>
          </button>

          {/* Card 3: My Loanable Limit (full-width on mobile for clean progress meter) */}
          <button
            type="button"
            onClick={() => {
              setHistoryTab(
                summary.activeLoanBalance > 0 ? "repayments" : "loans"
              );
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            style={{ animationDelay: "120ms" }}
            className="group col-span-2 sm:col-span-1 relative overflow-hidden rounded-2xl border border-border/80 bg-card text-left shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-200 hover:shadow-md active:scale-[0.99] cursor-pointer animate-card-enter focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <div className="h-1 w-full bg-gradient-to-r from-emerald-500 to-teal-600" />
            <div className="p-3.5 sm:p-5 flex flex-col justify-between h-[calc(100%-4px)] gap-2.5">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground block">
                    Loanable Limit
                  </span>
                  <div className="font-display text-xl sm:text-2xl font-bold tracking-tight text-primary tabular-nums truncate">
                    {formatCurrency(summary.remainingLoanable, sym)}
                  </div>
                </div>
                <div className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100 transition-transform duration-200 group-hover:scale-105">
                  <Wallet className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
                </div>
              </div>

              <div className="space-y-1.5">
                <Progress
                  value={summary.loanUtilizationPct}
                  className="h-2"
                  indicatorClassName={
                    summary.loanUtilizationPct >= 85
                      ? "bg-rose-500"
                      : summary.loanUtilizationPct >= 60
                      ? "bg-amber-500"
                      : "bg-emerald-600"
                  }
                />
                <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground tabular-nums">
                  <span>Max cap: {formatCurrency(summary.maxLoanLimit, sym)}</span>
                  <span
                    className={`font-semibold ${
                      summary.loanUtilizationPct >= 85
                        ? "text-rose-600"
                        : summary.loanUtilizationPct >= 60
                        ? "text-amber-700"
                        : "text-emerald-700"
                    }`}
                  >
                    {summary.loanUtilizationPct}% used
                  </span>
                </div>
              </div>
            </div>
          </button>
        </div>
      </div>

      {/* Pending / Category List Card */}
      <div data-tour="history-section">
      <Card
        key={historyTab}
        className={`animate-card-enter overflow-hidden ${
          isDashboardTab && pendingReqCount > 0 ? "border-amber-200/90" : ""
        }`}
      >
        <div
          className={`border-b p-4 sm:px-5 space-y-3.5 ${
            isDashboardTab && pendingReqCount > 0
              ? "bg-gradient-to-r from-amber-50/70 via-card to-card"
              : ""
          }`}
        >
          {/* Row 1: Title + Contextual Add Button / Mobile Active Count Badge */}
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <div
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ring-1 ${
                  isDashboardTab
                    ? pendingReqCount > 0
                      ? "bg-amber-100/80 text-amber-700 ring-amber-200/80"
                      : "bg-emerald-50 text-emerald-700 ring-emerald-200/70"
                    : historyTab === "shares"
                    ? "bg-teal-50 text-teal-700 ring-teal-200/70"
                    : historyTab === "loans"
                    ? "bg-amber-50 text-amber-600 ring-amber-200/70"
                    : "bg-emerald-50 text-emerald-700 ring-emerald-200/70"
                }`}
              >
                {isDashboardTab ? (
                  pendingReqCount > 0 ? (
                    <Clock className="h-4 w-4" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" />
                  )
                ) : historyTab === "shares" ? (
                  <Coins className="h-4 w-4" />
                ) : historyTab === "loans" ? (
                  <HandCoins className="h-4 w-4" />
                ) : (
                  <Receipt className="h-4 w-4" />
                )}
              </div>
              <div className="flex items-center gap-2 min-w-0">
                <h2 className="text-base font-semibold tracking-tight truncate">
                  {activeSectionMeta.title}
                </h2>
                {isDashboardTab && (
                  <Badge
                    variant={pendingReqCount > 0 ? "warning" : "success"}
                    className="lg:hidden shrink-0 text-[11px]"
                  >
                    <span className="tabular-nums">
                      {filteredHistory.length}
                    </span>
                  </Badge>
                )}
              </div>
            </div>
            {activeTabRequest && (
              <Button
                size="sm"
                data-tour="send-request-btn"
                onClick={() => openRequestModal(activeTabRequest.kind)}
                className="shrink-0 h-8 px-3 text-xs"
              >
                <Plus className="h-3.5 w-3.5" /> {activeTabRequest.buttonLabel}
              </Button>
            )}
          </div>

          {/* Row 2: Desktop Tab Bar (mobile uses fixed bottom tabs) */}
          <div
            data-tour="desktop-history-tabs"
            className="hidden lg:flex flex-wrap gap-1.5 rounded-lg border bg-muted/40 p-1 text-xs"
          >
            {(
              [
                { id: "dashboard", label: "Dashboard", count: pendingReqCount },
                { id: "shares", label: "Shares" },
                { id: "loans", label: "Loans" },
                { id: "repayments", label: "Repayments" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setHistoryTab(tab.id)}
                className={`inline-flex flex-1 sm:flex-none items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 font-medium transition-all cursor-pointer ${
                  historyTab === tab.id
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "text-muted-foreground hover:bg-card/70 hover:text-foreground"
                }`}
              >
                {tab.label}
                {"count" in tab && tab.count > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.2 text-[10px] font-semibold tabular-nums ${
                      historyTab === tab.id
                        ? "bg-white/20 text-white"
                        : tab.id === "dashboard"
                        ? "bg-amber-100 text-amber-800"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* Row 3: Compact Inline Summary Strip + Status/Search Controls (Shares, Loans, Repayments) */}
          {!isDashboardTab && (
            <div className="space-y-3 pt-0.5">
              {/* Compact Metrics Ribbon */}
              <div className="grid grid-cols-3 gap-2 rounded-xl border border-border/75 bg-muted/35 p-2.5 sm:p-3 tabular-nums">
                {historyTab === "shares" ? (
                  <>
                    <div className="min-w-0">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground truncate">
                        Capital
                      </div>
                      <div className="mt-0.5 font-display text-xs sm:text-sm font-bold text-emerald-700 truncate">
                        {formatCurrency(summary.shareCapital, sym)}
                      </div>
                    </div>
                    <div className="min-w-0 border-l border-border/70 pl-2.5">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground truncate">
                        Confirmed
                      </div>
                      <div className="mt-0.5 font-display text-xs sm:text-sm font-bold text-foreground truncate">
                        {summary.totalShares} sh
                      </div>
                    </div>
                    <div className="min-w-0 border-l border-border/70 pl-2.5">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground truncate">
                        Pending
                      </div>
                      <div
                        className={`mt-0.5 font-display text-xs sm:text-sm font-bold truncate ${
                          summary.pendingShareCount > 0
                            ? "text-amber-700"
                            : "text-muted-foreground"
                        }`}
                      >
                        {summary.pendingShareCount > 0
                          ? `+${summary.pendingShareCount} sh`
                          : "None"}
                      </div>
                    </div>
                  </>
                ) : historyTab === "loans" ? (
                  <>
                    <div className="min-w-0">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground truncate">
                        Active Bal.
                      </div>
                      <div className="mt-0.5 font-display text-xs sm:text-sm font-bold text-foreground truncate">
                        {formatCurrency(summary.activeLoanBalance, sym)}
                      </div>
                    </div>
                    <div className="min-w-0 border-l border-border/70 pl-2.5">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground truncate">
                        Loanable
                      </div>
                      <div className="mt-0.5 font-display text-xs sm:text-sm font-bold text-primary truncate">
                        {formatCurrency(summary.remainingLoanable, sym)}
                      </div>
                    </div>
                    <div className="min-w-0 border-l border-border/70 pl-2.5">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground truncate">
                        Borrowed
                      </div>
                      <div className="mt-0.5 font-display text-xs sm:text-sm font-bold text-muted-foreground truncate">
                        {formatCurrency(summary.totalApprovedLoans, sym)}
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="min-w-0">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground truncate">
                        Total Repaid
                      </div>
                      <div className="mt-0.5 font-display text-xs sm:text-sm font-bold text-emerald-700 truncate">
                        {formatCurrency(summary.totalRepaid, sym)}
                      </div>
                    </div>
                    <div className="min-w-0 border-l border-border/70 pl-2.5">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground truncate">
                        Loan Left
                      </div>
                      <div className="mt-0.5 font-display text-xs sm:text-sm font-bold text-foreground truncate">
                        {formatCurrency(summary.activeLoanBalance, sym)}
                      </div>
                    </div>
                    <div className="min-w-0 border-l border-border/70 pl-2.5">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground truncate">
                        Payments
                      </div>
                      <div className="mt-0.5 font-display text-xs sm:text-sm font-bold text-muted-foreground truncate">
                        {tabStatusCounts.confirmed} paid
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Status Pills (only when multiple statuses exist) + Optional Search */}
              {(() => {
                const distinctStatuses =
                  (tabStatusCounts.confirmed > 0 ? 1 : 0) +
                  (tabStatusCounts.pending > 0 ? 1 : 0) +
                  (tabStatusCounts.rejected > 0 ? 1 : 0);
                const showPills = distinctStatuses > 1;
                const showSearch = tabHistory.length >= 4;
                if (!showPills && !showSearch) return null;

                return (
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    {showPills ? (
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        {(
                          [
                            {
                              id: "all" as const,
                              label: "All",
                              count: tabStatusCounts.total,
                              show: true,
                            },
                            {
                              id: "confirmed" as const,
                              label: "Confirmed",
                              count: tabStatusCounts.confirmed,
                              show: tabStatusCounts.confirmed > 0,
                            },
                            {
                              id: "pending" as const,
                              label: "Pending",
                              count: tabStatusCounts.pending,
                              show: tabStatusCounts.pending > 0,
                            },
                            {
                              id: "rejected" as const,
                              label: "Rejected",
                              count: tabStatusCounts.rejected,
                              show: tabStatusCounts.rejected > 0,
                            },
                          ] as const
                        )
                          .filter((pill) => pill.show)
                          .map((pill) => (
                            <button
                              key={pill.id}
                              type="button"
                              onClick={() => setStatusFilter(pill.id)}
                              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                                statusFilter === pill.id
                                  ? "border-primary bg-primary text-primary-foreground shadow-xs"
                                  : "border-border/80 bg-card text-muted-foreground hover:bg-accent hover:text-foreground"
                              }`}
                            >
                              <span>{pill.label}</span>
                              <span
                                className={`tabular-nums text-[10px] ${
                                  statusFilter === pill.id
                                    ? "opacity-85"
                                    : "opacity-70"
                                }`}
                              >
                                {pill.count}
                              </span>
                            </button>
                          ))}
                      </div>
                    ) : (
                      <div />
                    )}

                    {showSearch && (
                      <div className="relative w-full sm:w-56">
                        <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder={`Search ${historyTab}...`}
                          className="h-8 w-full rounded-lg border border-input bg-card pl-8 pr-7 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                        />
                        {searchQuery && (
                          <button
                            type="button"
                            onClick={() => setSearchQuery("")}
                            aria-label="Clear search"
                            className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground cursor-pointer"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          )}
        </div>

        <div className="p-0 sm:p-5">
          {filteredHistory.length === 0 ? (
            <EmptyState
              icon={
                !isDashboardTab && tabHistory.length > 0
                  ? Search
                  : isDashboardTab
                  ? CheckCircle2
                  : historyTab === "shares"
                  ? Coins
                  : historyTab === "loans"
                  ? HandCoins
                  : Receipt
              }
              title={
                !isDashboardTab && tabHistory.length > 0
                  ? "No matches"
                  : isDashboardTab
                  ? "No pending requests"
                  : `No ${historyTab} yet`
              }
              description={
                !isDashboardTab && tabHistory.length > 0
                  ? "Adjust your filter or search."
                  : isDashboardTab
                  ? "You're all caught up — no requests awaiting approval."
                  : historyTab === "shares"
                  ? "Your share deposits and withdrawals will appear here."
                  : historyTab === "loans"
                  ? "Your loan requests and approved loans will appear here."
                  : "Your submitted loan repayments will appear here."
              }
              action={
                !isDashboardTab && tabHistory.length > 0 ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setStatusFilter("all");
                      setSearchQuery("");
                    }}
                  >
                    Clear Filters
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <>
              {/* Wide Desktop Table (xl+: 6 compact, no-scroll columns) */}
              <div className="hidden xl:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Transaction</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead>Date / Due</TableHead>
                      <TableHead className="w-[24%]">Remarks</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredHistory.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell className="whitespace-nowrap">
                          <div className="flex items-center gap-2.5">
                            <div
                              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                                item.flow === "in"
                                  ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70"
                                  : "bg-amber-50 text-amber-700 ring-1 ring-amber-200/70"
                              }`}
                            >
                              {item.flow === "in" ? (
                                <ArrowDownLeft className="h-4 w-4" />
                              ) : (
                                <ArrowUpRight className="h-4 w-4" />
                              )}
                            </div>
                            <span className="font-medium text-foreground">
                              {item.typeLabel}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          {item.status === "pending" ? (
                            <Badge variant="warning" className="gap-1">
                              <Clock className="h-3 w-3" /> Pending
                            </Badge>
                          ) : item.status === "rejected" ? (
                            <Badge variant="destructive" className="gap-1">
                              <XCircle className="h-3 w-3" /> Rejected
                            </Badge>
                          ) : (
                            <Badge variant="success" className="gap-1">
                              <CheckCircle2 className="h-3 w-3" /> Confirmed
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell
                          className={`text-right font-display font-bold tabular-nums whitespace-nowrap ${
                            item.flow === "in"
                              ? "text-emerald-700"
                              : "text-foreground"
                          }`}
                        >
                          {item.flow === "in" ? "+" : "-"}
                          {formatCurrency(item.amount, sym)}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                          <div>{formatHumanTimestamp(item.timestamp)}</div>
                          {"dueDate" in item &&
                            item.dueDate &&
                            item.status !== "pending" && (
                              <div className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-amber-700">
                                <Calendar className="h-3 w-3" /> Due{" "}
                                {formatDate(item.dueDate)}
                              </div>
                            )}
                        </TableCell>
                        <TableCell
                          className="max-w-[220px] truncate text-xs text-muted-foreground"
                          title={item.remarks}
                        >
                          {item.remarks}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {"rawLoan" in item && item.rawLoan && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setSelectedLoan(item.rawLoan!)}
                                className="h-7 px-2.5 text-xs"
                              >
                                <Eye className="h-3 w-3" /> Details
                              </Button>
                            )}
                            {item.attachmentUrl ? (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  setViewingAttachment({
                                    url: item.attachmentUrl!,
                                    name: item.attachmentName || "Receipt",
                                  })
                                }
                                className="h-7 px-2.5 text-xs"
                              >
                                <Paperclip className="h-3 w-3" /> Receipt
                              </Button>
                            ) : !("rawLoan" in item && item.rawLoan) ? (
                              <span className="text-xs text-muted-foreground">
                                —
                              </span>
                            ) : null}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile, Tablet & Compact Laptop Ledger Tiles (< xl) */}
              <div className="grid grid-cols-1 gap-2.5 p-3 sm:p-0 md:grid-cols-2 xl:hidden">
                {filteredHistory.map((item) => {
                  const hasRemarks =
                    Boolean(item.remarks) && item.remarks !== "—";
                  const hasLoanDetails = Boolean(
                    "rawLoan" in item && item.rawLoan
                  );
                  const hasFooter =
                    hasRemarks ||
                    Boolean(item.attachmentUrl) ||
                    hasLoanDetails;
                  const statusAccent =
                    item.status === "pending"
                      ? "border-l-[3px] border-l-amber-400"
                      : item.status === "rejected"
                      ? "border-l-[3px] border-l-rose-400"
                      : "";

                  return (
                    <div
                      key={item.id}
                      className={`rounded-xl border border-border/80 bg-card/80 p-3.5 sm:p-4 space-y-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all hover:border-border hover:bg-card ${statusAccent}`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5 min-w-0 flex-1">
                          <div
                            className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                              item.flow === "in"
                                ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70"
                                : "bg-amber-50 text-amber-700 ring-1 ring-amber-200/70"
                            }`}
                          >
                            {item.flow === "in" ? (
                              <ArrowDownLeft className="h-4 w-4" />
                            ) : (
                              <ArrowUpRight className="h-4 w-4" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-sm font-semibold text-foreground leading-snug">
                              {item.typeLabel}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
                              <span>
                                {formatHumanTimestamp(item.timestamp)}
                              </span>
                              {"dueDate" in item &&
                                item.dueDate &&
                                item.status !== "pending" && (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-1.5 py-0.2 font-medium text-amber-800 ring-1 ring-amber-200/70">
                                    <Calendar className="h-2.5 w-2.5" /> Due{" "}
                                    {formatDate(item.dueDate)}
                                  </span>
                                )}
                            </div>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div
                            className={`font-display text-sm sm:text-base font-bold tabular-nums leading-snug ${
                              item.flow === "in"
                                ? "text-emerald-700"
                                : "text-foreground"
                            }`}
                          >
                            {item.flow === "in" ? "+" : "-"}
                            {formatCurrency(item.amount, sym)}
                          </div>
                          <div className="mt-1">
                            {item.status === "pending" ? (
                              <Badge
                                variant="warning"
                                className="gap-1 text-[10px] px-1.5 py-0"
                              >
                                <Clock className="h-2.5 w-2.5" /> Pending
                              </Badge>
                            ) : item.status === "rejected" ? (
                              <Badge
                                variant="destructive"
                                className="gap-1 text-[10px] px-1.5 py-0"
                              >
                                <XCircle className="h-2.5 w-2.5" /> Rejected
                              </Badge>
                            ) : (
                              <Badge
                                variant="success"
                                className="gap-1 text-[10px] px-1.5 py-0"
                              >
                                <CheckCircle2 className="h-2.5 w-2.5" />{" "}
                                Confirmed
                              </Badge>
                            )}
                          </div>
                        </div>
                      </div>

                      {hasFooter && (
                        <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-2">
                          <span
                            className="truncate text-xs text-muted-foreground"
                            title={hasRemarks ? item.remarks : undefined}
                          >
                            {hasRemarks ? item.remarks : ""}
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {hasLoanDetails && "rawLoan" in item && item.rawLoan && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setSelectedLoan(item.rawLoan!)}
                                className="h-7 px-2.5 text-xs"
                              >
                                <Eye className="h-3 w-3" /> Details
                              </Button>
                            )}
                            {item.attachmentUrl && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  setViewingAttachment({
                                    url: item.attachmentUrl!,
                                    name: item.attachmentName || "Receipt",
                                  })
                                }
                                className="h-7 px-2.5 text-xs"
                              >
                                <Paperclip className="h-3 w-3" /> Receipt
                              </Button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </Card>
      </div>

      {/* Send Request for Confirmation Dialog */}
      <Dialog
        open={reqOpen}
        onOpenChange={setReqOpen}
        title={activeRequestMeta.dialogTitle}
      >
        <form onSubmit={handleSubmitRequest} className="space-y-4">
          {reqError && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{reqError}</span>
            </div>
          )}

          {reqKind === "share_in" ? (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                    <Label htmlFor="req-shares">Number of Shares</Label>
                    {summary.member.monthlyShares &&
                      summary.member.monthlyShares > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setSharesCount(String(summary.member.monthlyShares))
                          }
                          className="text-xs font-medium text-primary hover:underline cursor-pointer tabular-nums"
                        >
                          Monthly ({summary.member.monthlyShares} sh)
                        </button>
                      )}
                  </div>
                  <Input
                    id="req-shares"
                    type="number"
                    min={1}
                    step={1}
                    value={sharesCount}
                    onChange={(e) => setSharesCount(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5 min-w-0">
                  <Label htmlFor="req-date">Date</Label>
                  <Input
                    id="req-date"
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="rounded-xl border bg-muted/40 p-3 space-y-1 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                  <span className="text-muted-foreground">
                    Total Payment ({Math.max(0, Math.floor(Number(sharesCount) || 0))} ×{" "}
                    {formatCurrency(shareValue, sym)})
                  </span>
                  <span className="text-base font-bold text-primary tabular-nums">
                    {formatCurrency(
                      Math.max(0, Math.floor(Number(sharesCount) || 0)) *
                        shareValue,
                      sym
                    )}
                  </span>
                </div>
                {summary.member.monthlyShares &&
                  summary.member.monthlyShares > 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground tabular-nums">
                      <span>Expected monthly share</span>
                      <span className="font-medium text-foreground">
                        {summary.member.monthlyShares} share(s) (
                        {formatCurrency(
                          summary.member.monthlyShares * shareValue,
                          sym
                        )}
                        /mo)
                      </span>
                    </div>
                  )}
              </div>
            </>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                  <Label htmlFor="req-amount">Amount ({sym})</Label>
                  {reqKind === "repayment" && summary.activeLoanBalance > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setAmount(String(summary.activeLoanBalance))
                      }
                      className="text-xs font-medium text-primary hover:underline cursor-pointer"
                    >
                      Full balance
                    </button>
                  )}
                  {reqKind === "loan" && effectiveMaxLoan > 0 && (
                    <button
                      type="button"
                      onClick={() => setAmount(String(effectiveMaxLoan))}
                      className="text-xs font-medium text-primary hover:underline cursor-pointer"
                    >
                      Max ({formatCurrency(effectiveMaxLoan, sym)})
                    </button>
                  )}
                </div>
                <Input
                  id="req-amount"
                  type="number"
                  min={1}
                  step="any"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  required
                />
              </div>
              <div className="space-y-1.5 min-w-0">
                <Label htmlFor="req-date-ln">Date</Label>
                <Input
                  id="req-date-ln"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="req-notes">
              {reqKind === "loan" ? "Loan Purpose" : "Reference / Notes"}
            </Label>
            <Textarea
              id="req-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={
                reqKind === "loan"
                  ? "State the purpose of your loan request"
                  : "e.g., GCash Ref #123456, Bank transfer receipt"
              }
            />
          </div>

          {/* Image Attachment Upload */}
          <div className="space-y-1.5">
            <Label>Receipt / Proof</Label>
            <label className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-muted/30 p-4 text-center cursor-pointer transition-colors hover:border-primary/50 hover:bg-muted/50">
              {previewUrl ? (
                <div className="space-y-2 w-full min-w-0">
                  <img
                    src={previewUrl}
                    alt="Receipt preview"
                    className="mx-auto max-h-40 max-w-full rounded-lg object-contain border bg-card"
                  />
                  <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground min-w-0">
                    <ImageIcon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{file?.name}</span>
                  </div>
                </div>
              ) : (
                <>
                  <Upload className="h-5 w-5 text-muted-foreground" />
                  <div className="text-xs font-medium text-primary">
                    Upload image
                  </div>
                </>
              )}
              <input
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
          </div>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={uploading}
              onClick={() => setReqOpen(false)}
              className="w-full sm:w-auto"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={uploading}
              className="w-full sm:w-auto"
            >
              {uploading ? "Uploading to Drive..." : activeRequestMeta.submitLabel}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Monthly Shares Setup Prompt (auto-opens when monthlyShares is 0 or unset) */}
      <Dialog
        open={monthlyPromptOpen}
        onOpenChange={handleCloseMonthlyPrompt}
        title="How many shares per month?"
        description={`Choose how many shares you plan to submit every month. 1 share = ${formatCurrency(
          shareValue,
          sym
        )}${sym === "₱" ? ` (${shareValue.toLocaleString()} pesos)` : ""}.`}
      >
        {(() => {
          const previewShares = Math.max(
            0,
            Math.floor(Number(monthlySharesDraft) || 0)
          );
          const monthlyTotal = previewShares * shareValue;
          const yearlyShares = previewShares * 12;
          const yearlyTotal = monthlyTotal * 12;

          return (
            <form onSubmit={handleSaveMonthlyShares} className="space-y-4">
              {monthlyPromptError && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{monthlyPromptError}</span>
                </div>
              )}

              {/* Custom share count input */}
              <div className="space-y-1.5">
                <Label htmlFor="monthly-shares-prompt-input">
                  Shares per Month
                </Label>
                <div className="relative">
                  <Coins className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="monthly-shares-prompt-input"
                    type="number"
                    min={1}
                    step={1}
                    value={monthlySharesDraft}
                    onChange={(e) => {
                      setMonthlySharesDraft(e.target.value);
                      setMonthlyPromptError("");
                    }}
                    placeholder="Enter number of shares"
                    className="pl-9 tabular-nums"
                    required
                  />
                </div>
                <p className="text-[11px] text-muted-foreground">
                  1 share ={" "}
                  <span className="font-semibold text-foreground">
                    {formatCurrency(shareValue, sym)}
                    {sym === "₱"
                      ? ` (${shareValue.toLocaleString()} pesos)`
                      : ""}
                  </span>
                </p>
              </div>

              {/* Live Monthly & End-of-Year Summary */}
              <div className="rounded-xl border border-emerald-200/80 bg-gradient-to-br from-teal-50/70 via-emerald-50/50 to-card p-3.5 space-y-2.5 tabular-nums">
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
                  <span className="text-muted-foreground">
                    Monthly contribution ({previewShares}{" "}
                    {previewShares === 1 ? "share" : "shares"} ×{" "}
                    {formatCurrency(shareValue, sym)})
                  </span>
                  <span className="font-bold text-foreground">
                    {formatCurrency(monthlyTotal, sym)} / mo
                  </span>
                </div>
                <div className="border-t border-emerald-200/70 pt-2.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-emerald-950">
                      Expected Total at End of Year
                    </div>
                    <div className="text-[11px] text-emerald-800/80">
                      {yearlyShares.toLocaleString()} total shares over 12
                      months
                    </div>
                  </div>
                  <div className="font-display text-lg sm:text-xl font-bold text-emerald-700">
                    {formatCurrency(yearlyTotal, sym)}
                  </div>
                </div>
              </div>

              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end pt-1">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleCloseMonthlyPrompt(false)}
                  className="w-full sm:w-auto"
                >
                  Later
                </Button>
                <Button
                  type="submit"
                  disabled={previewShares < 1}
                  className="w-full sm:w-auto"
                >
                  Save Monthly Shares
                </Button>
              </div>
            </form>
          );
        })()}
      </Dialog>

      {/* Attachment Viewer Dialog */}
      <ReceiptDialog
        attachment={viewingAttachment}
        onClose={() => setViewingAttachment(null)}
      />

      {/* Member Privacy & Terms Footer */}
      <button
        type="button"
        onClick={() => setPrivacyOpen(true)}
        className="group flex w-full items-center justify-between gap-3 rounded-xl border border-border/75 bg-card/70 px-3.5 py-2.5 text-left text-xs transition-all hover:border-emerald-200 hover:bg-emerald-50/40 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="flex items-center gap-2 text-muted-foreground min-w-0">
          <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
          <span className="truncate">
            Private browser app — no spying or device access
          </span>
        </span>
        <span className="inline-flex items-center gap-0.5 font-semibold text-primary shrink-0">
          Privacy &amp; Terms
          <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
        </span>
      </button>

      {/* Read-Only Loan Breakdown Dialog for Members */}
      <LoanDetailsDialog
        loan={selectedLoan}
        summary={summary}
        memberShares={memberShares}
        memberLoans={memberLoans}
        settings={data.settings}
        onClose={() => setSelectedLoan(null)}
        onViewReceipt={(att) => setViewingAttachment(att)}
      />

      <PrivacyTermsDialog
        open={privacyOpen}
        onOpenChange={setPrivacyOpen}
        coopName={data.settings.coopName}
      />
    </div>
  );
}
