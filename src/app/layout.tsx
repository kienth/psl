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
  themeColor: "#0f766e",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="font-sans">
        <CoopProvider>{children}</CoopProvider>
      </body>
    </html>
  );
}
