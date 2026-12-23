import type { Metadata } from "next";
import {
  Instrument_Serif,
  JetBrains_Mono,
  Plus_Jakarta_Sans,
} from "next/font/google";
import "./globals.css";
import { AcaFlowProvider } from "@/lib/demo-store";
import { AppShell } from "@/components/layout/AppShell";
import { BRAND_DNA, POMELLI_ASSET_PATHS } from "@/brand-dna.config";
import { detectPomelliAssets } from "@/lib/brand-assets";
import { getAppUrl } from "@/lib/app-url";

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: ["400"],
  style: ["normal", "italic"],
  variable: "--font-instrument-serif",
  display: "swap",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export function generateMetadata(): Metadata {
  const assets = detectPomelliAssets();
  const appUrl = getAppUrl();
  const title = `${BRAND_DNA.brandName} — Exam-Aware Academic Calendar & Adaptive Workflow`;
  const description =
    "Evergreen exam-aware academic calendar, adaptive resolution streak engine with automatic annual New Year rollovers, and 2-way Telegram/WhatsApp reminders for Indian college students.";
  const ogImageUrl = `${appUrl}${POMELLI_ASSET_PATHS.ogBanner}`;

  return {
    metadataBase: new URL(appUrl),
    title,
    description,
    openGraph: {
      title,
      description,
      url: appUrl,
      siteName: BRAND_DNA.brandName,
      type: "website",
      ...(assets.hasOgBanner ? { images: [{ url: ogImageUrl }] } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      ...(assets.hasOgBanner ? { images: [ogImageUrl] } : {}),
    },
  };
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`dark ${instrumentSerif.variable} ${plusJakartaSans.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-screen bg-background text-foreground antialiased selection:bg-[#E85D2A]/25 selection:text-foreground">
        <AcaFlowProvider>
          <AppShell>{children}</AppShell>
        </AcaFlowProvider>
      </body>
    </html>
  );
}
