import type { Metadata } from "next";
import "./globals.css";
import "leaflet/dist/leaflet.css";

export const metadata: Metadata = {
  title: "Harrison Landscape Pro — Commercial Contract Estimating & Set-Price Book",
  description:
    "Across-the-board set-price commercial landscaping contract estimating, 100% subcontracted execution, live rock & mulch yard finder, and 1-page Boss Review reports.",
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
