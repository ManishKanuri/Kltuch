import type { Metadata } from "next";
import { Source_Sans_3 } from "next/font/google";
import "./globals.css";

// The dashboard deck's typeface: a sturdy humanist sans for titles, tables and figures.
const sourceSans = Source_Sans_3({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "KLUTCH SportsEd — Programme Dashboard",
  description:
    "KLUTCH SportsEd programme dashboard: PET session tracking, coach attendance, tournaments and school analytics.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={`${sourceSans.variable} font-sans antialiased`}>{children}</body>
    </html>
  );
}
