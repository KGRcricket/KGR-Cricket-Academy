import type { Metadata, Viewport } from "next";
import { Mukta, Geist_Mono } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { Splash } from "@/components/splash/splash";
import { SPLASH_SCRIPT } from "@/components/splash/splash-script";
import { BRAND_NAME } from "@/lib/brand";
import { THEME_SCRIPT } from "@/lib/theme";
import "./globals.css";

const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"], preload: false });
// Clear, plain digits for money, and it also covers Hindi if needed later. latin-ext has the ₹ sign.
const mukta = Mukta({ variable: "--font-mukta", subsets: ["latin", "latin-ext"], weight: ["400", "500", "600", "700"] });

// The live address, needed for the picture shown when a link is shared. Netlify sets URL by itself.
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || process.env.URL;

export const metadata: Metadata = {
  ...(siteUrl ? { metadataBase: new URL(siteUrl) } : {}),
  title: { default: BRAND_NAME, template: `%s · ${BRAND_NAME}` },
  description: "Students, monthly fees, discounts and stock for KGR Academy.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#1b46a8" },
    { media: "(prefers-color-scheme: dark)", color: "#071c5c" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The scripts add "dark" and data-splash to <html> before React starts.
    <html lang="en-IN" className={`${mukta.variable} ${geistMono.variable}`} suppressHydrationWarning>
      <body className="min-h-dvh antialiased">
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: SPLASH_SCRIPT }} />
        <Splash />
        {children}
        <Toaster position="top-center" />
      </body>
    </html>
  );
}
