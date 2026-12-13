"use client";

import { Menu, Moon, Stethoscope, Sun, X } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

const LINKS = [
  { href: "/", label: "Beranda" },
  { href: "/cases", label: "Kasus" },
  { href: "/setup", label: "Topik" },
  { href: "/materials", label: "Materi" },
  { href: "/progress", label: "Kemajuan" },
];

const toggleTheme = () => {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  localStorage.setItem("komdef:theme", next);
};

export default function SiteHeader() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-canvas/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2 font-semibold">
          <span className="grid size-8 place-items-center rounded-xl bg-brand text-on-brand">
            <Stethoscope size={18} />
          </span>
          KomDef
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="relative rounded-full px-4 py-2 text-sm text-muted transition-colors hover:text-ink">
              {active(l.href) && (
                <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-full bg-soft" transition={{ type: "spring", bounce: 0.2, duration: 0.5 }} />
              )}
              <span className={`relative ${active(l.href) ? "font-medium text-ink" : ""}`}>{l.label}</span>
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <button className="btn size-9 !p-0" onClick={toggleTheme} aria-label="Ganti tema">
            <Moon size={16} className="dark:hidden" />
            <Sun size={16} className="hidden dark:block" />
          </button>
          <button className="btn size-9 !p-0 md:hidden" onClick={() => setOpen((v) => !v)} aria-label="Menu" aria-expanded={open}>
            {open ? <X size={16} /> : <Menu size={16} />}
          </button>
        </div>
      </div>

      {open && (
        <nav className="border-t border-line bg-canvas px-4 py-3 md:hidden">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              onClick={() => setOpen(false)}
              className={`block rounded-xl px-3 py-2.5 text-sm ${active(l.href) ? "bg-soft font-medium" : "text-muted"}`}
            >
              {l.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
