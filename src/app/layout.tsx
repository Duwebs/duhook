import type { Metadata } from "next";
import {
  Barlow_Condensed,
  Inter,
  JetBrains_Mono,
  Instrument_Serif,
} from "next/font/google";
import "./globals.css";

const barlowCondensed = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-barlow-condensed",
});

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-instrument-serif",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://duhook.vercel.app"),
  title: {
    default: "Duhook — Serverless Telegram Bot Hosting, Webhooks & Python Runner",
    template: "%s | Duhook",
  },
  description:
    "Deploy Telegram bots from GitHub or ZIP archives with serverless webhooks, isolated Python runner ports, .env secret management, HTTP Range streaming proxy, and live logs.",
  keywords: [
    "Telegram bot hosting",
    "free Telegram bot hosting",
    "serverless Telegram webhook",
    "Python Telegram bot runner",
    "GitHub Telegram bot deploy",
    "Duhook",
  ],
  authors: [{ name: "Durgesh (Duwebs)", url: "https://github.com/Duwebs" }],
  creator: "Durgesh (Duwebs)",
  alternates: {
    canonical: "https://duhook.vercel.app",
  },
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: "/logo.svg",
    shortcut: "/logo.svg",
    apple: "/logo.svg",
  },
  openGraph: {
    title: "Duhook — Serverless Telegram Bot Hosting & Python Runner",
    description:
      "Deploy Telegram bots from GitHub or ZIP with verified webhooks, .env secrets, HTTP Range streaming proxy, and live logs.",
    url: "https://duhook.vercel.app",
    siteName: "Duhook",
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Duhook — Serverless Telegram Bot Hosting",
    description:
      "Host Telegram bots from GitHub or ZIP with verified webhooks, .env secrets, and live runner logs.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`dark ${barlowCondensed.variable} ${instrumentSerif.variable} ${inter.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-screen bg-[#f7f7f5] text-zinc-900 dark:bg-black dark:text-zinc-100 antialiased selection:bg-emerald-500/30">
        {children}
      </body>
    </html>
  );
}
