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

  const memberMap = React.useMemo(
    () => new Map(memberSummaries.map((s) => [s.member.id, s])),
    [memberSummaries]
  );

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

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-3.5 sm:gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card
          className="animate-card-enter hover:-translate-y-0.5 hover:shadow-md hover:border-teal-200/80"
          style={{ animationDelay: "40ms" }}
        >
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Total Share Capital
            </CardTitle>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-teal-100">
              <Coins className="h-4.5 w-4.5" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="font-display text-2xl font-bold tracking-tight tabular-nums">
              {formatCurrency(stats.totalShareCapital, sym)}
            </div>
            <p className="mt-1 text-xs text-muted-foreground tabular-nums">
              {stats.totalShares.toLocaleString()} shares across{" "}
              {stats.activeMembers} active members
            </p>
          </CardContent>
        </Card>

        <Card
          className="animate-card-enter hover:-translate-y-0.5 hover:shadow-md hover:border-amber-200/80"
          style={{ animationDelay: "90ms" }}
        >
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Active Loans Balance
            </CardTitle>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600 ring-1 ring-amber-100">
              <HandCoins className="h-4.5 w-4.5" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="font-display text-2xl font-bold tracking-tight tabular-nums">
              {formatCurrency(stats.activeLoansOutstanding, sym)}
            </div>
            <p className="mt-1 text-xs text-muted-foreground tabular-nums">
              {formatCurrency(stats.totalRepayments, sym)} repaid of{" "}
              {formatCurrency(stats.totalLoansDisbursed, sym)}
            </p>
          </CardContent>
        </Card>

        <Card
          className="animate-card-enter hover:-translate-y-0.5 hover:shadow-md hover:border-emerald-200/80"
          style={{ animationDelay: "140ms" }}
        >
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Available Co-op Fund
            </CardTitle>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100">
              <Wallet className="h-4.5 w-4.5" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="font-display text-2xl font-bold tracking-tight text-emerald-700 tabular-nums">
              {formatCurrency(stats.availableFundBalance, sym)}
            </div>
            <p className="mt-1 text-xs text-muted-foreground tabular-nums">
              {liquidityPct}% liquid • {deployedPct}% loaned out
            </p>
          </CardContent>
        </Card>

        <Card
          className={`animate-card-enter hover:-translate-y-0.5 hover:shadow-md ${
            stats.totalPendingConfirmations > 0
              ? "border-amber-200 bg-gradient-to-br from-amber-50/70 to-card"
              : "hover:border-slate-300/80"
          }`}
          style={{ animationDelay: "190ms" }}
        >
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Pending Confirmations
            </CardTitle>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100/80 text-amber-700 ring-1 ring-amber-200/70">
              <Clock className="h-4.5 w-4.5" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline gap-2 tabular-nums">
              <span className="font-display text-2xl font-bold tracking-tight">
                {stats.totalPendingConfirmations}
              </span>
              {stats.pendingLoansAmount > 0 && (
                <span className="text-sm font-semibold text-amber-700">
                  ({formatCurrency(stats.pendingLoansAmount, sym)})
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {stats.totalPendingConfirmations === 0
                ? "All member requests reviewed"
                : `${stats.pendingSharesCount} shares • ${stats.pendingLoansCount} loans • ${stats.pendingRepaymentsCount} repayments`}
            </p>
          </CardContent>
        </Card>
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
        <Card className="border-amber-200/80 animate-card-enter">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                Pending Member Confirmations
                <Badge variant="warning">
                  {pendingLoans.length + pendingShares.length}
                </Badge>
              </CardTitle>
              <CardDescription>
                Verify receipts and approve member share deposits, loan
                requests, and repayments.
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
          <CardContent className="space-y-3">
            {pendingShares.map((sh) => {
              const summary = memberMap.get(sh.memberId);
              const memberName = summary?.member.name ?? "Unknown Member";
              return (
                <div
                  key={sh.id}
                  className="flex flex-col gap-3 rounded-xl border bg-background/70 p-3.5 transition-all duration-150 hover:border-amber-300/80 hover:bg-card sm:flex-row sm:items-center sm:justify-between"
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
                  className="flex flex-col gap-3 rounded-xl border bg-background/70 p-3.5 transition-all duration-150 hover:border-amber-300/80 hover:bg-card sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <MemberAvatar name={memberName} className="mt-0.5" />
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-sm">
                          {memberName}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {summary?.member.memberCode}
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
                            memberCode: summary?.member.memberCode,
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
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <Users className="h-4 w-4 text-primary" />
              Member Balances &amp; Loan Capacity
            </CardTitle>
            <CardDescription>
              Max loanable per member is capped at{" "}
              {Math.round(data.settings.maxLoanMultiplier * 100)}% of their
              share capital.
            </CardDescription>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onNavigate("members")}
            className="shrink-0"
          >
            Manage <ArrowRight className="h-3.5 w-3.5" />
          </Button>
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
                    {memberSummaries.map((s) => (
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
                              <div className="text-xs text-muted-foreground whitespace-nowrap">
                                <span className="font-mono">
                                  {s.member.memberCode}
                                </span>
                                {s.pendingLoanCount > 0 && (
                                  <span className="ml-2 text-amber-700 font-medium">
                                    • {s.pendingLoanCount} pending
                                  </span>
                                )}
                              </div>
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
                                  ? "bg-amber-500"
                                  : "bg-primary"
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
                {memberSummaries.map((s) => (
                  <div
                    key={s.member.id}
                    className="rounded-xl border bg-background/40 p-3.5 space-y-2.5 transition-colors hover:bg-card"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <MemberAvatar name={s.member.name} size="sm" />
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-sm">
                            {s.member.name}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {s.member.memberCode} • {s.totalShares} shares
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
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div className="rounded-lg bg-muted/60 p-2">
                        <div className="text-muted-foreground">Shares</div>
                        <div className="font-semibold text-emerald-700 mt-0.5">
                          {formatCurrency(s.shareCapital, sym)}
                        </div>
                      </div>
                      <div className="rounded-lg bg-muted/60 p-2">
                        <div className="text-muted-foreground">Loan Bal.</div>
                        <div className="font-semibold mt-0.5">
                          {formatCurrency(s.activeLoanBalance, sym)}
                        </div>
                      </div>
                      <div className="rounded-lg bg-muted/60 p-2">
                        <div className="text-muted-foreground">Loanable</div>
                        <div className="font-semibold mt-0.5">
                          {formatCurrency(s.remainingLoanable, sym)}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Progress value={s.loanUtilizationPct} />
                      <span className="text-xs text-muted-foreground w-9 text-right">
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
