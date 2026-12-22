import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import SiteNav from "@/components/SiteNav";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Sierra Leone malaria dashboard (demo)",
  description: "DHIS2 public demo data. Not for real decisions.",
};

// Every route here reads the snapshot and is meant to reflect it live; none
// of it should be served as prerendered static content.
export const instant = false;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <SiteNav />
        {children}
      </body>
    </html>
  );
}
