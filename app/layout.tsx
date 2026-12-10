import type { Metadata } from "next";
import { JetBrains_Mono, Public_Sans } from "next/font/google";
import AppShell from "./components/AppShell";
import "./globals.css";

// Public Sans: a workhorse sans drawn for government forms, which is the
// world this tool borrows from. JetBrains Mono only for scores, money, days
// and BID numbers.
const sans = Public_Sans({ variable: "--font-sans", subsets: ["latin"] });
const mono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["500", "700"],
});

export const metadata: Metadata = {
  title: "SE GROWTHX – Upwork Proposal Analyzer",
  description: "Analyze Upwork jobs, write proposals, and track sent bids.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${sans.variable} ${mono.variable}`}>
      <body suppressHydrationWarning>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
