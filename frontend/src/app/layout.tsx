import type { Metadata } from "next";
import { Inter } from "next/font/google";

import "./globals.css";

import { Providers } from "@/components/providers";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export const metadata: Metadata = {
  title: { default: "AudienceLens", template: "%s · AudienceLens" },
  description: "AI-powered audience intelligence on a fully synthetic dataset. Independent portfolio project.",
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://audiencelens-pi.vercel.app"),
  openGraph: {
    title: "AudienceLens: explore your best audiences",
    description:
      "AI-powered audience intelligence where every number is traceable. Product management portfolio project on synthetic data, with a live demo.",
    siteName: "AudienceLens",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} font-sans`}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
