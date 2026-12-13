import type { Metadata } from "next";
import Link from "next/link";
import { Geist } from "next/font/google";
import "./globals.css";

const geist = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "KomDef",
  description: "Simulasi ujian lisan kedokteran berbasis AI",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={`${geist.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <header className="border-b border-sage bg-white">
          <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
            <Link href="/" className="text-lg font-semibold text-teal">
              KomDef
            </Link>
            <nav className="flex gap-4 text-sm text-forest/80">
              <Link href="/" className="hover:text-teal">Ujian</Link>
              <Link href="/cases" className="hover:text-teal">Kasus</Link>
              <Link href="/materials" className="hover:text-teal">Materi</Link>
              <Link href="/progress" className="hover:text-teal">Kemajuan</Link>
            </nav>
          </div>
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">{children}</main>
        <footer className="px-4 py-4 text-center text-xs text-forest/60">
          Simulasi edukasi, bukan konsultasi klinis atau penilaian akademik resmi.
        </footer>
      </body>
    </html>
  );
}
