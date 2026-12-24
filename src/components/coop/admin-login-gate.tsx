"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  Eye,
  EyeOff,
  AlertCircle,
  Lock,
  User,
  UserCheck,
  Loader2,
  ArrowRight,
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

export const ADMIN_AUTH_STORAGE_KEY = "psl_coop_admin_auth_date";

export function getTodayDateStamp(): string {
  const now = new Date();
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  const yyyy = now.getFullYear();
  return `${mm}-${dd}-${yyyy}`;
}

export function getTodayAdminPassword(): string {
  return `Ad${getTodayDateStamp()}min`;
}

export function isAdminAuthenticatedToday(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return (
      window.sessionStorage.getItem(ADMIN_AUTH_STORAGE_KEY) ===
      getTodayDateStamp()
    );
  } catch {
    return false;
  }
}

export function clearAdminAuth(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(ADMIN_AUTH_STORAGE_KEY);
  } catch {
    // ignore
  }
}

interface AdminLoginGateProps {
  onSuccess: () => void;
}

export function AdminLoginGate({ onSuccess }: AdminLoginGateProps) {
  const { data } = useCoop();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [errorKey, setErrorKey] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    setTimeout(() => {
      const expectedPassword = getTodayAdminPassword();
      if (username.trim() !== "admin" || password !== expectedPassword) {
        setError("Invalid username or password. Please try again.");
        setErrorKey((k) => k + 1);
        setSubmitting(false);
        return;
      }

      try {
        window.sessionStorage.setItem(
          ADMIN_AUTH_STORAGE_KEY,
          getTodayDateStamp()
        );
      } catch {
        // ignore
      }
      setSubmitting(false);
      onSuccess();
    }, 220);
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-background flex flex-col items-center justify-center px-4 py-10">
      {/* Subtle Ambient Background Orbs */}
      <div
        className="pointer-events-none absolute -top-24 -left-24 h-72 w-72 rounded-full bg-teal-400/15 blur-3xl animate-float-slow"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-emerald-400/15 blur-3xl animate-float-slow"
        style={{ animationDelay: "3s" }}
        aria-hidden="true"
      />

      <div className="relative w-full max-w-md space-y-6 animate-page-enter">
        <div className="text-center space-y-2.5">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-600 to-emerald-700 text-white shadow-[0_8px_24px_rgba(15,118,110,0.3)]">
            <ShieldCheck className="h-7 w-7" />
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            {data.settings.coopName}
          </h1>
          <p className="text-sm text-muted-foreground">
            Officer &amp; Admin Dashboard Sign In
          </p>
        </div>

        <Card className="shadow-[0_12px_36px_rgba(15,23,42,0.06)] border-border/90">
          <CardHeader className="pb-4">
            <CardTitle className="text-base">Admin Login</CardTitle>
            <CardDescription>
              Enter your administrator credentials to manage members, shares,
              and loans.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div
                  key={errorKey}
                  className="animate-shake flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50/90 p-3 text-xs font-medium text-rose-700"
                  role="alert"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="admin-user">Username</Label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="admin-user"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Enter username"
                    autoComplete="username"
                    className="pl-9"
                    disabled={submitting}
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="admin-pass">Password</Label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="admin-pass"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    autoComplete="current-password"
                    className="pl-9 pr-10"
                    disabled={submitting}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground transition-colors cursor-pointer"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                size="lg"
                className="w-full"
                disabled={submitting}
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Signing In...
                  </>
                ) : (
                  <>
                    Sign In <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="text-center">
          <Link
            href="/member"
            className="inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-card/80 px-4 py-2 text-xs font-medium text-muted-foreground shadow-xs transition-all hover:border-primary/40 hover:text-primary hover:bg-card"
          >
            <UserCheck className="h-3.5 w-3.5 text-primary" /> Member or
            Assigned Admin? Sign in with Email &amp; PIN
          </Link>
        </div>
      </div>
    </div>
  );
}
