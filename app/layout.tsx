import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Sekoele — MSME Intelligence Platform",
  description:
    "AI-powered beneficiary tracking, WhatsApp business assistant, and finance readiness for MSME development programs in Lesotho.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
