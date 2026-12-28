"use client";

import React from "react";
import {
  Users,
  Coins,
  HandCoins,
  Clock,
  Wallet,
  Check,
  X,
  ArrowRight,
  TrendingUp,
  Plus,
  Paperclip,
  ChevronRight,
  Search,
} from "lucide-react";
import { useCoop } from "@/context/coop-context";
import { formatCurrency, formatDate } from "@/lib/utils";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { MemberAvatar } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/empty-state";
import {
  ReceiptAttachment,
  ReceiptDialog,
} from "@/components/coop/receipt-dialog";
import {
  ApproveLoanDialog,
  ApprovingLoanTarget,
} from "@/components/coop/approve-loan-dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface DashboardViewProps {
  onNavigate: (
    tab: "dashboard" | "members" | "shares" | "loans" | "settings"
  ) => void;
}

export function DashboardView({ onNavigate }: DashboardViewProps) {
  const {
    data,
    stats,
    memberSummaries,
    updateLoanStatus,
    updateShareStatus,
  } = useCoop();
  const sym = data.settings.currencySymbol;

  const pendingLoans = data.loans.filter((l) => l.status === "pending");
  const pendingShares = data.shares.filter((s) => s.status === "pending");
  const [viewingReceipt, setViewingReceipt] =
    React.useState<ReceiptAttachment | null>(null);
  const [approvingLoan, setApprovingLoan] =
    React.useState<ApprovingLoanTarget | null>(null);
  const [memberQuery, setMemberQuery] = React.useState("");

  const memberMap = React.useMemo(
    () => new Map(memberSummaries.map((s) => [s.member.id, s])),
    [memberSummaries]
  );

  const filteredMemberSummaries = React.useMemo(() => {
    const q = memberQuery.trim().toLowerCase();
    if (!q) return memberSummaries;
    return memberSummaries.filter((s) =>
      s.member.name.toLowerCase().includes(q)
    );
  }, [memberSummaries, memberQuery]);

  const deployedPct =
    stats.totalShareCapital > 0
      ? Math.min(
          100,
          Math.round(
            (stats.activeLoansOutstanding / stats.totalShareCapital) * 100
          )
        )
      : 0;
  const liquidityPct = Math.max(0, 100 - deployedPct);

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-teal-700/15 bg-gradient-to-br from-teal-700 via-teal-700 to-emerald-800 p-5 sm:p-6 text-white shadow-[0_8px_28px_rgba(15,118,110,0.18)] animate-card-enter">
        <div
          className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-white/12 blur-2xl animate-float-slow"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-16 left-1/3 h-40 w-40 rounded-full bg-emerald-300/15 blur-2xl"
          aria-hidden="true"
        />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-teal-50 backdrop-blur-xs tabular-nums">
              <span>FY {data.settings.fiscalYear}</span>
              <span className="opacity-60">•</span>
              <span>
                1 Share = {formatCurrency(data.settings.shareValue, sym)}
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              {data.settings.coopName}
            </h1>
            <p className="text-xs sm:text-sm text-teal-100/90 tabular-nums">
              {stats.activeMembers} active members •{" "}
              {stats.totalShares.toLocaleString()} total shares • Max loan{" "}
              {Math.round(data.settings.maxLoanMultiplier * 100)}% of shares
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <Button
              size="sm"
              onClick={() => onNavigate("members")}
              className="flex-1 sm:flex-none bg-white/15 text-white border border-white/25 hover:bg-white/25 backdrop-blur-xs"
            >
              <Users className="h-4 w-4" /> Manage Members
            </Button>
            {stats.totalPendingConfirmations > 0 && (
              <Button
                size="sm"
                onClick={() =>
                  onNavigate(
                    stats.pendingLoansCount + stats.pendingRepaymentsCount > 0
                      ? "loans"
                      : "shares"
                  )
                }
                className="flex-1 sm:flex-none bg-white text-teal-800 hover:bg-teal-50 shadow-sm"
              >
                <Clock className="h-4 w-4" /> Review Pending (
                {stats.totalPendingConfirmations})
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* KPI Cards (2-up compact grid on mobile, 4-up on xl+) */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <button
          type="button"
          onClick={() => onNavigate("shares")}
          className="group relative overflow-hidden rounded-2xl border border-border/80 bg-card text-left shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-teal-200 hover:shadow-md active:scale-[0.99] cursor-pointer animate-card-enter focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          style={{ animationDelay: "40ms" }}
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
            <div>
              <div className="font-display text-lg sm:text-2xl font-bold tracking-tight text-foreground tabular-nums truncate">
                {formatCurrency(stats.totalShareCapital, sym)}
              </div>
              <div className="mt-1 flex items-center justify-between gap-1 text-[11px] text-muted-foreground tabular-nums">
                <span className="truncate">
                  {stats.totalShares.toLocaleString()} sh • {stats.activeMembers}{" "}
                  active
                </span>
                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-teal-700 opacity-70 transition-transform group-hover:translate-x-0.5 group-hover:opacity-100" />
              </div>
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("loans")}
          className="group relative overflow-hidden rounded-2xl border border-border/80 bg-card text-left shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-200 hover:shadow-md active:scale-[0.99] cursor-pointer animate-card-enter focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          style={{ animationDelay: "80ms" }}
        >
          <div className="h-1 w-full bg-gradient-to-r from-amber-400 to-orange-500" />
          <div className="p-3.5 sm:p-5 flex flex-col justify-between h-[calc(100%-4px)] gap-2.5">
            <div className="flex items-start justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground leading-tight">
                Active Loans
              </span>
              <div className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 ring-1 ring-amber-100 transition-transform duration-200 group-hover:scale-105">
                <HandCoins className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
              </div>
            </div>
            <div>
              <div className="font-display text-lg sm:text-2xl font-bold tracking-tight text-foreground tabular-nums truncate">
                {formatCurrency(stats.activeLoansOutstanding, sym)}
              </div>
              <div className="mt-1 flex items-center justify-between gap-1 text-[11px] text-muted-foreground tabular-nums">
                <span className="truncate">
                  {formatCurrency(stats.totalRepayments, sym)} repaid
                </span>
                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-amber-700 opacity-70 transition-transform group-hover:translate-x-0.5 group-hover:opacity-100" />
              </div>
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("shares")}
          className="group relative overflow-hidden rounded-2xl border border-border/80 bg-card text-left shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-200 hover:shadow-md active:scale-[0.99] cursor-pointer animate-card-enter focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          style={{ animationDelay: "120ms" }}
        >
          <div className="h-1 w-full bg-gradient-to-r from-emerald-500 to-teal-600" />
          <div className="p-3.5 sm:p-5 flex flex-col justify-between h-[calc(100%-4px)] gap-2.5">
            <div className="flex items-start justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground leading-tight">
                Available Fund
              </span>
              <div className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100 transition-transform duration-200 group-hover:scale-105">
                <Wallet className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
              </div>
            </div>
            <div>
              <div className="font-display text-lg sm:text-2xl font-bold tracking-tight text-emerald-700 tabular-nums truncate">
                {formatCurrency(stats.availableFundBalance, sym)}
              </div>
              <div className="mt-1 flex items-center justify-between gap-1 text-[11px] text-muted-foreground tabular-nums">
                <span className="truncate">
                  {liquidityPct}% liquid • {deployedPct}% out
                </span>
                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-emerald-700 opacity-70 transition-transform group-hover:translate-x-0.5 group-hover:opacity-100" />
              </div>
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            onNavigate(
              stats.pendingLoansCount + stats.pendingRepaymentsCount > 0
                ? "loans"
                : "shares"
            )
          }
          className={`group relative overflow-hidden rounded-2xl border text-left shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:scale-[0.99] cursor-pointer animate-card-enter focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
            stats.totalPendingConfirmations > 0
              ? "border-amber-200 bg-gradient-to-br from-amber-50/70 to-card hover:border-amber-300"
              : "border-border/80 bg-card hover:border-slate-300/80"
          }`}
          style={{ animationDelay: "160ms" }}
        >
          <div
            className={`h-1 w-full bg-gradient-to-r ${
              stats.totalPendingConfirmations > 0
                ? "from-amber-500 to-orange-500"
                : "from-slate-200 to-slate-300"
            }`}
          />
          <div className="p-3.5 sm:p-5 flex flex-col justify-between h-[calc(100%-4px)] gap-2.5">
            <div className="flex items-start justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground leading-tight">
                Pending
              </span>
              <div className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100/80 text-amber-700 ring-1 ring-amber-200/70 transition-transform duration-200 group-hover:scale-105">
                <Clock className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
              </div>
            </div>
            <div>
              <div className="flex items-baseline gap-1.5 tabular-nums">
                <span className="font-display text-lg sm:text-2xl font-bold tracking-tight text-foreground">
                  {stats.totalPendingConfirmations}
                </span>
                {stats.pendingLoansAmount > 0 && (
                  <span className="truncate text-xs font-semibold text-amber-700">
                    ({formatCurrency(stats.pendingLoansAmount, sym)})
                  </span>
                )}
              </div>
              <div className="mt-1 flex items-center justify-between gap-1 text-[11px] text-muted-foreground">
                <span className="truncate">
                  {stats.totalPendingConfirmations === 0
                    ? "All reviewed"
                    : `${stats.pendingSharesCount} sh • ${stats.pendingLoansCount} ln • ${stats.pendingRepaymentsCount} rep`}
                </span>
                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-amber-700 opacity-70 transition-transform group-hover:translate-x-0.5 group-hover:opacity-100" />
              </div>
            </div>
          </div>
        </button>
      </div>

      {/* Co-op Fund Allocation Bar */}
      <Card
        className="animate-card-enter"
        style={{ animationDelay: "220ms" }}
      >
        <div className="p-4 sm:p-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between mb-2.5">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <TrendingUp className="h-4 w-4 text-primary" />
              Co-op Fund Liquidity Health
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                Loaned Out ({deployedPct}%)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                Available Cash ({liquidityPct}%)
              </span>
            </div>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-emerald-100 flex">
            <div
              className="h-full bg-amber-500 transition-all duration-500 ease-out"
              style={{ width: `${deployedPct}%` }}
            />
            <div
              className="h-full bg-emerald-500 transition-all duration-500 ease-out"
              style={{ width: `${liquidityPct}%` }}
            />
          </div>
        </div>
      </Card>

      {/* Pending Confirmations Queue (Shares, Loans & Repayments) */}
      {(pendingLoans.length > 0 || pendingShares.length > 0) && (
        <Card className="border-amber-200/90 overflow-hidden animate-card-enter">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3 border-b bg-gradient-to-r from-amber-50/70 via-card to-card">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                Pending Confirmations
                <Badge variant="warning">
                  {pendingLoans.length + pendingShares.length}
                </Badge>
              </CardTitle>
              <CardDescription>
                Verify receipts and approve member submissions.
              </CardDescription>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onNavigate("loans")}
              className="shrink-0"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </CardHeader>
          <CardContent className="space-y-3 pt-4">
            {pendingShares.map((sh) => {
              const summary = memberMap.get(sh.memberId);
              const memberName = summary?.member.name ?? "Unknown Member";
              return (
                <div
                  key={sh.id}
                  className="flex flex-col gap-3 rounded-xl border border-border/80 border-l-[3px] border-l-amber-400 bg-card p-3.5 transition-all duration-150 hover:border-amber-300/80 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <MemberAvatar name={memberName} className="mt-0.5" />
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-sm">
                          {memberName}
                        </span>
                        <Badge variant="info">Share Deposit</Badge>
                        {sh.attachmentUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              setViewingReceipt({
                                url: sh.attachmentUrl!,
                                name: sh.attachmentName || "Share Receipt",
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-xs font-medium text-teal-700 hover:bg-teal-100 cursor-pointer"
                          >
                            <Paperclip className="h-3 w-3" /> View Receipt
                          </button>
                        )}
                      </div>
                      <p className="text-sm text-foreground">
                        Submitted{" "}
                        <span className="font-semibold text-emerald-700">
                          +{sh.shares} share(s) (
                          {formatCurrency(
                            sh.shares * data.settings.shareValue,
                            sym
                          )}
                          )
                        </span>{" "}
                        •{" "}
                        <span className="text-muted-foreground">
                          {sh.notes || "No notes"}
                        </span>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Filed {formatDate(sh.date)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => updateShareStatus(sh.id, "rejected")}
                      className="flex-1 sm:flex-none text-rose-700 hover:text-rose-800 hover:bg-rose-50 hover:border-rose-200"
                    >
                      <X className="h-3.5 w-3.5" /> Reject
                    </Button>
                    <Button
                      size="sm"
                      variant="success"
                      onClick={() => updateShareStatus(sh.id, "approved")}
                      className="flex-1 sm:flex-none"
                    >
                      <Check className="h-3.5 w-3.5" /> Confirm
                    </Button>
                  </div>
                </div>
              );
            })}

            {pendingLoans.map((loan) => {
              const summary = memberMap.get(loan.memberId);
              const isRepayment = loan.type === "repayment";
              const withinLimit = summary
                ? summary.activeLoanBalance + loan.amount <=
                  summary.maxLoanLimit
                : false;
              const memberName = summary?.member.name ?? "Unknown Member";
              return (
                <div
                  key={loan.id}
                  className="flex flex-col gap-3 rounded-xl border border-border/80 border-l-[3px] border-l-amber-400 bg-card p-3.5 transition-all duration-150 hover:border-amber-300/80 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <MemberAvatar name={memberName} className="mt-0.5" />
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-sm">
                          {memberName}
                        </span>
                        {isRepayment ? (
                          <Badge variant="info">Loan Repayment</Badge>
                        ) : (
                          <Badge
                            variant={withinLimit ? "success" : "destructive"}
                          >
                            {withinLimit
                              ? "Within Share Cap"
                              : "Exceeds Share Cap"}
                          </Badge>
                        )}
                        {loan.attachmentUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              setViewingReceipt({
                                url: loan.attachmentUrl!,
                                name: loan.attachmentName || "Loan Receipt",
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-xs font-medium text-teal-700 hover:bg-teal-100 cursor-pointer"
                          >
                            <Paperclip className="h-3 w-3" /> View Receipt
                          </button>
                        )}
                      </div>
                      <p className="text-sm text-foreground">
                        {isRepayment ? "Repayment proof " : "Requested "}
                        <span className="font-semibold">
                          {formatCurrency(loan.amount, sym)}
                        </span>{" "}
                        •{" "}
                        <span className="text-muted-foreground">
                          {loan.purpose || "No purpose specified"}
                        </span>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Share Cap:{" "}
                        {formatCurrency(summary?.maxLoanLimit ?? 0, sym)} •
                        Active Loan:{" "}
                        {formatCurrency(summary?.activeLoanBalance ?? 0, sym)} •
                        Filed {formatDate(loan.date)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => updateLoanStatus(loan.id, "rejected")}
                      className="flex-1 sm:flex-none text-rose-700 hover:text-rose-800 hover:bg-rose-50 hover:border-rose-200"
                    >
                      <X className="h-3.5 w-3.5" /> Reject
                    </Button>
                    <Button
                      size="sm"
                      variant="success"
                      onClick={() => {
                        if (isRepayment) {
                          updateLoanStatus(loan.id, "paid");
                        } else {
                          setApprovingLoan({
                            loan,
                            memberName,
                          });
                        }
                      }}
                      className="flex-1 sm:flex-none"
                    >
                      <Check className="h-3.5 w-3.5" />{" "}
                      {isRepayment ? "Confirm" : "Approve"}
                    </Button>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* Member Balances Summary */}
      <Card className="animate-card-enter">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <Users className="h-4 w-4 text-primary" />
              Member Balances &amp; Loan Capacity
            </CardTitle>
            <CardDescription>
              Max loanable capped at{" "}
              {Math.round(data.settings.maxLoanMultiplier * 100)}% of share
              capital.
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            {memberSummaries.length >= 5 && (
              <div className="relative flex-1 sm:w-48">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <input
                  type="text"
                  value={memberQuery}
                  onChange={(e) => setMemberQuery(e.target.value)}
                  placeholder="Filter member..."
                  className="h-8 w-full rounded-lg border border-input bg-card pl-8 pr-7 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                />
                {memberQuery && (
                  <button
                    type="button"
                    onClick={() => setMemberQuery("")}
                    aria-label="Clear filter"
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onNavigate("members")}
              className="shrink-0 h-8"
            >
              Manage <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {memberSummaries.length === 0 ? (
            <EmptyState
              icon={Users}
              title="No members yet"
              description="Add your first cooperative member to start tracking shares and loan limits."
              action={
                <Button size="sm" onClick={() => onNavigate("members")}>
                  <Plus className="h-4 w-4" /> Add Member
                </Button>
              }
            />
          ) : filteredMemberSummaries.length === 0 ? (
            <EmptyState
              icon={Search}
              title="No matching members"
              description="Try another name or clear your search."
              action={
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setMemberQuery("")}
                >
                  Clear Filter
                </Button>
              }
            />
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden lg:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Member</TableHead>
                      <TableHead className="text-right">Shares &amp; Capital</TableHead>
                      <TableHead className="text-right">Loan Balance</TableHead>
                      <TableHead className="text-right">Remaining Cap</TableHead>
                      <TableHead className="w-[160px]">Utilization</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredMemberSummaries.map((s) => (
                      <TableRow key={s.member.id}>
                        <TableCell className="max-w-[260px]">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <MemberAvatar name={s.member.name} size="sm" />
                            <div className="min-w-0 flex-1">
                              <div
                                className="truncate font-medium"
                                title={s.member.name}
                              >
                                {s.member.name}
                              </div>
                              {s.pendingLoanCount > 0 && (
                                <div className="text-xs text-amber-700 font-medium whitespace-nowrap">
                                  {s.pendingLoanCount} pending
                                </div>
                              )}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-right whitespace-nowrap tabular-nums">
                          <div className="font-semibold text-emerald-700">
                            {formatCurrency(s.shareCapital, sym)}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {s.totalShares.toLocaleString()} shares
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-medium whitespace-nowrap tabular-nums">
                          {formatCurrency(s.activeLoanBalance, sym)}
                        </TableCell>
                        <TableCell className="text-right text-muted-foreground whitespace-nowrap tabular-nums">
                          {formatCurrency(s.remainingLoanable, sym)}
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <Progress
                              value={s.loanUtilizationPct}
                              indicatorClassName={
                                s.loanUtilizationPct >= 85
                                  ? "bg-rose-500"
                                  : s.loanUtilizationPct >= 60
                                  ? "bg-amber-500"
                                  : "bg-emerald-600"
                              }
                            />
                            <span className="w-9 text-right text-xs text-muted-foreground tabular-nums">
                              {s.loanUtilizationPct}%
                            </span>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile & Tablet Responsive Cards */}
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:hidden">
                {filteredMemberSummaries.map((s) => (
                  <div
                    key={s.member.id}
                    className="rounded-xl border border-border/80 bg-card/80 p-3.5 space-y-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors hover:bg-card"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <MemberAvatar name={s.member.name} size="sm" />
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-sm">
                            {s.member.name}
                          </div>
                          <div className="text-xs text-muted-foreground tabular-nums">
                            {s.totalShares} shares
                          </div>
                        </div>
                      </div>
                      <Badge
                        variant={
                          s.member.status === "active" ? "success" : "secondary"
                        }
                      >
                        {s.member.status}
                      </Badge>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
                      <div className="rounded-lg bg-muted/60 p-2">
                        <div className="text-[10px] font-medium uppercase text-muted-foreground">
                          Shares
                        </div>
                        <div className="font-semibold text-emerald-700 mt-0.5 truncate">
                          {formatCurrency(s.shareCapital, sym)}
                        </div>
                      </div>
                      <div className="rounded-lg bg-muted/60 p-2">
                        <div className="text-[10px] font-medium uppercase text-muted-foreground">
                          Loan Bal.
                        </div>
                        <div className="font-semibold mt-0.5 truncate">
                          {formatCurrency(s.activeLoanBalance, sym)}
                        </div>
                      </div>
                      <div className="rounded-lg bg-muted/60 p-2">
                        <div className="text-[10px] font-medium uppercase text-muted-foreground">
                          Loanable
                        </div>
                        <div className="font-semibold text-primary mt-0.5 truncate">
                          {formatCurrency(s.remainingLoanable, sym)}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Progress
                        value={s.loanUtilizationPct}
                        indicatorClassName={
                          s.loanUtilizationPct >= 85
                            ? "bg-rose-500"
                            : s.loanUtilizationPct >= 60
                            ? "bg-amber-500"
                            : "bg-emerald-600"
                        }
                      />
                      <span className="text-xs font-medium text-muted-foreground w-9 text-right tabular-nums">
                        {s.loanUtilizationPct}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <ReceiptDialog
        attachment={viewingReceipt}
        onClose={() => setViewingReceipt(null)}
      />

      <ApproveLoanDialog
        target={approvingLoan}
        currencySymbol={sym}
        fiscalYear={data.settings.fiscalYear}
        onClose={() => setApprovingLoan(null)}
        onConfirm={(loanId, dueDate) =>
          updateLoanStatus(loanId, "approved", dueDate)
        }
      />
    </div>
  );
}
