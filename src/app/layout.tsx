import type { Metadata } from "next";
// v0.19.4: Geist/Geist Mono are SELF-HOSTED via the official `geist` package
// (SIL-OFL-1.1, shipped inside node_modules) instead of next/font/google.
// Production builds no longer require fonts.googleapis.com — a flaky or
// blocked network previously failed `next build` outright. The CSS variables
// (--font-geist-sans / --font-geist-mono) are unchanged, so no CSS moves.
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { Providers } from "./providers";
import { cookies, headers } from "next/headers";

export const metadata: Metadata = {
  title: "HAYDEV LeadOS — Lead Management",
  description: "Every lead has an owner. Every lead has a next action. Nothing gets lost. — HayDev LeadOS",
  // v0.20 §32 repair: local same-origin icon — the previous external CDN URL
  // was silently blocked by the production CSP (img-src 'self').
  icons: { icon: "/logo.svg" },
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const cookieStore = await cookies();
  const initialLocale = (cookieStore.get("leados_locale")?.value as "hy" | "ru" | "en" | undefined) ?? "hy";
  // v0.20 §13: per-request nonce from the security proxy — passed to
  // next-themes so its inline no-FOUC script passes the production CSP.
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang={initialLocale} suppressHydrationWarning>
      <body className={`${GeistSans.variable} ${GeistMono.variable} antialiased bg-background text-foreground`}>
        <Providers initialLocale={initialLocale} nonce={nonce}>{children}</Providers>
        <Toaster />
      </body>
    </html>
  );
}
