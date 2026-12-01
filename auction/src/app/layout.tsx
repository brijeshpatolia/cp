import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Mountains_of_Christmas } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Festive display face for headings, team names and the big screen.
const christmas = Mountains_of_Christmas({
  variable: "--font-christmas",
  weight: "700",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Christmas Perks Auction",
  description: "Check in, meet your team, and bid for perks. Merry Christmas!",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbf8f3" },
    { media: "(prefers-color-scheme: dark)", color: "#0b1a14" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} ${christmas.variable} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
