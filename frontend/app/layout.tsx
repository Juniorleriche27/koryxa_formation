import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { MessageCircle } from "lucide-react";
import ApiWakeStatus from "@/components/layout/ApiWakeStatus";
import MobileBottomNav from "@/components/layout/MobileBottomNav";
import PwaProvider from "@/components/pwa/PwaProvider";
import TrackingConsentProvider from "@/components/analytics/TrackingConsentProvider";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

const siteUrl = process.env.NEXT_PUBLIC_FORMATION_PUBLIC_URL || process.env.NEXT_PUBLIC_APP_URL || "https://formation.koryxa.fr";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "KORYXA Formation — Formations IA, data et métiers augmentés",
    template: "%s | KORYXA Formation",
  },
  description:
    "Portail officiel des formations KORYXA en intelligence artificielle, data analyse, automatisation IA et métiers augmentés.",
  applicationName: "KORYXA Formation",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "KORYXA",
  },
  formatDetection: {
    telephone: false,
  },
  authors: [{ name: "KORYXA" }],
  creator: "KORYXA",
  publisher: "KORYXA",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: "KORYXA Formation — Formations IA, data et métiers augmentés",
    description:
      "Découvrez les formations KORYXA : IA appliquée, data analyse, automatisation et métiers augmentés.",
    url: "/",
    siteName: "KORYXA Formation",
    type: "website",
    locale: "fr_FR",
    images: [
      {
        url: "/assets/brand/koryxa-og-card.png",
        width: 1200,
        height: 630,
        alt: "KORYXA Formation",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "KORYXA Formation — Formations IA, data et métiers augmentés",
    description: "Portail officiel des formations KORYXA en IA, data et automatisation.",
    images: ["/assets/brand/koryxa-og-card.png"],
  },
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon.png", type: "image/png", sizes: "512x512" },
    ],
    apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
    shortcut: "/favicon.ico",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
  themeColor: "#00a86b",
};

import { ClerkProvider } from "@clerk/nextjs";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const clerkKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;

  const content = (
    <PwaProvider>
      {children}
      <MobileBottomNav />
      <a
        href="https://assistant-formation.koryxa.fr"
        target="_blank"
        rel="noreferrer"
        aria-label="Besoin d’aide ?"
        title="Besoin d'aide ?"
        className="fixed bottom-[76px] right-2.5 md:bottom-5 md:right-5 z-[55] inline-flex h-9 w-9 md:h-12 md:w-12 items-center justify-center rounded-full border border-white/25 bg-[#0B2545]/95 text-white shadow-md shadow-slate-900/20 transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#00a86b] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00a86b] focus-visible:ring-offset-2"
      >
        <MessageCircle className="h-4 w-4 md:h-5 md:w-5" aria-hidden="true" />
      </a>
      <ApiWakeStatus />
      <TrackingConsentProvider />
    </PwaProvider>
  );

  return (
    <html lang="fr" className={inter.variable}>
      <body className="font-sans antialiased">
        {clerkKey ? (
          <ClerkProvider
            publishableKey={clerkKey}
            signInUrl="https://accounts.koryxa.fr/sign-in"
            signUpUrl="https://accounts.koryxa.fr/sign-up"
          >
            {content}
          </ClerkProvider>
        ) : (
          content
        )}
      </body>
    </html>
  );
}
