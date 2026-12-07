import type { Metadata } from "next";
import { Newsreader, Source_Sans_3 } from "next/font/google";
import "./globals.css";

// The dashboard deck's typeface: a sturdy humanist sans for titles, tables and figures.
const sourceSans = Source_Sans_3({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

// KLUTCH Connect's newsletter type: a serif drawn for reading news on screen,
// for the masthead, headlines and articles.
const newsreader = Newsreader({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--font-serif",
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
      <body className={`${sourceSans.variable} ${newsreader.variable} font-sans antialiased`}>{children}</body>
    </html>
  );
}
