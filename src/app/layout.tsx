import type { Metadata } from "next";
import "./globals.css";
import "leaflet/dist/leaflet.css";

export const metadata: Metadata = {
  title: "ProBid Landscape — Commercial Quoting, Pricing Guide & Logistics",
  description:
    "Standardized commercial landscaping estimating, live rock & mulch yard finder, full expense & fuel calculator, and one-page executive Boss Review reports.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900">{children}</body>
    </html>
  );
}
