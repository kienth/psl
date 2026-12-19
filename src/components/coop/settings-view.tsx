"use client";

import React, { useEffect, useState } from "react";
import {
  Save,
  CloudUpload,
  CloudDownload,
  RotateCcw,
  Download,
  CheckCircle2,
  FileSpreadsheet,
} from "lucide-react";
import { useCoop } from "@/context/coop-context";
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
import { Badge } from "@/components/ui/badge";

export function SettingsView() {
  const {
    data,
    syncing,
    updateSettings,
    resetDemoData,
    syncPush,
    syncPull,
  } = useCoop();

  const [coopName, setCoopName] = useState(data.settings.coopName);
  const [currencySymbol, setCurrencySymbol] = useState(
    data.settings.currencySymbol
  );
  const [shareValue, setShareValue] = useState(String(data.settings.shareValue));
  const [maxLoanPct, setMaxLoanPct] = useState(
    String(Math.round(data.settings.maxLoanMultiplier * 100))
  );
  const [fiscalYear, setFiscalYear] = useState(String(data.settings.fiscalYear));
  const [appsScriptUrl, setAppsScriptUrl] = useState(
    data.settings.appsScriptUrl
  );

  useEffect(() => {
    setCoopName(data.settings.coopName);
    setCurrencySymbol(data.settings.currencySymbol);
    setShareValue(String(data.settings.shareValue));
    setMaxLoanPct(String(Math.round(data.settings.maxLoanMultiplier * 100)));
    setFiscalYear(String(data.settings.fiscalYear));
    setAppsScriptUrl(data.settings.appsScriptUrl);
  }, [data.settings]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedShare = Math.max(1, Number(shareValue) || 500);
    const parsedMult = Math.max(10, Number(maxLoanPct) || 100) / 100;
    const parsedYear = Math.max(2020, Math.floor(Number(fiscalYear) || 2026));

    updateSettings({
      coopName: coopName.trim() || "PSL Cooperative",
      currencySymbol: currencySymbol.trim() || "₱",
      shareValue: parsedShare,
      maxLoanMultiplier: parsedMult,
      fiscalYear: parsedYear,
      appsScriptUrl: appsScriptUrl.trim(),
    });
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `coop-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleReset = () => {
    if (
      window.confirm(
        "Reset all local data back to the default sample cooperative data?"
      )
    ) {
      resetDemoData();
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Configure fixed share pricing, loan limits, and Google Sheets backend
          sync.
        </p>
      </div>

      {/* Cooperative & Share Rules */}
      <form onSubmit={handleSave} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Cooperative &amp; Fixed Share Rules
            </CardTitle>
            <CardDescription>
              Changing the fixed share value immediately recalculates every
              member&apos;s share capital and max loanable amount.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="set-name">Cooperative Name</Label>
                <Input
                  id="set-name"
                  value={coopName}
                  onChange={(e) => setCoopName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="set-currency">Currency Symbol</Label>
                <Input
                  id="set-currency"
                  value={currencySymbol}
                  onChange={(e) => setCurrencySymbol(e.target.value)}
                  placeholder="₱ or $"
                  maxLength={5}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="set-share-val">Fixed Amount per Share</Label>
                <Input
                  id="set-share-val"
                  type="number"
                  min={1}
                  step="any"
                  value={shareValue}
                  onChange={(e) => setShareValue(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="set-loan-pct">Max Loan (% of Shares)</Label>
                <Input
                  id="set-loan-pct"
                  type="number"
                  min={10}
                  max={500}
                  step={5}
                  value={maxLoanPct}
                  onChange={(e) => setMaxLoanPct(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="set-year">Fiscal Year</Label>
                <Input
                  id="set-year"
                  type="number"
                  min={2020}
                  max={2100}
                  value={fiscalYear}
                  onChange={(e) => setFiscalYear(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button type="submit">
                <Save className="h-4 w-4" /> Save Settings
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Google Sheets + Apps Script Integration */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-base flex items-center gap-2">
                <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                Google Sheets + Apps Script Backend
              </CardTitle>
              {data.settings.appsScriptUrl ? (
                <Badge variant="success" className="gap-1">
                  <CheckCircle2 className="h-3 w-3" /> Configured
                </Badge>
              ) : (
                <Badge variant="secondary">Local Mode</Badge>
              )}
            </div>
            <CardDescription>
              Connect this static GitHub Pages site directly to a Google Sheet
              using a deployed Google Apps Script Web App URL.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="set-gas-url">Apps Script Web App URL</Label>
              <Input
                id="set-gas-url"
                type="url"
                value={appsScriptUrl}
                onChange={(e) => setAppsScriptUrl(e.target.value)}
                placeholder="https://script.google.com/macros/s/.../exec"
              />
              {data.lastSyncedAt && (
                <p className="text-xs text-muted-foreground">
                  Last synced: {new Date(data.lastSyncedAt).toLocaleString()}
                </p>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={syncing || !appsScriptUrl.trim()}
                onClick={() => syncPull(appsScriptUrl)}
              >
                <CloudDownload className="h-4 w-4" />
                {syncing ? "Syncing..." : "Pull from Sheet"}
              </Button>
              <Button
                type="button"
                disabled={syncing || !appsScriptUrl.trim()}
                onClick={() => syncPush(appsScriptUrl)}
              >
                <CloudUpload className="h-4 w-4" />
                {syncing ? "Syncing..." : "Push to Sheet"}
              </Button>
            </div>

            <div className="rounded-lg border bg-muted/40 p-3.5 text-xs text-muted-foreground space-y-1.5">
              <div className="font-semibold text-foreground">
                Quick Setup (2 minutes):
              </div>
              <ol className="list-decimal pl-4 space-y-1">
                <li>
                  Create a Google Sheet and open{" "}
                  <span className="font-medium text-foreground">
                    Extensions → Apps Script
                  </span>
                  .
                </li>
                <li>
                  Paste the contents of{" "}
                  <code className="rounded bg-muted px-1 py-0.5 text-foreground">
                    apps-script/Code.gs
                  </code>{" "}
                  from this repository and click Save.
                </li>
                <li>
                  Click{" "}
                  <span className="font-medium text-foreground">
                    Deploy → New deployment → Web app
                  </span>{" "}
                  (Execute as: <em>Me</em>, Who has access: <em>Anyone</em>).
                </li>
                <li>
                  Paste the generated{" "}
                  <code className="rounded bg-muted px-1 py-0.5 text-foreground">
                    /exec
                  </code>{" "}
                  URL above and click Save Settings.
                </li>
              </ol>
            </div>
          </CardContent>
        </Card>
      </form>

      {/* Backup & Reset */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Data Management</CardTitle>
          <CardDescription>
            Export a local JSON snapshot or reset back to sample data.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={handleExportJson}>
            <Download className="h-4 w-4" /> Export JSON Backup
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={handleReset}
            className="text-rose-700 hover:bg-rose-50"
          >
            <RotateCcw className="h-4 w-4" /> Reset Sample Data
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
