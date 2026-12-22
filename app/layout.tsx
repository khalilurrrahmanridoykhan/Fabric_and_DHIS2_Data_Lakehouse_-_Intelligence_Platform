import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import SiteNav from "@/components/SiteNav";
import FabricConnectedNotice from "@/components/FabricConnectedNotice";
import FabricFallbackNotice from "@/components/FabricFallbackNotice";
import { getDataSource, getDataSourceMode } from "@/lib/data/source";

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
  const { snapshot, fellBackToSnapshot } = await dataSource.getSnapshot();
  const mode = getDataSourceMode();
  const liveFabric = mode === "fabric" && !fellBackToSnapshot;

  return (
    <html lang="en" className={`${geistSans.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        {liveFabric ? <FabricConnectedNotice /> : null}
        {fellBackToSnapshot ? <FabricFallbackNotice exportedAt={snapshot.meta.exported_at} /> : null}
        <SiteNav />
        {children}
      </body>
    </html>
  );
}
