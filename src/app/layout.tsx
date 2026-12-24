import type { Metadata, Viewport } from "next";
import "./globals.css";
import { CoopProvider } from "@/context/coop-context";

export const metadata: Metadata = {
  title: "PSL Cooperative — Shares & Loans MVP",
  description:
    "Modern cooperative management app for member shares, year-end share-capped loans, approval workflows, and Google Sheets sync.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0f766e",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="font-sans">
        <CoopProvider>{children}</CoopProvider>
      </body>
    </html>
  );
}
