"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useCallback,
} from "react";
import {
  CoopData,
  CoopSettings,
  CoopStats,
  LoanStatus,
  LoanTransaction,
  Member,
  MemberSummary,
  ShareStatus,
  ShareTransaction,
} from "@/types/coop";
import {
  computeCoopStats,
  computeMemberSummaries,
} from "@/lib/coop-calculations";
import { DEFAULT_COOP_DATA } from "@/lib/seed-data";
import {
  loadLocalData,
  pullFromAppsScript,
  pushToAppsScript,
  resetLocalData,
  saveLocalData,
} from "@/lib/storage";
import { generateId } from "@/lib/utils";

export interface ToastMessage {
  id: string;
  title: string;
  variant?: "default" | "success" | "error";
}

interface CoopContextValue {
  data: CoopData;
  hydrated: boolean;
  memberSummaries: MemberSummary[];
  stats: CoopStats;
  syncing: boolean;
  dataSource: "local" | "sheets";
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  notify: (title: string, variant?: ToastMessage["variant"]) => void;

  // Members CRUD
  addMember: (member: Omit<Member, "id">, initialShares?: number) => void;
  updateMember: (member: Member, shareDelta?: number) => void;
  deleteMember: (id: string) => void;

  // Shares CRUD
  addShareTx: (tx: Omit<ShareTransaction, "id">) => void;
  updateShareTx: (tx: ShareTransaction) => void;
  deleteShareTx: (id: string) => void;
  updateShareStatus: (id: string, status: ShareStatus) => void;

  // Loans CRUD
  addLoanTx: (tx: Omit<LoanTransaction, "id">) => void;
  updateLoanTx: (tx: LoanTransaction) => void;
  deleteLoanTx: (id: string) => void;
  updateLoanStatus: (id: string, status: LoanStatus, dueDate?: string) => void;

  // Settings & Sync
  updateSettings: (settings: CoopSettings) => void;
  resetDemoData: () => void;
  syncPush: (urlOverride?: string) => Promise<void>;
  syncPull: (urlOverride?: string) => Promise<void>;
  applySyncedData: (remote: CoopData) => void;
}

const CoopContext = createContext<CoopContextValue | null>(null);

export function CoopProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<CoopData>(DEFAULT_COOP_DATA);
  const [hydrated, setHydrated] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [dataSource, setDataSource] = useState<"local" | "sheets">("local");
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const pendingAutoPushRef = useRef(false);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (title: string, variant: ToastMessage["variant"] = "default") => {
      const id = generateId("toast");
      setToasts((prev) => [...prev.slice(-2), { id, title, variant }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3200);
    },
    []
  );

  useEffect(() => {
    const loaded = loadLocalData();
    setData(loaded);
    setHydrated(true);

    const url = loaded.settings.appsScriptUrl?.trim();
    if (url) {
      setSyncing(true);
      pullFromAppsScript(url)
        .then((remote) => {
          pendingAutoPushRef.current = false;
          setData(remote);
          setDataSource("sheets");
        })
        .catch(() => {
          // Keep local cache if offline or unreachable
        })
        .finally(() => {
          setSyncing(false);
        });
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveLocalData(data);

    const url = data.settings.appsScriptUrl?.trim();
    if (!url || !pendingAutoPushRef.current) return;

    const timer = setTimeout(() => {
      pendingAutoPushRef.current = false;
      setSyncing(true);
      pushToAppsScript(url, data)
        .then(() => {
          setDataSource("sheets");
        })
        .catch(() => {
          notify("Auto-sync to Google Sheets failed. Click Push in Settings.", "error");
        })
        .finally(() => {
          setSyncing(false);
        });
    }, 700);

    return () => clearTimeout(timer);
  }, [data, hydrated, notify]);

  const memberSummaries = useMemo(() => computeMemberSummaries(data), [data]);
  const stats = useMemo(
    () => computeCoopStats(data, memberSummaries),
    [data, memberSummaries]
  );

  const mutateData = useCallback((updater: (prev: CoopData) => CoopData) => {
    pendingAutoPushRef.current = true;
    setData(updater);
  }, []);

  // Members CRUD
  const addMember = useCallback(
    (member: Omit<Member, "id">, initialShares = 0) => {
      const created: Member = { ...member, id: generateId("mem") };
      const count = Math.max(0, Math.floor(initialShares || 0));
      mutateData((prev) => {
        const nextShares =
          count > 0
            ? [
                {
                  id: generateId("sh"),
                  memberId: created.id,
                  type: "in" as const,
                  shares: count,
                  unitValue: prev.settings.shareValue,
                  date: created.joinedDate,
                  notes: "Initial shares",
                  status: "approved" as const,
                },
                ...prev.shares,
              ]
            : prev.shares;
        return {
          ...prev,
          members: [...prev.members, created],
          shares: nextShares,
        };
      });
      notify(
        count > 0
          ? `Added member ${created.name} with ${count} share(s)`
          : `Added member ${created.name}`,
        "success"
      );
    },
    [mutateData, notify]
  );

  const updateMember = useCallback(
    (member: Member, shareDelta = 0) => {
      const delta = Math.trunc(shareDelta || 0);
      mutateData((prev) => {
        const nextShares =
          delta !== 0
            ? [
                {
                  id: generateId("sh"),
                  memberId: member.id,
                  type: delta > 0 ? ("in" as const) : ("out" as const),
                  shares: Math.abs(delta),
                  unitValue: prev.settings.shareValue,
                  date: new Date().toISOString().slice(0, 10),
                  notes: "Admin share adjustment",
                  status: "approved" as const,
                },
                ...prev.shares,
              ]
            : prev.shares;
        return {
          ...prev,
          members: prev.members.map((m) => (m.id === member.id ? member : m)),
          shares: nextShares,
        };
      });
      notify(
        delta !== 0
          ? `Updated ${member.name} (${delta > 0 ? "+" : ""}${delta} shares)`
          : `Updated member ${member.name}`,
        "success"
      );
    },
    [mutateData, notify]
  );

  const deleteMember = useCallback(
    (id: string) => {
      mutateData((prev) => ({
        ...prev,
        members: prev.members.filter((m) => m.id !== id),
        shares: prev.shares.filter((s) => s.memberId !== id),
        loans: prev.loans.filter((l) => l.memberId !== id),
      }));
      notify("Member and related records removed", "default");
    },
    [mutateData, notify]
  );

  // Shares CRUD
  const addShareTx = useCallback(
    (tx: Omit<ShareTransaction, "id">) => {
      const created: ShareTransaction = { ...tx, id: generateId("sh") };
      mutateData((prev) => ({ ...prev, shares: [created, ...prev.shares] }));
      const message =
        tx.status === "pending"
          ? tx.attachmentUrl
            ? "Share confirmation request & receipt sent!"
            : "Share confirmation request sent!"
          : tx.type === "in"
          ? `Recorded +${tx.shares} share(s) deposit`
          : `Recorded -${tx.shares} share(s) withdrawal`;
      notify(message, "success");
    },
    [mutateData, notify]
  );

  const updateShareTx = useCallback(
    (tx: ShareTransaction) => {
      mutateData((prev) => ({
        ...prev,
        shares: prev.shares.map((s) => (s.id === tx.id ? tx : s)),
      }));
      notify("Share transaction updated", "success");
    },
    [mutateData, notify]
  );

  const deleteShareTx = useCallback(
    (id: string) => {
      mutateData((prev) => ({
        ...prev,
        shares: prev.shares.filter((s) => s.id !== id),
      }));
      notify("Share transaction deleted", "default");
    },
    [mutateData, notify]
  );

  const updateShareStatus = useCallback(
    (id: string, status: ShareStatus) => {
      mutateData((prev) => ({
        ...prev,
        shares: prev.shares.map((s) => (s.id === id ? { ...s, status } : s)),
      }));
      const label =
        status === "approved"
          ? "Share confirmation approved"
          : status === "rejected"
          ? "Share request rejected"
          : "Share marked pending";
      notify(label, status === "rejected" ? "default" : "success");
    },
    [mutateData, notify]
  );

  // Loans CRUD
  const addLoanTx = useCallback(
    (tx: Omit<LoanTransaction, "id">) => {
      const created: LoanTransaction = { ...tx, id: generateId("ln") };
      mutateData((prev) => ({ ...prev, loans: [created, ...prev.loans] }));
      const message =
        tx.type === "loan"
          ? tx.attachmentUrl
            ? "Loan request & attachment sent for approval!"
            : "Loan request sent for approval!"
          : tx.status === "pending"
          ? tx.attachmentUrl
            ? "Repayment proof uploaded for confirmation!"
            : "Repayment submitted for confirmation!"
          : "Loan repayment recorded";
      notify(message, "success");
    },
    [mutateData, notify]
  );

  const updateLoanTx = useCallback(
    (tx: LoanTransaction) => {
      mutateData((prev) => ({
        ...prev,
        loans: prev.loans.map((l) => (l.id === tx.id ? tx : l)),
      }));
      notify("Loan record updated", "success");
    },
    [mutateData, notify]
  );

  const deleteLoanTx = useCallback(
    (id: string) => {
      mutateData((prev) => ({
        ...prev,
        loans: prev.loans.filter((l) => l.id !== id),
      }));
      notify("Loan record deleted", "default");
    },
    [mutateData, notify]
  );

  const updateLoanStatus = useCallback(
    (id: string, status: LoanStatus, dueDate?: string) => {
      const cleanDue = dueDate?.trim() || undefined;
      mutateData((prev) => {
        const target = prev.loans.find((l) => l.id === id);
        const resolvedDue =
          status === "approved" && target?.type === "loan"
            ? cleanDue || target.dueDate || new Date().toISOString().slice(0, 10)
            : target?.dueDate;

        const nextLoans = prev.loans.map((l) =>
          l.id === id
            ? {
                ...l,
                status,
                ...(status === "approved" && l.type === "loan"
                  ? { dueDate: resolvedDue }
                  : {}),
              }
            : l
        );

        const nextMembers =
          status === "approved" &&
          target?.type === "loan" &&
          resolvedDue
            ? prev.members.map((m) =>
                m.id === target.memberId
                  ? { ...m, loanDueLabel: resolvedDue }
                  : m
              )
            : prev.members;

        return {
          ...prev,
          loans: nextLoans,
          members: nextMembers,
        };
      });
      const label =
        status === "approved"
          ? cleanDue
            ? `Loan approved (Due ${cleanDue})`
            : "Loan request approved"
          : status === "rejected"
          ? "Loan request rejected"
          : `Loan marked as ${status}`;
      notify(label, status === "rejected" ? "default" : "success");
    },
    [mutateData, notify]
  );

  // Settings & Sync
  const updateSettings = useCallback(
    (settings: CoopSettings) => {
      mutateData((prev) => ({ ...prev, settings }));
      notify("Cooperative settings saved", "success");
    },
    [mutateData, notify]
  );

  const resetDemoData = useCallback(() => {
    pendingAutoPushRef.current = false;
    const currentUrl = data.settings.appsScriptUrl;
    const fresh = resetLocalData();
    setData({
      ...fresh,
      settings: {
        ...fresh.settings,
        appsScriptUrl: currentUrl || fresh.settings.appsScriptUrl,
      },
    });
    setDataSource("local");
    notify("Loaded 2026 cooperative data (click Push to Sheet to sync)", "success");
  }, [data.settings.appsScriptUrl, notify]);

  const syncPush = useCallback(
    async (urlOverride?: string) => {
      const targetUrl = (urlOverride ?? data.settings.appsScriptUrl).trim();
      if (!targetUrl) {
        notify("Add a Google Apps Script Web App URL in Settings first", "error");
        return;
      }
      setSyncing(true);
      try {
        await pushToAppsScript(targetUrl, data);
        pendingAutoPushRef.current = false;
        setData((prev) => ({
          ...prev,
          settings: { ...prev.settings, appsScriptUrl: targetUrl },
          lastSyncedAt: new Date().toISOString(),
        }));
        setDataSource("sheets");
        notify("Synced data to Google Sheets", "success");
      } catch (err) {
        notify(
          err instanceof Error ? err.message : "Failed to push to Google Sheets",
          "error"
        );
      } finally {
        setSyncing(false);
      }
    },
    [data, notify]
  );

  const syncPull = useCallback(
    async (urlOverride?: string) => {
      const targetUrl = (urlOverride ?? data.settings.appsScriptUrl).trim();
      if (!targetUrl) {
        notify("Add a Google Apps Script Web App URL in Settings first", "error");
        return;
      }
      setSyncing(true);
      try {
        const remote = await pullFromAppsScript(targetUrl);
        pendingAutoPushRef.current = false;
        setData(remote);
        setDataSource("sheets");
        notify("Loaded latest data from Google Sheets", "success");
      } catch (err) {
        notify(
          err instanceof Error ? err.message : "Failed to pull from Google Sheets",
          "error"
        );
      } finally {
        setSyncing(false);
      }
    },
    [data.settings.appsScriptUrl, notify]
  );

  const applySyncedData = useCallback((remote: CoopData) => {
    pendingAutoPushRef.current = false;
    setData(remote);
    setDataSource("sheets");
  }, []);

  return (
    <CoopContext.Provider
      value={{
        data,
        hydrated,
        memberSummaries,
        stats,
        syncing,
        dataSource,
        toasts,
        dismissToast,
        notify,
        addMember,
        updateMember,
        deleteMember,
        addShareTx,
        updateShareTx,
        deleteShareTx,
        updateShareStatus,
        addLoanTx,
        updateLoanTx,
        deleteLoanTx,
        updateLoanStatus,
        updateSettings,
        resetDemoData,
        syncPush,
        syncPull,
        applySyncedData,
      }}
    >
      {children}
    </CoopContext.Provider>
  );
}

export function useCoop() {
  const ctx = useContext(CoopContext);
  if (!ctx) throw new Error("useCoop must be used within CoopProvider");
  return ctx;
}
