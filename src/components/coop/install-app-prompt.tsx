"use client";

import React, { useEffect, useState } from "react";
import { Download, Share, PlusSquare, Smartphone, X, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

const DISMISS_BANNER_KEY = "psl_coop_install_banner_dismissed_v1";

function isIosDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  const iOS = /iPad|iPhone|iPod/.test(ua);
  const iPadOS =
    navigator.platform === "MacIntel" && (navigator.maxTouchPoints || 0) > 1;
  return iOS || iPadOS;
}

function isStandaloneMode(): boolean {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    Boolean(nav.standalone) ||
    window.matchMedia("(display-mode: standalone)").matches
  );
}

let cachedDeferredPrompt: BeforeInstallPromptEvent | null = null;
let swRegistered = false;

export function usePwaInstall() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(cachedDeferredPrompt);
  const [installed, setInstalled] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setInstalled(isStandaloneMode());
    setIsIos(isIosDevice());
    setReady(true);

    // Register service worker once for Android/Chrome PWA installability
    if (!swRegistered && "serviceWorker" in navigator) {
      swRegistered = true;
      const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
      const swUrl = `${basePath}/sw.js`;
      const scope = basePath ? `${basePath}/` : "/";
      navigator.serviceWorker.register(swUrl, { scope }).catch(() => {
        // Ignore in unsupported contexts
      });
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      const ev = e as BeforeInstallPromptEvent;
      cachedDeferredPrompt = ev;
      setDeferredPrompt(ev);
    };

    const onAppInstalled = () => {
      cachedDeferredPrompt = null;
      setDeferredPrompt(null);
      setInstalled(true);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  const triggerInstall = async (): Promise<"accepted" | "dismissed" | "guide"> => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        cachedDeferredPrompt = null;
        setDeferredPrompt(null);
        setInstalled(true);
      }
      return choice.outcome;
    }
    return "guide";
  };

  return {
    ready,
    installed,
    isIos,
    canNativeInstall: Boolean(deferredPrompt),
    triggerInstall,
  };
}

interface InstallAppControlProps {
  variant?: "icon" | "sidebar" | "banner";
  appName?: string;
}

export function InstallAppControl({
  variant = "icon",
  appName = "PSL Cooperative",
}: InstallAppControlProps) {
  const { ready, installed, isIos, canNativeInstall, triggerInstall } =
    usePwaInstall();
  const [guideOpen, setGuideOpen] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(true);

  useEffect(() => {
    try {
      setBannerDismissed(
        window.localStorage.getItem(DISMISS_BANNER_KEY) === "1"
      );
    } catch {
      setBannerDismissed(false);
    }
  }, []);

  if (!ready || installed) return null;

  const handleClick = async () => {
    const res = await triggerInstall();
    if (res === "guide") {
      setGuideOpen(true);
    }
  };

  const handleDismissBanner = () => {
    setBannerDismissed(true);
    try {
      window.localStorage.setItem(DISMISS_BANNER_KEY, "1");
    } catch {
      // ignore
    }
  };

  const guideModal = (
    <Dialog
      open={guideOpen}
      onOpenChange={setGuideOpen}
      title={`Install ${appName} App`}
      description="Add this app to your home screen for instant 1-tap access without opening your browser."
      className="sm:max-w-md"
    >
      <div className="space-y-4 text-sm">
        {isIos ? (
          <div className="space-y-3">
            <div className="flex items-start gap-3 rounded-xl border border-border/80 bg-muted/35 p-3.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700 font-bold text-xs">
                1
              </div>
              <div className="space-y-0.5 text-xs">
                <div className="font-semibold text-foreground flex items-center gap-1.5">
                  Tap the Share button <Share className="h-3.5 w-3.5 text-primary" />
                </div>
                <p className="text-muted-foreground">
                  Open this page in <strong>Safari</strong> and tap the Share
                  icon at the bottom (or top) bar.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-xl border border-border/80 bg-muted/35 p-3.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700 font-bold text-xs">
                2
              </div>
              <div className="space-y-0.5 text-xs">
                <div className="font-semibold text-foreground flex items-center gap-1.5">
                  Tap &ldquo;Add to Home Screen&rdquo;{" "}
                  <PlusSquare className="h-3.5 w-3.5 text-primary" />
                </div>
                <p className="text-muted-foreground">
                  Scroll down in the share sheet, tap{" "}
                  <strong>Add to Home Screen</strong>, then tap{" "}
                  <strong>Add</strong>.
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-start gap-3 rounded-xl border border-border/80 bg-muted/35 p-3.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700 font-bold text-xs">
                1
              </div>
              <div className="space-y-0.5 text-xs">
                <div className="font-semibold text-foreground">
                  Open your browser menu (&#8942;)
                </div>
                <p className="text-muted-foreground">
                  In <strong>Chrome</strong> or <strong>Edge</strong> on Android
                  or Desktop, tap the menu icon in the top-right corner.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-xl border border-border/80 bg-muted/35 p-3.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700 font-bold text-xs">
                2
              </div>
              <div className="space-y-0.5 text-xs">
                <div className="font-semibold text-foreground">
                  Tap &ldquo;Install app&rdquo; or &ldquo;Add to Home screen&rdquo;
                </div>
                <p className="text-muted-foreground">
                  The app icon will appear right on your home screen and launch
                  full-screen like a native app.
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="flex items-center gap-2 rounded-xl border border-emerald-200/80 bg-emerald-50/60 px-3.5 py-2.5 text-xs text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>
            Stays signed in automatically when{" "}
            <strong>Remember this device</strong> is enabled.
          </span>
        </div>

        <div className="flex justify-end pt-1">
          <Button type="button" onClick={() => setGuideOpen(false)}>
            Got it
          </Button>
        </div>
      </div>
    </Dialog>
  );

  if (variant === "banner") {
    if (bannerDismissed) return guideModal;
    return (
      <>
        <div className="relative flex items-center justify-between gap-3 rounded-2xl border border-teal-200/80 bg-gradient-to-r from-teal-50/90 via-white to-emerald-50/70 px-4 py-3 shadow-xs animate-card-enter">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-teal-600 to-emerald-700 text-white shadow-xs">
              <Smartphone className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-foreground">
                Install {appName} App
              </div>
              <p className="text-[11px] text-muted-foreground leading-snug">
                {canNativeInstall
                  ? "Add to your phone for instant 1-tap access."
                  : isIos
                  ? "Add to your iPhone / iPad home screen in 2 taps."
                  : "Install on Android, iOS, or Desktop — no browser needed."}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <Button
              type="button"
              size="sm"
              onClick={() => void handleClick()}
              className="h-8 px-3 text-xs"
            >
              <Download className="h-3.5 w-3.5" /> Install
            </Button>
            <button
              type="button"
              onClick={handleDismissBanner}
              className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
              aria-label="Dismiss install banner"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
        {guideModal}
      </>
    );
  }

  if (variant === "sidebar") {
    return (
      <>
        <button
          type="button"
          onClick={() => void handleClick()}
          className="flex h-9 w-full items-center justify-between rounded-xl border border-teal-200/80 bg-teal-50/60 px-3 text-xs font-semibold text-teal-800 shadow-xs transition-all hover:bg-teal-100/70 cursor-pointer"
        >
          <span className="inline-flex items-center gap-2">
            <Download className="h-3.5 w-3.5 text-teal-700" /> Install App
          </span>
          <span className="text-[10px] font-medium text-teal-700/80">
            Android / iOS
          </span>
        </button>
        {guideModal}
      </>
    );
  }

  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={() => void handleClick()}
        className="h-8 px-2 sm:px-2.5 text-xs gap-1.5 border-teal-200 bg-teal-50/60 text-teal-800 hover:bg-teal-100/70 hover:text-teal-900"
        title="Install app on Android, iOS, or Desktop"
      >
        <Download className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Install App</span>
      </Button>
      {guideModal}
    </>
  );
}
