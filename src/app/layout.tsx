import type { Metadata } from "next";
import { Geist, Instrument_Serif } from "next/font/google";
import Providers from "@/components/Providers";
import SiteHeader from "@/components/SiteHeader";
import "./globals.css";

const geist = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const instrument = Instrument_Serif({ variable: "--font-instrument", subsets: ["latin"], weight: "400" });

export const metadata: Metadata = {
  title: "KomDef",
  description: "Simulasi ujian lisan kedokteran berbasis kasus dari materi Anda",
};

const themeScript = `(function(){try{var t=localStorage.getItem("komdef:theme");if(!t)t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t}catch(e){}})()`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={`${geist.variable} ${instrument.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-dvh flex-col">
        <Providers>
          <SiteHeader />
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">{children}</main>
          <footer className="border-t border-line px-4 py-6 text-center text-xs text-muted">
            Simulasi edukasi, bukan konsultasi klinis atau penilaian akademik resmi. Skor adalah estimasi AI.
          </footer>
        </Providers>
      </body>
    </html>
  );
}
