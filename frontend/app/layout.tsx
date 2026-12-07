import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Archivo, IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { SiteHeader } from "@/components/SiteHeader";
import { WakingBanner } from "@/components/WakingBanner";
import { SiteFooter } from "@/components/SiteFooter";
import { ToastProvider } from "@/components/Toast";
import { SessionProvider } from "@/lib/session";
import "./globals.css";

const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo", display: "swap" });
const plexSans = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-plex-sans", display: "swap" });
const plexMono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-plex-mono", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL("https://nirmaanrate.vercel.app"),
  title: { default: "NirmaanRate · Construction material prices from local dealers", template: "%s · NirmaanRate" },
  description: "Compare today's cement, TMT steel, sand, aggregate, brick and block rates from verified dealers in your city, with GST and delivery added.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#14201c" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${archivo.variable} ${plexSans.variable} ${plexMono.variable}`}>
      <body className="flex min-h-dvh flex-col">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-slip focus:border-2 focus:border-ink focus:px-4 focus:py-2 focus:text-ink">
          Skip to main content
        </a>
        <SessionProvider>
          <ToastProvider>
            {/* header reads the URL, so it streams in after the static shell */}
            <Suspense fallback={<div className="h-16 border-b border-board-line bg-board" />}><SiteHeader /></Suspense>
            <WakingBanner />
            <main id="main" className="mx-auto w-full max-w-[1120px] flex-1 px-4 py-6 sm:py-8">{children}</main>
            <SiteFooter />
          </ToastProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
