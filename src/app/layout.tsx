import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Inter, Tiro_Devanagari_Sanskrit } from "next/font/google";
import { Toaster } from "sonner";
import { siteUrl } from "@/lib/site-url";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const cormorant = Cormorant_Garamond({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-cormorant", display: "swap" });
const tiro = Tiro_Devanagari_Sanskrit({ subsets: ["devanagari", "latin"], weight: "400", style: ["normal", "italic"], variable: "--font-tiro", display: "swap" });

const base = siteUrl();

export const metadata: Metadata = {
  metadataBase: new URL(base),
  title: { default: "Gurukul — Learn Vedic Chanting, Stotrams, Mantras, Gita & Sanskrit", template: "%s · Gurukul" },
  description:
    "Structured online courses in Vedic chanting, Stotrams, Mantras, the Bhagavad Gita and Sanskrit — with Devanagari text, transliteration, meanings and pronunciation guidance.",
  keywords: ["Vedic chanting", "Sri Rudram", "Bhagavad Gita", "Sanskrit course", "Stotram", "Mantra", "Vishnu Sahasranamam", "online Gurukul"],
  openGraph: { type: "website", siteName: "Gurukul", locale: "en_IN" },
  twitter: { card: "summary_large_image" },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = { themeColor: "#7a1f1f", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${cormorant.variable} ${tiro.variable}`}>
      <body className="min-h-dvh">
        {children}
        <Toaster position="bottom-right" toastOptions={{ classNames: { toast: "!bg-parchment !border-sand !text-charcoal" } }} />
      </body>
    </html>
  );
}
