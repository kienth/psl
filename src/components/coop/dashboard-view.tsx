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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface DashboardViewProps {
  onNavigate: (tab: "dashboard" | "members" | "shares" | "loans" | "settings") => void;
}

export function DashboardView({ onNavigate }: DashboardViewProps) {
  const { data, stats, memberSummaries, updateLoanStatus } = useCoop();
  const sym = data.settings.currencySymbol;

  const pendingLoans = data.loans.filter(
    (l) => l.type === "loan" && l.status === "pending"
  );

  const memberMap = React.useMemo(() => {
    const map = new Map(memberSummaries.map((s) => [s.member.id, s]));
    return map;
  }, [memberSummaries]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Overview</h1>
          <p className="text-sm text-muted-foreground">
            FY {data.settings.fiscalYear} • Fixed share value:{" "}
            <span className="font-medium text-foreground">
              {formatCurrency(data.settings.shareValue, sym)} / share
            </span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => onNavigate("shares")}>
            + Record Share
          </Button>
          <Button size="sm" onClick={() => onNavigate("loans")}>
            + Request Loan
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Share Capital
            </CardTitle>
            <Coins className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatCurrency(stats.totalShareCapital, sym)}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {stats.totalShares.toLocaleString()} total shares across{" "}
              {stats.activeMembers} active members
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Active Loans Balance
            </CardTitle>
            <HandCoins className="h-4 w-4 text-amber-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatCurrency(stats.activeLoansOutstanding, sym)}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {formatCurrency(stats.totalRepayments, sym)} repaid of{" "}
              {formatCurrency(stats.totalLoansDisbursed, sym)} disbursed
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Available Co-op Fund
            </CardTitle>
            <Wallet className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-700">
              {formatCurrency(stats.availableFundBalance, sym)}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Share capital minus active loans
            </p>
          </CardContent>
        </Card>

        <Card className={stats.pendingLoansCount > 0 ? "border-amber-200 bg-amber-50/30" : ""}>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Pending Approvals
            </CardTitle>
            <Clock className="h-4 w-4 text-amber-600" />
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold">{stats.pendingLoansCount}</span>
              <span className="text-sm font-medium text-amber-700">
                ({formatCurrency(stats.pendingLoansAmount, sym)})
              </span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {stats.pendingLoansCount === 0
                ? "All loan requests reviewed"
                : "Awaiting officer approval"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Pending Loan Approvals Queue */}
      {pendingLoans.length > 0 && (
        <Card className="border-amber-200/80">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                Pending Loan Approvals
                <Badge variant="warning">{pendingLoans.length}</Badge>
              </CardTitle>
              <CardDescription>
                Review requests against each member&apos;s year-end share limit.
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
            {pendingLoans.map((loan) => {
              const summary = memberMap.get(loan.memberId);
              const withinLimit = summary
                ? summary.activeLoanBalance + loan.amount <= summary.maxLoanLimit
                : false;
              return (
                <div
                  key={loan.id}
                  className="flex flex-col gap-3 rounded-lg border bg-background/60 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-sm">
                        {summary?.member.name ?? "Unknown Member"}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {summary?.member.memberCode}
                      </span>
                      <Badge variant={withinLimit ? "success" : "destructive"}>
                        {withinLimit ? "Within Share Cap" : "Exceeds Share Cap"}
                      </Badge>
                    </div>
                    <p className="text-sm text-foreground">
                      Requested{" "}
                      <span className="font-semibold">
                        {formatCurrency(loan.amount, sym)}
                      </span>{" "}
                      •{" "}
                      <span className="text-muted-foreground">
                        {loan.purpose || "No purpose specified"}
                      </span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Share Cap: {formatCurrency(summary?.maxLoanLimit ?? 0, sym)} •
                      Active Loan: {formatCurrency(summary?.activeLoanBalance ?? 0, sym)} •
                      Filed {formatDate(loan.date)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => updateLoanStatus(loan.id, "rejected")}
                      className="flex-1 sm:flex-none text-rose-700 hover:text-rose-800 hover:bg-rose-50"
                    >
                      <X className="h-3.5 w-3.5" /> Reject
                    </Button>
                    <Button
                      size="sm"
                      variant="success"
                      onClick={() => updateLoanStatus(loan.id, "approved")}
                      className="flex-1 sm:flex-none"
                    >
                      <Check className="h-3.5 w-3.5" /> Approve
                    </Button>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* Member Balances Summary */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <Users className="h-4 w-4 text-primary" />
              Member Balances &amp; Loan Capacity
            </CardTitle>
            <CardDescription>
              Max loanable per member is capped at{" "}
              {Math.round(data.settings.maxLoanMultiplier * 100)}% of their share
              capital.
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
            <div className="py-8 text-center text-sm text-muted-foreground">
              No members yet. Add your first cooperative member to get started.
            </div>
          ) : (
            <>
              {/* Desktop / Tablet Table */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Member</TableHead>
                      <TableHead className="text-right">Shares</TableHead>
                      <TableHead className="text-right">Share Capital</TableHead>
                      <TableHead className="text-right">Loan Balance</TableHead>
                      <TableHead className="text-right">Remaining Cap</TableHead>
                      <TableHead className="w-[150px]">Utilization</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {memberSummaries.map((s) => (
                      <TableRow key={s.member.id}>
                        <TableCell>
                          <div className="font-medium">{s.member.name}</div>
                          <div className="text-xs text-muted-foreground">
                            {s.member.memberCode}
                            {s.pendingLoanCount > 0 && (
                              <span className="ml-2 text-amber-700 font-medium">
                                • {s.pendingLoanCount} pending
                              </span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          {s.totalShares}
                        </TableCell>
                        <TableCell className="text-right font-medium text-emerald-700">
                          {formatCurrency(s.shareCapital, sym)}
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          {formatCurrency(s.activeLoanBalance, sym)}
                        </TableCell>
                        <TableCell className="text-right text-muted-foreground">
                          {formatCurrency(s.remainingLoanable, sym)}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Progress
                              value={s.loanUtilizationPct}
                              indicatorClassName={
                                s.loanUtilizationPct >= 85
                                  ? "bg-amber-500"
                                  : "bg-primary"
                              }
                            />
                            <span className="w-9 text-right text-xs text-muted-foreground">
                              {s.loanUtilizationPct}%
                            </span>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile Stacked Cards */}
              <div className="space-y-3 md:hidden">
                {memberSummaries.map((s) => (
                  <div
                    key={s.member.id}
                    className="rounded-lg border p-3.5 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="font-semibold text-sm">{s.member.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {s.member.memberCode} • {s.totalShares} shares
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
                      <div className="rounded-md bg-muted/60 p-2">
                        <div className="text-muted-foreground">Shares</div>
                        <div className="font-semibold text-emerald-700 mt-0.5">
                          {formatCurrency(s.shareCapital, sym)}
                        </div>
                      </div>
                      <div className="rounded-md bg-muted/60 p-2">
                        <div className="text-muted-foreground">Loan Bal.</div>
                        <div className="font-semibold mt-0.5">
                          {formatCurrency(s.activeLoanBalance, sym)}
                        </div>
                      </div>
                      <div className="rounded-md bg-muted/60 p-2">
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
    </div>
  );
}
