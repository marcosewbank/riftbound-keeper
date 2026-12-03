import type { Metadata, Viewport } from "next";
import { Fraunces, Source_Sans_3 } from "next/font/google";
import { Suspense } from "react";
import { SessionProvider } from "next-auth/react";
import { Nav } from "@/components/Nav";
import { SessionRefresh } from "@/components/SessionRefresh";
import "./globals.css";

const display = Fraunces({ subsets: ["latin"], variable: "--font-display" });
const sans = Source_Sans_3({ subsets: ["latin"], variable: "--font-sans" });

export const metadata: Metadata = {
  title: {
    default: "Riftbound Keeper",
    template: "%s · Riftbound Keeper",
  },
  description: "A personal Riftbound collection. The catalog is bundled. Counts and storage notes are stored for your account.",
  applicationName: "Riftbound Keeper",
};

export const viewport: Viewport = {
  themeColor: "#241910",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable}`}>
      <body>
        <SessionProvider>
          <div className="app-shell">
            <div className="app-main">{children}</div>
            <Suspense fallback={<div className="tabbar" />}>
              <SessionRefresh />
              <Nav />
            </Suspense>
          </div>
        </SessionProvider>
      </body>
    </html>
  );
}
