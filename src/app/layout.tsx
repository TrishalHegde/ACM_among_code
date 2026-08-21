import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AMONG CODE — The Four Stations",
  description: "Final Round Mission Control",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="space-bg scanline">
        <div className="grid-overlay" />
        {children}
      </body>
    </html>
  );
}
