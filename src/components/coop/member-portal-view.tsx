"use client";

import React, { useMemo, useState } from "react";
import {
  Coins,
  HandCoins,
  Wallet,
  Send,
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
  Lock,
} from "lucide-react";
import { useCoop } from "@/context/coop-context";
import {
  authenticateMemberByEmail,
  clearMemberAuth,
  saveMemberAuthEmail,
} from "@/lib/member-auth";
import { uploadAttachmentToDrive } from "@/lib/storage";
import { formatCurrency, formatHumanTimestamp, todayISO } from "@/lib/utils";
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
import { Select } from "@/components/ui/select";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type RequestKind = "share_in" | "loan" | "repayment";

interface MemberPortalViewProps {
  selectedMemberId: string | null;
  onSelectMember: (id: string | null) => void;
  onSwitchToAdmin?: () => void;
  memberOnly?: boolean;
}

export function MemberPortalView({
  selectedMemberId,
  onSelectMember,
  onSwitchToAdmin,
  memberOnly = false,
}: MemberPortalViewProps) {
  const {
    data,
    memberSummaries,
    stats,
    addShareTx,
    addLoanTx,
    notify,
  } = useCoop();

  const sym = data.settings.currencySymbol;
  const shareValue = data.settings.shareValue;
  const yearEnd = `${data.settings.fiscalYear}-12-31`;

  // Login gate state (Email Authentication)
  const [emailInput, setEmailInput] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loginErrorKey, setLoginErrorKey] = useState(0);
  const [authenticating, setAuthenticating] = useState(false);

  // Cash history filters
  const [flowFilter, setFlowFilter] = useState<"all" | "in" | "out" | "pending">(
    "all"
  );
  const [typeFilter, setTypeFilter] = useState<
    "all" | "share_in" | "loan" | "repayment"
  >("all");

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

  // Attachment preview modal
  const [viewingAttachment, setViewingAttachment] =
    useState<ReceiptAttachment | null>(null);

  const summary = useMemo(
    () => memberSummaries.find((s) => s.member.id === selectedMemberId) ?? null,
    [memberSummaries, selectedMemberId]
  );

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
      remarks: l.purpose || "—",
      attachmentUrl: l.attachmentUrl,
      attachmentName: l.attachmentName,
    }));

    return [...shareItems, ...loanItems].sort((a, b) =>
      b.timestamp.localeCompare(a.timestamp)
    );
  }, [memberShares, memberLoans, shareValue]);

  const filteredHistory = useMemo(() => {
    return cashHistory.filter((item) => {
      if (flowFilter === "in" && item.flow !== "in") return false;
      if (flowFilter === "out" && item.flow !== "out") return false;
      if (flowFilter === "pending" && item.status !== "pending") return false;
      if (typeFilter !== "all" && item.txKind !== typeFilter) return false;
      return true;
    });
  }, [cashHistory, flowFilter, typeFilter]);

  const pendingReqCount = useMemo(
    () => cashHistory.filter((r) => r.status === "pending").length,
    [cashHistory]
  );

  const handleEmailLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");
    setAuthenticating(true);

    setTimeout(() => {
      const result = authenticateMemberByEmail(data.members, emailInput);
      if (!result.ok) {
        setLoginError(result.error);
        setLoginErrorKey((k) => k + 1);
        setAuthenticating(false);
        return;
      }

      saveMemberAuthEmail(result.member.email);
      onSelectMember(result.member.id);
      setEmailInput("");
      setAuthenticating(false);
      notify(`Welcome back, ${result.member.name}`, "success");
    }, 220);
  };

  const handleMemberSignOut = () => {
    clearMemberAuth();
    onSelectMember(null);
    notify("Signed out of Member Portal", "default");
  };

  const openRequestModal = (defaultKind: RequestKind) => {
    setReqKind(defaultKind);
    setSharesCount("1");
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
          summary.member.memberCode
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
      notify(
        attachmentUrl
          ? "Share confirmation request & receipt sent!"
          : "Share confirmation request sent!",
        "success"
      );
    } else if (reqKind === "loan") {
      addLoanTx({
        memberId: summary.member.id,
        type: "loan",
        amount: Number(amount),
        status: "pending",
        date,
        dueDate: yearEnd,
        purpose: notes.trim() || "Member loan request",
        attachmentUrl,
        attachmentName,
      });
      notify(
        attachmentUrl
          ? "Loan request & attachment sent for approval!"
          : "Loan request sent for approval!",
        "success"
      );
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
      notify(
        attachmentUrl
          ? "Repayment proof uploaded for confirmation!"
          : "Repayment submitted for confirmation!",
        "success"
      );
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

  // --- Member Email Login Screen ---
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
            <Landmark className="h-7 w-7" />
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
            {data.settings.coopName}
          </h1>
          <p className="text-sm text-muted-foreground">
            Member Portal Sign In
          </p>
        </div>

        <Card className="relative shadow-[0_12px_36px_rgba(15,23,42,0.06)] border-border/90">
          <CardHeader className="pb-4">
            <CardTitle className="text-base">Sign in with your Email</CardTitle>
            <CardDescription>
              Enter the email address assigned to your cooperative membership to
              view your shares, loans, and submit receipts.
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

            <form onSubmit={handleEmailLogin} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="member-login-email">Assigned Email Address</Label>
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

              <Button
                type="submit"
                size="lg"
                className="w-full"
                disabled={authenticating}
              >
                {authenticating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Verifying
                    Email...
                  </>
                ) : (
                  <>
                    Sign In <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </Button>
            </form>

            <div className="flex items-start gap-2 rounded-xl border border-border/70 bg-muted/40 p-3 text-xs text-muted-foreground">
              <Lock className="h-3.5 w-3.5 shrink-0 mt-0.5 text-primary" />
              <span>
                Only email addresses registered by your cooperative officer can
                access this portal. Need help? Contact your cooperative admin to
                assign or update your email.
              </span>
            </div>
          </CardContent>
        </Card>

        {!memberOnly && onSwitchToAdmin && (
          <div className="text-center">
            <Button variant="ghost" size="sm" onClick={onSwitchToAdmin}>
              <ShieldCheck className="h-4 w-4" /> Switch to Admin / Officer View
            </Button>
          </div>
        )}
      </div>
    );
  }

  // --- Logged-In Member Dashboard ---
  const effectiveMaxLoan = Math.max(
    0,
    Math.min(summary.remainingLoanable, Math.max(0, stats.availableFundBalance))
  );

  return (
    <div className="space-y-6 animate-page-enter">
      {/* Member Hero Header */}
      <div className="relative overflow-hidden rounded-2xl border border-teal-700/15 bg-gradient-to-br from-teal-700 via-teal-700 to-emerald-800 p-5 sm:p-6 text-white shadow-sm">
        <div
          className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-white/10 blur-2xl"
          aria-hidden="true"
        />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5 min-w-0">
            <MemberAvatar
              name={summary.member.name}
              className="h-12 w-12 text-sm border-white/30 bg-white/20 text-white"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-xl sm:text-2xl font-bold tracking-tight">
                  {summary.member.name}
                </h1>
                <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-medium">
                  {summary.member.memberCode}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-teal-100/90 mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                {summary.member.email && (
                  <span className="inline-flex items-center gap-1 font-medium text-white/95">
                    <Mail className="h-3.5 w-3.5" /> {summary.member.email}
                  </span>
                )}
                {summary.member.email && <span className="opacity-60">•</span>}
                <span>
                  1 Share = {formatCurrency(shareValue, sym)} • FY{" "}
                  {data.settings.fiscalYear}
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 shrink-0">
            <Button
              size="sm"
              onClick={handleCopyLink}
              className="bg-white/15 text-white border border-white/25 hover:bg-white/25"
              title="Copy Member Portal link"
            >
              <Copy className="h-3.5 w-3.5" /> Portal Link
            </Button>
            <Button
              size="sm"
              onClick={() => openRequestModal("share_in")}
              className="bg-white text-teal-800 hover:bg-teal-50 shadow-sm"
            >
              <Send className="h-3.5 w-3.5" /> Send Request
            </Button>
            <Button
              size="sm"
              onClick={handleMemberSignOut}
              className="bg-white/10 text-white border border-white/20 hover:bg-white/20"
              title="Sign out"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Personal KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="animate-card-enter hover:-translate-y-0.5 hover:shadow-md">
          <div className="p-5 flex items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                My Share Capital
              </div>
              <div className="text-2xl font-bold tracking-tight text-emerald-700">
                {formatCurrency(summary.shareCapital, sym)}
              </div>
              <div className="text-xs text-muted-foreground">
                {summary.totalShares} confirmed shares
                {summary.pendingShareCount > 0 && (
                  <span className="ml-1.5 text-amber-700 font-medium">
                    (+{summary.pendingShareCount} pending)
                  </span>
                )}
              </div>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <Coins className="h-5 w-5" />
            </div>
          </div>
        </Card>

        <Card
          className="animate-card-enter hover:-translate-y-0.5 hover:shadow-md"
          style={{ animationDelay: "60ms" }}
        >
          <div className="p-5 flex items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                My Active Loan Balance
              </div>
              <div className="text-2xl font-bold tracking-tight">
                {formatCurrency(summary.activeLoanBalance, sym)}
              </div>
              <div className="text-xs text-muted-foreground">
                {formatCurrency(summary.totalRepaid, sym)} repaid
                {summary.pendingLoanAmount > 0 && (
                  <span className="ml-1.5 text-amber-700 font-medium">
                    • {formatCurrency(summary.pendingLoanAmount, sym)} pending
                  </span>
                )}
              </div>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <HandCoins className="h-5 w-5" />
            </div>
          </div>
        </Card>

        <Card
          className="animate-card-enter hover:-translate-y-0.5 hover:shadow-md"
          style={{ animationDelay: "120ms" }}
        >
          <div className="p-5 space-y-2">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  My Loanable Limit
                </div>
                <div className="text-2xl font-bold tracking-tight text-primary">
                  {formatCurrency(summary.remainingLoanable, sym)}
                </div>
                <div className="text-xs text-muted-foreground">
                  Max cap: {formatCurrency(summary.maxLoanLimit, sym)}
                </div>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <Wallet className="h-5 w-5" />
              </div>
            </div>
            <Progress value={summary.loanUtilizationPct} />
          </div>
        </Card>
      </div>

      {/* Cash In / Out History */}
      <Card className="animate-card-enter overflow-hidden">
        <div className="border-b p-4 sm:px-5 space-y-3.5">
          {/* Row 1: Title */}
          <div>
            <h2 className="text-base font-semibold tracking-tight">
              Cash In / Out History
            </h2>
            <p className="text-xs text-muted-foreground">
              All share deposits, loans, and repayments with status and
              receipts.
            </p>
          </div>

          {/* Row 2: Clean Filter Toolbar */}
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="inline-flex h-9 items-center rounded-lg border bg-muted/40 p-1 text-xs w-full sm:w-auto overflow-x-auto">
              {(
                [
                  { id: "all", label: `All (${cashHistory.length})` },
                  { id: "in", label: "Cash In" },
                  { id: "out", label: "Cash Out" },
                  {
                    id: "pending",
                    label:
                      pendingReqCount > 0
                        ? `Pending (${pendingReqCount})`
                        : "Pending",
                  },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFlowFilter(f.id)}
                  className={`flex-1 sm:flex-none whitespace-nowrap rounded-md px-3 py-1 font-medium transition-all cursor-pointer ${
                    flowFilter === f.id
                      ? "bg-primary text-primary-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="w-full sm:w-44 shrink-0">
              <Select
                value={typeFilter}
                onChange={(e) =>
                  setTypeFilter(
                    e.target.value as "all" | "share_in" | "loan" | "repayment"
                  )
                }
                className="h-9 text-xs"
                aria-label="Filter by transaction type"
              >
                <option value="all">All Types</option>
                <option value="share_in">Share Deposit</option>
                <option value="loan">Loan</option>
                <option value="repayment">Loan Repayment</option>
              </Select>
            </div>
          </div>
        </div>

        <div className="p-0 sm:p-5">
          {filteredHistory.length === 0 ? (
            <EmptyState
              icon={Wallet}
              title="No transactions match this filter"
              description="Submit a share deposit, loan request, or repayment proof to see it here."
              action={
                <Button size="sm" onClick={() => openRequestModal("share_in")}>
                  <Send className="h-3.5 w-3.5" /> Send Request
                </Button>
              }
            />
          ) : (
            <>
              {/* Desktop / Tablet Table */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Cash Flow</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead>Timestamp</TableHead>
                      <TableHead>Receipt</TableHead>
                      <TableHead>Remarks</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredHistory.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell>
                          {item.flow === "in" ? (
                            <Badge variant="success" className="gap-1">
                              <ArrowDownLeft className="h-3 w-3" /> Cash In
                            </Badge>
                          ) : (
                            <Badge variant="warning" className="gap-1">
                              <ArrowUpRight className="h-3 w-3" /> Cash Out
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="font-medium whitespace-nowrap">
                          {item.typeLabel}
                        </TableCell>
                        <TableCell>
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
                          className={`text-right font-bold tabular-nums whitespace-nowrap ${
                            item.flow === "in"
                              ? "text-emerald-700"
                              : "text-foreground"
                          }`}
                        >
                          {item.flow === "in" ? "+" : "-"}
                          {formatCurrency(item.amount, sym)}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                          {formatHumanTimestamp(item.timestamp)}
                        </TableCell>
                        <TableCell>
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
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              —
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="max-w-[220px] truncate text-xs text-muted-foreground">
                          {item.remarks}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile Stacked Cards */}
              <div className="divide-y md:hidden">
                {filteredHistory.map((item) => (
                  <div key={item.id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {item.flow === "in" ? (
                            <Badge variant="success" className="gap-1">
                              <ArrowDownLeft className="h-3 w-3" /> Cash In
                            </Badge>
                          ) : (
                            <Badge variant="warning" className="gap-1">
                              <ArrowUpRight className="h-3 w-3" /> Cash Out
                            </Badge>
                          )}
                          <span className="text-sm font-semibold">
                            {item.typeLabel}
                          </span>
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {formatHumanTimestamp(item.timestamp)}
                        </div>
                      </div>
                      <div className="text-right">
                        <div
                          className={`text-sm font-bold tabular-nums ${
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
                            <Badge variant="warning">Pending</Badge>
                          ) : item.status === "rejected" ? (
                            <Badge variant="destructive">Rejected</Badge>
                          ) : (
                            <Badge variant="success">Confirmed</Badge>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <span className="truncate text-xs text-muted-foreground">
                        {item.remarks}
                      </span>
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
                          className="h-7 px-2.5 text-xs shrink-0"
                        >
                          <Paperclip className="h-3 w-3" /> Receipt
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </Card>

      {/* Send Request for Confirmation Dialog */}
      <Dialog
        open={reqOpen}
        onOpenChange={setReqOpen}
        title="Send Request for Confirmation"
        description={
          data.settings.appsScriptUrl
            ? "Attach a receipt or proof image — it will be saved directly to Google Drive."
            : "Attach a receipt image (connect Google Sheets in Settings to save files to Google Drive)."
        }
      >
        <form onSubmit={handleSubmitRequest} className="space-y-4">
          {reqError && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{reqError}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="req-kind">Request Type</Label>
            <Select
              id="req-kind"
              value={reqKind}
              onChange={(e) => setReqKind(e.target.value as RequestKind)}
            >
              <option value="share_in">Share Deposit (Add Shares)</option>
              <option value="loan">Loan Request</option>
              <option value="repayment">Loan Repayment Proof</option>
            </Select>
          </div>

          {reqKind === "share_in" ? (
            <>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="req-shares">Number of Shares</Label>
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
                <div className="space-y-1.5">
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
              <div className="rounded-xl border bg-muted/40 p-3 flex items-center justify-between text-xs">
                <span className="text-muted-foreground">
                  Total Payment ({Math.max(0, Math.floor(Number(sharesCount) || 0))} ×{" "}
                  {formatCurrency(shareValue, sym)})
                </span>
                <span className="text-base font-bold text-primary">
                  {formatCurrency(
                    Math.max(0, Math.floor(Number(sharesCount) || 0)) *
                      shareValue,
                    sym
                  )}
                </span>
              </div>
            </>
          ) : (
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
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
              <div className="space-y-1.5">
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
            <Label>Attachment Image (Proof / Receipt)</Label>
            <label className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-muted/30 p-4 text-center cursor-pointer transition-colors hover:border-primary/50 hover:bg-muted/50">
              {previewUrl ? (
                <div className="space-y-2 w-full">
                  <img
                    src={previewUrl}
                    alt="Receipt preview"
                    className="mx-auto max-h-40 rounded-lg object-contain border bg-card"
                  />
                  <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                    <ImageIcon className="h-3.5 w-3.5" />
                    <span className="truncate max-w-[240px]">{file?.name}</span>
                  </div>
                </div>
              ) : (
                <>
                  <Upload className="h-5 w-5 text-muted-foreground" />
                  <div className="text-xs text-muted-foreground">
                    <span className="font-medium text-primary">
                      Click to upload image
                    </span>{" "}
                    (JPG, PNG, WEBP)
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

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={uploading}
              onClick={() => setReqOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={uploading}>
              {uploading ? "Uploading to Drive..." : "Submit for Confirmation"}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Attachment Viewer Dialog */}
      <ReceiptDialog
        attachment={viewingAttachment}
        onClose={() => setViewingAttachment(null)}
      />
    </div>
  );
}
