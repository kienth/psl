# PSL Cooperative — Shares & Loans MVP

A modern, responsive Cooperative Management MVP built with **Next.js (App Router, Static Export)**, **Tailwind CSS**, and **shadcn/ui** components. Designed to run live on **GitHub Pages** and optionally sync directly with **Google Sheets + Google Apps Script** as a zero-cost serverless backend.

## Features

- **Member Management (CRUD)**: Add, edit, delete, search, and filter members; view each member's total shares, share capital, active loan balance, and remaining loanable capacity.
- **Fixed Share Value Settings**: Configure the fixed amount per share (e.g., `₱500 / share`), currency symbol, fiscal year, and max loan multiplier (default `100%` of member's share capital).
- **Shares Ledger (Input / Output CRUD)**: Record share deposits (`in`) and withdrawals (`out`) with automatic total calculation and collateral checks.
- **Loans & Approval Workflow (Input / Output CRUD)**:
  - Submit loan requests validated against each member's year-end share cap.
  - Review **Pending Loan Approvals** with one-click **Approve / Reject**.
  - Record loan repayments with a "Pay Full Balance" shortcut.
- **Responsive UI**: Desktop sidebar layout and thumb-friendly mobile/tablet bottom navigation with adaptive card/table views.
- **Local Storage + Google Sheets Sync**: Works immediately offline via `localStorage` with sample data, and syncs to Google Sheets via Google Apps Script whenever configured.

## Local Development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Deploy Live on GitHub Pages

1. Push this repository to GitHub (`main` branch).
2. In your GitHub repo, go to **Settings → Pages → Build and deployment → Source** and select **GitHub Actions**.
3. On every push to `main`, `.github/workflows/deploy.yml` builds the static Next.js export (`out/`) and publishes it live.

## Connect Google Sheets + Apps Script Backend

Yes — a live static site on GitHub Pages can read/write directly to Google Sheets via a deployed Google Apps Script Web App:

1. Create a new Google Sheet and open **Extensions → Apps Script**.
2. Copy the code from [`apps-script/Code.gs`](apps-script/Code.gs) into `Code.gs` and save.
3. Click **Deploy → New deployment → Web app**:
   - **Execute as**: `Me`
   - **Who has access**: `Anyone`
4. Copy the Web App URL (`https://script.google.com/macros/s/.../exec`).
5. Paste the URL into the app's **Settings → Google Sheets + Apps Script Backend** (or set it as a GitHub Actions Repository Variable named `NEXT_PUBLIC_APPS_SCRIPT_URL` so it is bundled automatically on deploy).
