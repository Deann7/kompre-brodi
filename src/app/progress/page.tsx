"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { useEffect, useState } from "react";
import Reveal from "@/components/Reveal";
import type { Progress } from "@/lib/progress";

const labels: Record<keyof Progress["categories"], string> = {
  knowledge: "Akurasi pengetahuan",
  reasoning: "Penalaran klinis",
  completeness: "Kelengkapan",
  communication: "Komunikasi",
  followUp: "Pertanyaan lanjutan",
};

const date = (iso: string) => new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });

export default function ProgressPage() {
  const [data, setData] = useState<Progress | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/progress")
      .then((r) => r.json())
      .then((d) => (d.error ? setError(d.error) : setData(d)));
  }, []);

  if (error) return <p className="card bg-red-500/10 p-4 text-sm text-red-700 dark:text-red-300">{error}</p>;
  if (!data) return <p className="text-sm text-muted">Memuat…</p>;
  if (data.sessions === 0) {
    return (
      <div className="card mx-auto max-w-md space-y-3 p-6 text-center">
        <p className="text-sm text-muted">Belum ada ujian yang dievaluasi.</p>
        <Link href="/cases" className="btn btn-primary">Mulai ujian kasus</Link>
      </div>
    );
  }

  const keys = Object.keys(labels) as (keyof typeof labels)[];

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <Reveal>
        <p className="eyebrow">Kemajuan</p>
        <h1 className="display mt-3 text-4xl sm:text-5xl">Perkembangan belajar Anda.</h1>
      </Reveal>

      <Reveal>
        <div className="grid grid-cols-2 gap-4">
          {[
            [data.sessions, "sesi ujian"],
            [data.average, "rata-rata skor (estimasi AI)"],
          ].map(([value, label]) => (
            <div key={label} className="card p-6">
              <p className="display text-5xl text-brand tabular-nums">{value}</p>
              <p className="text-sm text-muted">{label}</p>
            </div>
          ))}
        </div>
      </Reveal>

      <Reveal>
        <section className="card space-y-4 p-6">
          <h2 className="font-semibold">Rata-rata per kategori</h2>
          <dl className="grid gap-4 sm:grid-cols-2">
            {keys.map((k) => (
              <div key={k}>
                <dt className="flex justify-between text-sm">
                  <span>{labels[k]}</span>
                  <span className="tabular-nums">{data.categories[k]}</span>
                </dt>
                <dd className="mt-1 h-1.5 overflow-hidden rounded-full bg-soft">
                  <motion.div className="h-full rounded-full bg-brand" initial={{ width: 0 }} whileInView={{ width: `${data.categories[k]}%` }} viewport={{ once: true }} transition={{ duration: 0.9, ease: "easeOut" }} />
                </dd>
              </div>
            ))}
          </dl>
        </section>
      </Reveal>

      <section className="space-y-3">
        <Reveal><h2 className="display text-3xl">Topik dan jadwal ulang</h2></Reveal>
        <ul className="space-y-2">
          {data.topics.map((t, i) => (
            <Reveal key={t.topic} delay={Math.min(i, 5) * 0.04}>
              <li className="card flex items-center justify-between gap-4 p-4 text-sm">
                <span className="min-w-0">
                  <span className="block truncate font-medium">{t.topic}</span>
                  <span className="text-muted">{t.attempts}× latihan · rata-rata {t.average} · terakhir {t.latest} ({date(t.last)})</span>
                </span>
                <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${t.overdue ? "bg-red-500/10 text-red-700 dark:text-red-300" : "bg-soft text-muted"}`}>
                  {t.overdue ? "Waktunya diulang" : `Ulang ${date(t.due)}`}
                </span>
              </li>
            </Reveal>
          ))}
        </ul>
      </section>

      {data.revision.length > 0 && (
        <Reveal>
          <section className="card space-y-3 p-6">
            <h2 className="font-semibold">Topik revisi yang sering muncul</h2>
            <ul className="space-y-2 text-sm">
              {data.revision.map((r) => (
                <li key={r.text} className="flex items-start justify-between gap-3">
                  <span className="text-muted">{r.text}</span>
                  <span className="shrink-0 rounded-full bg-soft px-2 py-0.5 text-xs">{r.count}×</span>
                </li>
              ))}
            </ul>
          </section>
        </Reveal>
      )}
    </div>
  );
}
