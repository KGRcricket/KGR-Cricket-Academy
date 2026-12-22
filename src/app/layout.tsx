import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Crimson_Pro, Geist_Mono } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const headingFont = Cormorant_Garamond({ variable: "--font-heading", subsets: ["latin"], weight: ["300", "500", "700"] });
const bodyFont = Crimson_Pro({ variable: "--font-body", subsets: ["latin"], weight: ["300", "400", "600"] });

export const metadata: Metadata = {
  title: { default: "Cricket Academy Management", template: "%s · Cricket Academy" },
  description: "Students, monthly fees, discounts and stock for a cricket academy.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-IN" className="dark">
      <body className={`${headingFont.variable} ${bodyFont.variable} ${geistMono.variable} min-h-dvh font-body antialiased`}>
        {children}
        <Toaster richColors position="top-center" />
      </body>
    </html>
  );
}
