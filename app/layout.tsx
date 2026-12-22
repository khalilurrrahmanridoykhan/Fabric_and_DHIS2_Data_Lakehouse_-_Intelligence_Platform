import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import { getDataSource } from "@/lib/data/source";
import DemoNotice from "@/components/DemoNotice";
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

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const dataSource = await getDataSource();
  const snapshot = await dataSource.getSnapshot();

  return (
    <html lang="en" className={`${geistSans.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <DemoNotice exportedAt={snapshot.meta.exported_at} />
        <SiteNav />
        {children}
      </body>
    </html>
  );
}
