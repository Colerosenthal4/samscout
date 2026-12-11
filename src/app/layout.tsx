import type { Metadata } from "next";
import { Barlow, Barlow_Condensed, Saira_Stencil } from "next/font/google";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import "./globals.css";

const barlow = Barlow({ variable: "--font-barlow", subsets: ["latin"], weight: ["400", "500", "600", "700"] });
const condensed = Barlow_Condensed({ variable: "--font-condensed", subsets: ["latin"], weight: ["600", "700"] });
const stencil = Saira_Stencil({ variable: "--font-saira", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "SamScout: find government contracts you can win",
  description: "AI software for government contractors. It searches SAM.gov every night, ranks the contracts that fit what you sell, and reads the fine print before you bid.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${barlow.variable} ${condensed.variable} ${stencil.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <SiteHeader />
        <div className="flex-1">{children}</div>
        <SiteFooter />
      </body>
    </html>
  );
}
