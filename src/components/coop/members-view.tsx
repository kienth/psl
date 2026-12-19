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
} from "lucide-react";
import { useCoop } from "@/context/coop-context";
import { Member, MemberStatus } from "@/types/coop";
import { formatCurrency, formatDate, todayISO } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { MemberAvatar } from "@/components/ui/avatar";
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

  const [memberCode, setMemberCode] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [joinedDate, setJoinedDate] = useState(todayISO());
  const [status, setStatus] = useState<MemberStatus>("active");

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
    setJoinedDate(todayISO());
    setStatus("active");
    setDialogOpen(true);
  };

  const openEdit = (m: Member) => {
    setEditing(m);
    setMemberCode(m.memberCode);
    setName(m.name);
    setEmail(m.email);
    setPhone(m.phone);
    setJoinedDate(m.joinedDate);
    setStatus(m.status);
    setDialogOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (editing) {
      updateMember({
        ...editing,
        memberCode: memberCode.trim() || editing.memberCode,
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        joinedDate,
        status,
      });
    } else {
      addMember({
        memberCode: memberCode.trim() || nextCode(),
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        joinedDate,
        status,
      });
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

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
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
      <Card>
        <div className="p-0 sm:p-5">
          {filtered.length === 0 ? (
            <div className="py-12 text-center text-sm text-muted-foreground">
              No matching members found.
            </div>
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
                              <div className="font-medium">{s.member.name}</div>
                              <div className="text-xs text-muted-foreground">
                                {s.member.memberCode} • Joined{" "}
                                {formatDate(s.member.joinedDate)}
                              </div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="text-xs text-muted-foreground space-y-0.5">
                            <div>{s.member.email || "—"}</div>
                            <div>{s.member.phone || "—"}</div>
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
                          <div className="flex items-center gap-2">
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

                    {(s.member.email || s.member.phone) && (
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        {s.member.email && (
                          <span className="inline-flex items-center gap-1">
                            <Mail className="h-3 w-3" /> {s.member.email}
                          </span>
                        )}
                        {s.member.phone && (
                          <span className="inline-flex items-center gap-1">
                            <Phone className="h-3 w-3" /> {s.member.phone}
                          </span>
                        )}
                      </div>
                    )}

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
        description="Member share limits are automatically calculated from their shares."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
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
              <Label htmlFor="mem-email">Email</Label>
              <Input
                id="mem-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="member@example.com"
              />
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
          url.searchParams.set("code", member.memberCode);
          navigator.clipboard
            .writeText(url.toString())
            .then(() =>
              notify(`Copied portal link for ${member.name}`, "success")
            )
            .catch(() => notify("Could not copy portal link", "error"));
        }}
      />
    </div>
  );
}
