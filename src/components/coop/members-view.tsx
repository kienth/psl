"use client";

import React, { useMemo, useState } from "react";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Mail,
  Phone,
  FileSpreadsheet,
  Users,
  AlertCircle,
  MailPlus,
  Coins,
  Calendar,
  ShieldCheck,
} from "lucide-react";
import { useCoop } from "@/context/coop-context";
import { Member, MemberStatus } from "@/types/coop";
import { isValidEmail, normalizeEmail } from "@/lib/member-auth";
import { formatCurrency, formatDate, formatDueDate, todayISO } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { MemberAvatar } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/empty-state";
import { MemberLedgerModal } from "@/components/coop/member-ledger-modal";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export function MembersView() {
  const { data, memberSummaries, addMember, updateMember, deleteMember, notify } =
    useCoop();
  const sym = data.settings.currencySymbol;

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | MemberStatus>("all");

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Member | null>(null);
  const [ledgerMember, setLedgerMember] = useState<Member | null>(null);
  const [formError, setFormError] = useState("");
  const [focusEmailOnOpen, setFocusEmailOnOpen] = useState(false);
  const emailInputRef = React.useRef<HTMLInputElement | null>(null);

  const [memberCode, setMemberCode] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [sharesCount, setSharesCount] = useState("0");
  const [loanDueDate, setLoanDueDate] = useState("");
  const [joinedDate, setJoinedDate] = useState(todayISO());
  const [status, setStatus] = useState<MemberStatus>("active");
  const [isAdmin, setIsAdmin] = useState(false);

  const summaryByMemberId = useMemo(
    () => new Map(memberSummaries.map((s) => [s.member.id, s])),
    [memberSummaries]
  );

  const latestLoanDueByMemberId = useMemo(() => {
    const map = new Map<string, string>();
    const sorted = [...data.loans]
      .filter(
        (l) =>
          l.type === "loan" &&
          (l.status === "approved" || l.status === "paid") &&
          Boolean(l.dueDate?.trim())
      )
      .sort((a, b) => b.date.localeCompare(a.date));
    sorted.forEach((l) => {
      if (!map.has(l.memberId) && l.dueDate) {
        map.set(l.memberId, l.dueDate);
      }
    });
    return map;
  }, [data.loans]);

  React.useEffect(() => {
    if (dialogOpen && focusEmailOnOpen) {
      const t = setTimeout(() => {
        emailInputRef.current?.focus();
        setFocusEmailOnOpen(false);
      }, 60);
      return () => clearTimeout(t);
    }
  }, [dialogOpen, focusEmailOnOpen]);

  const missingEmailCount = useMemo(
    () =>
      data.members.filter(
        (m) => m.status === "active" && !m.email?.trim()
      ).length,
    [data.members]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return memberSummaries.filter((s) => {
      if (statusFilter !== "all" && s.member.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        s.member.name.toLowerCase().includes(q) ||
        s.member.memberCode.toLowerCase().includes(q) ||
        s.member.email.toLowerCase().includes(q) ||
        s.member.phone.toLowerCase().includes(q)
      );
    });
  }, [memberSummaries, search, statusFilter]);

  const nextCode = () => {
    const count = data.members.length + 1;
    return `MEM-${String(count).padStart(3, "0")}`;
  };

  const openCreate = () => {
    setEditing(null);
    setMemberCode(nextCode());
    setName("");
    setEmail("");
    setPhone("");
    setSharesCount("0");
    setLoanDueDate("");
    setJoinedDate(todayISO());
    setStatus("active");
    setIsAdmin(false);
    setFormError("");
    setFocusEmailOnOpen(false);
    setDialogOpen(true);
  };

  const openEdit = (m: Member, focusEmail = false) => {
    const existingSummary = summaryByMemberId.get(m.id);
    setEditing(m);
    setMemberCode(m.memberCode);
    setName(m.name);
    setEmail(m.email);
    setPhone(m.phone);
    setSharesCount(String(existingSummary?.totalShares ?? 0));
    const currentDue =
      m.loanDueLabel?.trim() || latestLoanDueByMemberId.get(m.id) || "";
    setLoanDueDate(/^\d{4}-\d{2}-\d{2}$/.test(currentDue) ? currentDue : "");
    setJoinedDate(m.joinedDate);
    setStatus(m.status);
    setIsAdmin(Boolean(m.isAdmin));
    setFormError("");
    setFocusEmailOnOpen(focusEmail);
    setDialogOpen(true);
  };

  const parsedSharesInput = Math.max(0, Math.floor(Number(sharesCount) || 0));
  const computedShareCapital = parsedSharesInput * data.settings.shareValue;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");

    const trimmedName = name.trim();
    const normalizedEmail = normalizeEmail(email);

    if (!trimmedName) {
      setFormError("Full name is required.");
      return;
    }
    if (!normalizedEmail || !isValidEmail(normalizedEmail)) {
      setFormError("Please enter a valid login email address for this member.");
      return;
    }
    if (!Number.isFinite(Number(sharesCount)) || Number(sharesCount) < 0) {
      setFormError("Shares must be 0 or greater.");
      return;
    }

    const duplicate = data.members.find(
      (m) =>
        m.id !== editing?.id &&
        Boolean(m.email?.trim()) &&
        normalizeEmail(m.email) === normalizedEmail
    );
    if (duplicate) {
      setFormError(
        `This email is already assigned to ${duplicate.name} (${duplicate.memberCode}). Each member must have their own unique login email.`
      );
      return;
    }

    if (editing) {
      const existingSummary = summaryByMemberId.get(editing.id);
      const currentShares = existingSummary?.totalShares ?? 0;
      const shareDelta = parsedSharesInput - currentShares;

      if (shareDelta < 0 && existingSummary) {
        const newCapital = parsedSharesInput * data.settings.shareValue;
        const minRequiredCapital =
          existingSummary.activeLoanBalance / data.settings.maxLoanMultiplier;
        if (newCapital < minRequiredCapital) {
          setFormError(
            `Cannot reduce shares to ${parsedSharesInput}: member has ${formatCurrency(
              existingSummary.activeLoanBalance,
              sym
            )} in active loans that require share collateral.`
          );
          return;
        }
      }

      updateMember(
        {
          ...editing,
          memberCode: memberCode.trim() || editing.memberCode,
          name: trimmedName,
          email: normalizedEmail,
          phone: phone.trim(),
          joinedDate,
          status,
          loanDueLabel: loanDueDate.trim() || editing.loanDueLabel,
          isAdmin,
        },
        shareDelta
      );
    } else {
      addMember(
        {
          memberCode: memberCode.trim() || nextCode(),
          name: trimmedName,
          email: normalizedEmail,
          phone: phone.trim(),
          joinedDate,
          status,
          loanDueLabel: loanDueDate.trim() || undefined,
          isAdmin,
        },
        parsedSharesInput
      );
    }
    setDialogOpen(false);
  };

  const handleDelete = (m: Member) => {
    if (
      window.confirm(
        `Delete ${m.name} (${m.memberCode}) and all their share and loan transactions?`
      )
    ) {
      deleteMember(m.id);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Members</h1>
          <p className="text-sm text-muted-foreground">
            Manage cooperative members, view share totals, and track loan limits.
          </p>
        </div>
        <Button onClick={openCreate} className="w-full sm:w-auto">
          <Plus className="h-4 w-4" /> Add Member
        </Button>
      </div>

      {/* Missing Login Email Callout */}
      {missingEmailCount > 0 && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-amber-200/90 bg-amber-50/70 px-4 py-3 text-xs text-amber-900 animate-card-enter">
          <div className="flex items-start sm:items-center gap-2.5">
            <MailPlus className="h-4 w-4 shrink-0 text-amber-700 mt-0.5 sm:mt-0" />
            <span>
              <strong>
                {missingEmailCount} active member
                {missingEmailCount === 1 ? "" : "s"}
              </strong>{" "}
              {missingEmailCount === 1 ? "does" : "do"} not have a login email
              assigned yet. Assign each member&apos;s email so they can sign in
              to the Member Portal.
            </span>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by name, code, email, or phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="w-full sm:w-44">
          <Select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "all" | MemberStatus)
            }
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </Select>
        </div>
      </div>

      {/* Member List */}
      <Card className="animate-card-enter overflow-hidden">
        <div className="p-0 sm:p-5">
          {filtered.length === 0 ? (
            <EmptyState
              icon={Users}
              title="No matching members found"
              description={
                search || statusFilter !== "all"
                  ? "Try clearing your search query or changing the status filter."
                  : "Add your first cooperative member to begin tracking shares and loans."
              }
              action={
                search || statusFilter !== "all" ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setSearch("");
                      setStatusFilter("all");
                    }}
                  >
                    Clear Filters
                  </Button>
                ) : (
                  <Button size="sm" onClick={openCreate}>
                    <Plus className="h-4 w-4" /> Add Member
                  </Button>
                )
              }
            />
          ) : (
            <>
              {/* Desktop / Tablet Table */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Member</TableHead>
                      <TableHead>Contact</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Shares</TableHead>
                      <TableHead className="text-right">Share Capital</TableHead>
                      <TableHead className="text-right">Loan Balance</TableHead>
                      <TableHead>Loan Due Date</TableHead>
                      <TableHead className="text-right">Loanable</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map((s) => (
                      <TableRow key={s.member.id}>
                        <TableCell>
                          <div className="flex items-center gap-2.5">
                            <MemberAvatar name={s.member.name} size="sm" />
                            <div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-medium">
                                  {s.member.name}
                                </span>
                                {s.member.isAdmin && (
                                  <Badge
                                    variant="info"
                                    className="gap-1 text-[10px] px-1.5 py-0"
                                  >
                                    <ShieldCheck className="h-2.5 w-2.5" />{" "}
                                    Admin
                                  </Badge>
                                )}
                              </div>
                              <div className="text-xs text-muted-foreground">
                                {s.member.memberCode} • Joined{" "}
                                {formatDate(s.member.joinedDate)}
                              </div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="text-xs space-y-1">
                            {s.member.email ? (
                              <div className="inline-flex items-center gap-1.5 text-foreground/85 font-medium">
                                <Mail className="h-3 w-3 text-teal-600 shrink-0" />
                                <span className="truncate max-w-[190px]">
                                  {s.member.email}
                                </span>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => openEdit(s.member, true)}
                                className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-800 hover:bg-amber-100 transition-colors cursor-pointer"
                              >
                                <MailPlus className="h-3 w-3" /> Assign email
                              </button>
                            )}
                            {s.member.phone && (
                              <div className="text-muted-foreground">
                                {s.member.phone}
                              </div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              s.member.status === "active"
                                ? "success"
                                : "secondary"
                            }
                          >
                            {s.member.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right font-medium tabular-nums">
                          {s.totalShares}
                        </TableCell>
                        <TableCell className="text-right font-semibold text-emerald-700 tabular-nums">
                          {formatCurrency(s.shareCapital, sym)}
                        </TableCell>
                        <TableCell className="text-right font-medium tabular-nums">
                          {formatCurrency(s.activeLoanBalance, sym)}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-xs">
                          {(() => {
                            const due =
                              s.member.loanDueLabel?.trim() ||
                              latestLoanDueByMemberId.get(s.member.id);
                            return due ? (
                              <span className="inline-flex items-center gap-1 rounded-md border border-border/70 bg-muted/40 px-2 py-0.5 font-medium text-foreground/85">
                                <Calendar className="h-3 w-3 text-primary" />
                                {formatDueDate(due)}
                              </span>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            );
                          })()}
                        </TableCell>
                        <TableCell className="text-right text-muted-foreground tabular-nums">
                          {formatCurrency(s.remainingLoanable, sym)}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => setLedgerMember(s.member)}
                              aria-label="View member ledger sheet"
                              title="View Ledger Sheet"
                              className="text-teal-700 hover:bg-teal-50"
                            >
                              <FileSpreadsheet className="h-4 w-4" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => openEdit(s.member)}
                              aria-label="Edit member"
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => handleDelete(s.member)}
                              aria-label="Delete member"
                              className="text-rose-600 hover:text-rose-700 hover:bg-rose-50"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile Cards */}
              <div className="divide-y md:hidden">
                {filtered.map((s) => (
                  <div key={s.member.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <MemberAvatar name={s.member.name} size="sm" />
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold text-sm">
                              {s.member.name}
                            </span>
                            <Badge
                              variant={
                                s.member.status === "active"
                                  ? "success"
                                  : "secondary"
                              }
                            >
                              {s.member.status}
                            </Badge>
                            {s.member.isAdmin && (
                              <Badge
                                variant="info"
                                className="gap-1 text-[10px] px-1.5 py-0"
                              >
                                <ShieldCheck className="h-2.5 w-2.5" /> Admin
                              </Badge>
                            )}
                          </div>
                          <div className="text-xs text-muted-foreground mt-0.5">
                            {s.member.memberCode} • Joined{" "}
                            {formatDate(s.member.joinedDate)}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => setLedgerMember(s.member)}
                          className="text-teal-700"
                          title="View Ledger Sheet"
                        >
                          <FileSpreadsheet className="h-4 w-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => openEdit(s.member)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => handleDelete(s.member)}
                          className="text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground">
                      {s.member.email ? (
                        <span className="inline-flex items-center gap-1 font-medium text-foreground/85">
                          <Mail className="h-3 w-3 text-teal-600" />{" "}
                          {s.member.email}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openEdit(s.member, true)}
                          className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-800 hover:bg-amber-100 transition-colors cursor-pointer"
                        >
                          <MailPlus className="h-3 w-3" /> Assign login email
                        </button>
                      )}
                      {s.member.phone && (
                        <span className="inline-flex items-center gap-1">
                          <Phone className="h-3 w-3" /> {s.member.phone}
                        </span>
                      )}
                      {(() => {
                        const due =
                          s.member.loanDueLabel?.trim() ||
                          latestLoanDueByMemberId.get(s.member.id);
                        return due ? (
                          <span className="inline-flex items-center gap-1 font-medium text-foreground/85">
                            <Calendar className="h-3 w-3 text-primary" /> Due:{" "}
                            {formatDueDate(due)}
                          </span>
                        ) : null;
                      })()}
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div className="rounded-md bg-muted/60 p-2">
                        <div className="text-muted-foreground">
                          Shares ({s.totalShares})
                        </div>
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
        </div>
      </Card>

      {/* Add / Edit Member Dialog */}
      <Dialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title={editing ? "Edit Member" : "Add New Member"}
        description="Assign a unique login email so this member can securely access their Member Portal."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div
              className="animate-shake flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50/90 p-3 text-xs font-medium text-rose-700"
              role="alert"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="mem-code">Member Code</Label>
              <Input
                id="mem-code"
                value={memberCode}
                onChange={(e) => setMemberCode(e.target.value)}
                placeholder="MEM-001"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="mem-status">Status</Label>
              <Select
                id="mem-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as MemberStatus)}
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="mem-name">Full Name</Label>
            <Input
              id="mem-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Maria Santos"
              required
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="mem-email">
                Login Email <span className="text-rose-600">*</span>
              </Label>
              <Input
                ref={emailInputRef}
                id="mem-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="member@example.com"
                autoComplete="email"
                required
              />
              <p className="text-[11px] text-muted-foreground">
                Used by this member to sign in to the Member Portal.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="mem-phone">Phone</Label>
              <Input
                id="mem-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0917-000-0000"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="mem-shares">Member Shares</Label>
              <div className="relative">
                <Coins className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="mem-shares"
                  type="number"
                  min={0}
                  step={1}
                  value={sharesCount}
                  onChange={(e) => setSharesCount(e.target.value)}
                  placeholder="0"
                  className="pl-9 tabular-nums"
                  required
                />
              </div>
              <p className="text-[11px] text-muted-foreground tabular-nums">
                Capital:{" "}
                <span className="font-semibold text-emerald-700">
                  {formatCurrency(computedShareCapital, sym)}
                </span>{" "}
                ({formatCurrency(data.settings.shareValue, sym)} / share)
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="mem-joined">Joined Date</Label>
              <Input
                id="mem-joined"
                type="date"
                value={joinedDate}
                onChange={(e) => setJoinedDate(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="mem-due">Loan Due Date (Optional)</Label>
            <div className="relative">
              <Calendar className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                id="mem-due"
                type="date"
                value={loanDueDate}
                onChange={(e) => setLoanDueDate(e.target.value)}
                className="pl-9"
              />
            </div>
            <p className="text-[11px] text-muted-foreground">
              Automatically updated whenever a loan is approved for this member.
              {editing?.loanDueLabel &&
                !/^\d{4}-\d{2}-\d{2}$/.test(editing.loanDueLabel) && (
                  <> Current schedule: {editing.loanDueLabel}</>
                )}
            </p>
          </div>

          <label
            htmlFor="mem-is-admin"
            className={`flex items-start gap-3 rounded-xl border p-3.5 text-xs cursor-pointer transition-all select-none ${
              isAdmin
                ? "border-teal-300 bg-teal-50/70"
                : "border-border/80 bg-muted/30 hover:bg-muted/50"
            }`}
          >
            <input
              id="mem-is-admin"
              type="checkbox"
              checked={isAdmin}
              onChange={(e) => setIsAdmin(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-input accent-teal-700 cursor-pointer"
            />
            <span className="space-y-0.5 leading-snug">
              <span className="flex items-center gap-1.5 font-semibold text-foreground">
                <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                Assign as Admin / Officer
              </span>
              <span className="block text-muted-foreground">
                Unifies this member&apos;s portal with the Admin Dashboard
                (Overview, Members, Shares, Loans &amp; Settings) under one
                email + PIN login, and sends admin request approval emails to
                their email.
              </span>
            </span>
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit">
              {editing ? "Save Changes" : "Add Member"}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Enhanced Member Ledger Sheet Modal */}
      <MemberLedgerModal
        members={filtered.map((s) => s.member)}
        activeMember={ledgerMember}
        onSelectMember={setLedgerMember}
        shares={data.shares}
        loans={data.loans}
        settings={data.settings}
        onCopyPortalLink={(member) => {
          if (typeof window === "undefined") return;
          const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
          const url = new URL(`${basePath}/member/`, window.location.origin);
          navigator.clipboard
            .writeText(url.toString())
            .then(() =>
              notify(
                member.email
                  ? `Copied Member Portal link (${member.name} signs in with ${member.email})`
                  : `Copied Member Portal link — assign an email to ${member.name} so they can sign in`,
                "success"
              )
            )
            .catch(() => notify("Could not copy portal link", "error"));
        }}
      />
    </div>
  );
}
