import type { Metadata } from "next";
import { Cormorant_Garamond, Inter, Oswald } from "next/font/google";
import { AuthProvider } from "@/lib/auth";
import "./globals.css";

const cormorant = Cormorant_Garamond({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-cormorant" });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const oswald = Oswald({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-oswald" });

export const metadata: Metadata = {
  title: { default: "Ruach School of Supernatural Encounters", template: "%s · Ruach School" },
  description: "A six-month school of the Spirit: supernatural encounters, divine transformation, power impartation and manifest dominion. Every Saturday, 6:30 AM – 12 PM, onsite and online.",
  icons: { icon: "/favicon.png", apple: "/brand/logo-192.png" },
  openGraph: { title: "Ruach School of Supernatural Encounters", description: "Encounter Christ. Be transformed. Receive the mantle and power to dominate.", images: ["/images/live/congregation-worship.jpg"] },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${cormorant.variable} ${inter.variable} ${oswald.variable}`}>
      <body className="antialiased"><AuthProvider>{children}</AuthProvider></body>
    </html>
  );
}
