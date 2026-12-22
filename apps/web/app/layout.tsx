// Inter with its optical-size axis: the same family draws small text sturdier and large text
// finer. Newsreader is for the main headings and the large figures only (ADR 0019).
import "@fontsource-variable/inter/opsz.css";
import "@fontsource-variable/newsreader/opsz.css";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { THEME_SCRIPT } from "@/components/ThemeToggle";
import { SAJT } from "@/lib/kontakt";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Frihetsplan", template: "%s | Frihetsplan" },
  description:
    "Räkna på svensk skatt och pension med alla regler och källor synliga. Uträkningarna görs i din webbläsare.",
  // Every page names its address on frihetsplan.se as the real one, also when it is read from
  // the pages.dev address or from www (ADR 0020).
  metadataBase: new URL(SAJT),
  alternates: { canonical: "./" },
  // Open to search engines since everything became free (ADR 0022).
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f8f6ee" },
    { media: "(prefers-color-scheme: dark)", color: "#101c1b" },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="sv" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <noscript>
          <style>{"[data-reveal]{opacity:1!important;transform:none!important}"}</style>
        </noscript>
      </head>
      <body>
        <SiteHeader />
        <main id="innehall">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
