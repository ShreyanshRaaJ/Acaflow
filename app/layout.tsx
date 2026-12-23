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
  const ogImageUrl = assets.hasOgBanner
    ? `${appUrl}${POMELLI_ASSET_PATHS.ogBanner}`
    : `${appUrl}/og-logo.png`;

  return {
    metadataBase: new URL(appUrl),
    title,
    description,
    icons: {
      icon: [{ url: "/favicon.png", type: "image/png" }],
      shortcut: ["/favicon.png"],
    },
    openGraph: {
      title,
      description,
      url: appUrl,
      siteName: BRAND_DNA.brandName,
      type: "website",
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: "AcaFlow — Academic Flow & Reminders",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImageUrl],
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
