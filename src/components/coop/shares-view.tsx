"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Coins,
  Check,
  X,
  Paperclip,
} from "lucide-react";
import { useCoop } from "@/context/coop-context";
import { ShareTxType } from "@/types/coop";
import { formatCurrency, formatDate } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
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

export function SharesView() {
  const { data, memberSummaries, stats, updateShareStatus } = useCoop();
  const sym = data.settings.currencySymbol;
  const shareValue = data.settings.shareValue;

  const [memberFilter, setMemberFilter] = useState("all");
  const [subTab, setSubTab] = useState<"all" | "pending" | ShareTxType>("all");
  const [viewingReceipt, setViewingReceipt] =
    useState<ReceiptAttachment | null>(null);

  // Support deep links like ?tab=shares&member=mem_01&type=in
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const m = params.get("member");
    const t = params.get("type");
    if (m) setMemberFilter(m);
    if (t === "in" || t === "out" || t === "pending") setSubTab(t);
  }, []);

  const memberMap = useMemo(
    () => new Map(memberSummaries.map((s) => [s.member.id, s])),
    [memberSummaries]
  );

  const pendingSharesCount = useMemo(
    () => data.shares.filter((s) => s.status === "pending").length,
    [data.shares]
  );

  const filtered = useMemo(() => {
    return [...data.shares]
      .sort((a, b) => b.date.localeCompare(a.date))
      .filter((tx) => {
        if (memberFilter !== "all" && tx.memberId !== memberFilter) return false;
        if (subTab === "pending") return tx.status === "pending";
        if (subTab !== "all" && tx.type !== subTab) return false;
        return true;
      });
  }, [data.shares, memberFilter, subTab]);

  const totalIn = useMemo(
    () =>
      data.shares
        .filter((s) => s.type === "in")
        .reduce((acc, s) => acc + s.shares, 0),
    [data.shares]
  );
  const totalOut = useMemo(
    () =>
      data.shares
        .filter((s) => s.type === "out")
        .reduce((acc, s) => acc + s.shares, 0),
    [data.shares]
  );

  return (
    <div className="flex flex-1 flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-2xl font-bold tracking-tight">
          Shares Ledger
        </h1>
        <p className="text-sm text-muted-foreground">
          Review and confirm member share submissions • Fixed unit value:{" "}
          <span className="font-semibold text-foreground">
            {formatCurrency(shareValue, sym)} / share
          </span>
        </p>
      </div>

      {/* Summary Strip (2-up compact on mobile, 3-up on sm+) */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <button
          type="button"
          onClick={() => setSubTab("in")}
          style={{ animationDelay: "40ms" }}
          className="group relative overflow-hidden rounded-2xl border border-border/80 bg-card text-left shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-200 hover:shadow-md active:scale-[0.99] cursor-pointer animate-card-enter focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <div className="h-1 w-full bg-gradient-to-r from-emerald-500 to-teal-500" />
          <div className="p-3.5 sm:p-5 flex items-start justify-between gap-2.5">
            <div className="space-y-1 min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Shares In
              </div>
              <div className="font-display text-lg sm:text-2xl font-bold tracking-tight text-emerald-700 tabular-nums truncate">
                +{totalIn.toLocaleString()}{" "}
                <span className="text-xs sm:text-base font-semibold">sh</span>
              </div>
              <div className="text-[11px] text-muted-foreground tabular-nums truncate">
                {formatCurrency(totalIn * shareValue, sym)}
              </div>
            </div>
            <div className="flex h-8 w-8 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100 transition-transform group-hover:scale-105">
              <ArrowDownLeft className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setSubTab("out")}
          style={{ animationDelay: "90ms" }}
          className="group relative overflow-hidden rounded-2xl border border-border/80 bg-card text-left shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-rose-200 hover:shadow-md active:scale-[0.99] cursor-pointer animate-card-enter focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <div className="h-1 w-full bg-gradient-to-r from-rose-400 to-rose-500" />
          <div className="p-3.5 sm:p-5 flex items-start justify-between gap-2.5">
            <div className="space-y-1 min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Shares Out
              </div>
              <div className="font-display text-lg sm:text-2xl font-bold tracking-tight text-rose-600 tabular-nums truncate">
                -{totalOut.toLocaleString()}{" "}
                <span className="text-xs sm:text-base font-semibold">sh</span>
              </div>
              <div className="text-[11px] text-muted-foreground tabular-nums truncate">
                {formatCurrency(totalOut * shareValue, sym)}
              </div>
            </div>
            <div className="flex h-8 w-8 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 ring-1 ring-rose-100 transition-transform group-hover:scale-105">
              <ArrowUpRight className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setSubTab("all")}
          style={{ animationDelay: "140ms" }}
          className="group col-span-2 sm:col-span-1 relative overflow-hidden rounded-2xl border border-border/80 bg-card text-left shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-teal-200 hover:shadow-md active:scale-[0.99] cursor-pointer animate-card-enter focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <div className="h-1 w-full bg-gradient-to-r from-teal-500 to-emerald-600" />
          <div className="p-3.5 sm:p-5 flex items-start justify-between gap-2.5">
            <div className="space-y-1 min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Net Share Capital
              </div>
              <div className="font-display text-xl sm:text-2xl font-bold tracking-tight text-foreground tabular-nums truncate">
                {formatCurrency(stats.totalShareCapital, sym)}
              </div>
              <div className="text-[11px] text-muted-foreground tabular-nums">
                {stats.totalShares.toLocaleString()} active shares
              </div>
            </div>
            <div className="flex h-8 w-8 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-teal-100 transition-transform group-hover:scale-105">
              <Coins className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
          </div>
        </button>
      </div>

      {/* Sub-Tabs + Member Filter */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5 rounded-xl border bg-card p-1">
          {(
            [
              {
                id: "pending" as const,
                label: "Pending",
                count: pendingSharesCount,
              },
              { id: "all" as const, label: "All" },
              { id: "in" as const, label: "Deposits" },
              { id: "out" as const, label: "Withdrawals" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                subTab === tab.id
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground"
              }`}
            >
              {tab.label}
              {"count" in tab && tab.count > 0 && (
                <span
                  className={`rounded-full px-1.5 py-0.2 text-[10px] font-semibold tabular-nums ${
                    subTab === tab.id
                      ? "bg-white/20 text-white"
                      : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="w-full sm:w-56">
          <Select
            value={memberFilter}
            onChange={(e) => setMemberFilter(e.target.value)}
          >
            <option value="all">All Members</option>
            {data.members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {/* Transactions */}
      <Card className="flex flex-1 flex-col animate-card-enter overflow-hidden">
        <div className="flex flex-1 flex-col p-0 sm:p-5">
          {filtered.length === 0 ? (
            <EmptyState
              className="flex-1 min-h-[240px]"
              icon={Coins}
              title={
                subTab === "pending"
                  ? "All caught up!"
                  : "No share transactions found"
              }
              description={
                subTab === "pending"
                  ? "There are no pending share deposits awaiting confirmation."
                  : memberFilter !== "all" || subTab !== "all"
                  ? "No transactions match your current filters."
                  : "Member share deposits submitted through the Member Portal will appear here for confirmation."
              }
              action={
                memberFilter !== "all" || subTab !== "all" ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setMemberFilter("all");
                      setSubTab("all");
                    }}
                  >
                    Clear Filters
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <>
              {/* Wide Desktop Table (xl+: compact, no horizontal scroll) */}
              <div className="hidden xl:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead className="w-[26%]">Member</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead className="w-[22%]">Notes</TableHead>
                      <TableHead className="text-right">Review</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map((tx) => {
                      const summary = memberMap.get(tx.memberId);
                      const amount = tx.shares * shareValue;
                      const hasReviewActions =
                        Boolean(tx.attachmentUrl) || tx.status === "pending";
                      return (
                        <TableRow key={tx.id}>
                          <TableCell className="whitespace-nowrap text-muted-foreground">
                            {formatDate(tx.date)}
                          </TableCell>
                          <TableCell className="max-w-[230px]">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <MemberAvatar
                                name={summary?.member.name ?? "Unknown"}
                                size="sm"
                              />
                              <div className="min-w-0 flex-1">
                                <div
                                  className="truncate font-medium"
                                  title={summary?.member.name ?? "Unknown"}
                                >
                                  {summary?.member.name ?? "Unknown"}
                                </div>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="whitespace-nowrap">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {tx.type === "in" ? (
                                <Badge variant="success" className="gap-1">
                                  <ArrowDownLeft className="h-3 w-3" /> Deposit
                                </Badge>
                              ) : (
                                <Badge variant="destructive" className="gap-1">
                                  <ArrowUpRight className="h-3 w-3" /> Withdrawal
                                </Badge>
                              )}
                              {tx.status === "pending" && (
                                <Badge variant="warning">Pending</Badge>
                              )}
                              {tx.status === "rejected" && (
                                <Badge variant="destructive">Rejected</Badge>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-right whitespace-nowrap tabular-nums">
                            <div
                              className={`font-semibold ${
                                tx.type === "in"
                                  ? "text-emerald-700"
                                  : "text-rose-700"
                              }`}
                            >
                              {tx.type === "in" ? "+" : "-"}
                              {formatCurrency(amount, sym)}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {tx.type === "in" ? "+" : "-"}
                              {tx.shares} share(s)
                            </div>
                          </TableCell>
                          <TableCell
                            className="max-w-[200px] truncate text-muted-foreground"
                            title={tx.notes || undefined}
                          >
                            {tx.notes || "—"}
                          </TableCell>
                          <TableCell className="text-right whitespace-nowrap">
                            {hasReviewActions ? (
                              <div className="inline-flex items-center gap-1">
                                {tx.attachmentUrl && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setViewingReceipt({
                                        url: tx.attachmentUrl!,
                                        name:
                                          tx.attachmentName || "Share Receipt",
                                      })
                                    }
                                    className="inline-flex h-7 items-center gap-1 rounded-md border px-2 text-xs font-medium text-teal-700 hover:bg-teal-50 cursor-pointer"
                                  >
                                    <Paperclip className="h-3 w-3" /> Receipt
                                  </button>
                                )}
                                {tx.status === "pending" && (
                                  <>
                                    <Button
                                      size="sm"
                                      variant="success"
                                      onClick={() =>
                                        updateShareStatus(tx.id, "approved")
                                      }
                                      className="h-7 px-2 text-xs"
                                    >
                                      <Check className="h-3.5 w-3.5" /> Confirm
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() =>
                                        updateShareStatus(tx.id, "rejected")
                                      }
                                      className="h-7 px-2 text-xs text-rose-700 hover:bg-rose-50"
                                    >
                                      <X className="h-3.5 w-3.5" /> Reject
                                    </Button>
                                  </>
                                )}
                              </div>
                            ) : (
                              <span className="text-xs text-muted-foreground">
                                —
                              </span>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile, Tablet & Compact Laptop Cards (< xl) */}
              <div className="grid grid-cols-1 gap-3 p-3 sm:p-0 md:grid-cols-2 xl:hidden">
                {filtered.map((tx) => {
                  const summary = memberMap.get(tx.memberId);
                  const amount = tx.shares * shareValue;
                  return (
                    <div
                      key={tx.id}
                      className={`rounded-xl border border-border/80 bg-card/80 p-3.5 sm:p-4 space-y-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors hover:bg-card ${
                        tx.status === "pending"
                          ? "border-l-[3px] border-l-amber-400"
                          : tx.status === "rejected"
                          ? "border-l-[3px] border-l-rose-400"
                          : ""
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <MemberAvatar
                            name={summary?.member.name ?? "Unknown"}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <div className="truncate font-semibold text-sm">
                              {summary?.member.name ?? "Unknown"}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {formatDate(tx.date)}
                            </div>
                          </div>
                        </div>
                        <div className="text-right shrink-0 tabular-nums">
                          <div
                            className={`font-bold text-sm ${
                              tx.type === "in"
                                ? "text-emerald-700"
                                : "text-rose-700"
                            }`}
                          >
                            {tx.type === "in" ? "+" : "-"}
                            {formatCurrency(amount, sym)}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {tx.type === "in" ? "+" : "-"}
                            {tx.shares} share(s)
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge
                          variant={tx.type === "in" ? "success" : "destructive"}
                        >
                          {tx.type === "in" ? "Deposit" : "Withdrawal"}
                        </Badge>
                        {tx.status === "pending" && (
                          <Badge variant="warning">Pending</Badge>
                        )}
                        {tx.status === "rejected" && (
                          <Badge variant="destructive">Rejected</Badge>
                        )}
                        {tx.attachmentUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              setViewingReceipt({
                                url: tx.attachmentUrl!,
                                name: tx.attachmentName || "Share Receipt",
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2 py-0.5 text-[11px] font-medium text-teal-700 hover:bg-teal-100 cursor-pointer"
                          >
                            <Paperclip className="h-3 w-3" /> Receipt
                          </button>
                        )}
                      </div>

                      {tx.notes && (
                        <p className="text-xs text-muted-foreground">
                          {tx.notes}
                        </p>
                      )}

                      {tx.status === "pending" && (
                        <div className="flex items-center gap-2 pt-0.5">
                          <Button
                            size="sm"
                            variant="success"
                            onClick={() => updateShareStatus(tx.id, "approved")}
                            className="flex-1 h-8 text-xs"
                          >
                            <Check className="h-3.5 w-3.5" /> Confirm
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => updateShareStatus(tx.id, "rejected")}
                            className="flex-1 h-8 text-xs text-rose-700 hover:bg-rose-50"
                          >
                            <X className="h-3.5 w-3.5" /> Reject
                          </Button>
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

      <ReceiptDialog
        attachment={viewingReceipt}
        onClose={() => setViewingReceipt(null)}
      />
    </div>
  );
}
