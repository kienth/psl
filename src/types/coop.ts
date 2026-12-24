export type MemberStatus = "active" | "inactive";

export interface CoopSettings {
  coopName: string;
  currencySymbol: string;
  shareValue: number; // Fixed amount per 1 share (e.g., 500)
  maxLoanMultiplier: number; // e.g., 1.0 = 100% of member's total share value
  fiscalYear: number;
  appsScriptUrl: string;
  monthlyInterestRate?: number; // e.g., 3 (%)
  adminFeeRate?: number; // e.g., 1 (%) deducted from each loan
  loanDueDayLabel?: string; // legacy optional field
  adminEmail?: string; // Admin email for request notifications & 1-click approve buttons
}

export interface Member {
  id: string;
  memberCode: string;
  name: string;
  email: string;
  phone: string;
  joinedDate: string; // YYYY-MM-DD
  status: MemberStatus;
  loanDueLabel?: string; // e.g., "Every 30th of the Month" or YYYY-MM-DD
  isAdmin?: boolean; // Member also has unified Admin dashboard access
}

export type ShareTxType = "in" | "out";
export type ShareStatus = "pending" | "approved" | "rejected";

export interface ShareTransaction {
  id: string;
  memberId: string;
  type: ShareTxType; // 'in' = deposit/add shares, 'out' = withdraw shares
  shares: number; // integer count of shares
  unitValue: number; // snapshot of share value at transaction time
  date: string; // YYYY-MM-DD
  notes: string;
  status?: ShareStatus; // defaults to 'approved' for admin entries
  attachmentUrl?: string;
  attachmentName?: string;
}

// 'interest' = monthly interest charged on the outstanding balance (not a cash movement)
export type LoanTxType = "loan" | "repayment" | "interest";
export type LoanStatus = "pending" | "approved" | "rejected" | "paid";

export interface LoanTransaction {
  id: string;
  memberId: string;
  type: LoanTxType; // 'loan' = loan request/output, 'repayment' = payment input
  amount: number;
  status: LoanStatus; // For admin repayments 'paid'; member repayments can start 'pending'
  date: string; // YYYY-MM-DD
  dueDate?: string; // YYYY-MM-DD (typically year-end)
  purpose: string;
  adminFeeNote?: string; // e.g., "Paid - 02/18/26" (defaults to "Deducted from loan")
  attachmentUrl?: string;
  attachmentName?: string;
}

export interface CoopData {
  settings: CoopSettings;
  members: Member[];
  shares: ShareTransaction[];
  loans: LoanTransaction[];
  lastSyncedAt?: string;
}

export interface MemberSummary {
  member: Member;
  totalShares: number;
  shareCapital: number;
  pendingShareCount: number;
  totalApprovedLoans: number;
  totalRepaid: number;
  activeLoanBalance: number;
  pendingLoanAmount: number;
  pendingLoanCount: number;
  pendingRepaymentAmount: number;
  maxLoanLimit: number;
  remainingLoanable: number;
  loanUtilizationPct: number;
}

export interface CoopStats {
  totalMembers: number;
  activeMembers: number;
  totalShares: number;
  totalShareCapital: number;
  totalLoansDisbursed: number;
  totalRepayments: number;
  activeLoansOutstanding: number;
  pendingLoansCount: number;
  pendingLoansAmount: number;
  pendingSharesCount: number;
  pendingRepaymentsCount: number;
  totalPendingConfirmations: number;
  availableFundBalance: number;
}
