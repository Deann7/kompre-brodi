"use client";

import { useEffect, useState } from "react";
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

  if (error) return <p className="rounded-md bg-red-50 p-3 text-sm text-red-800">{error}</p>;
  if (!data) return <p className="text-sm">Memuat…</p>;
  if (data.sessions === 0) return <p className="text-sm text-forest/70">Belum ada ujian yang dievaluasi.</p>;

  const keys = Object.keys(labels) as (keyof typeof labels)[];

  return (
    <div className="space-y-6">
      <div className="flex gap-8">
        <div>
          <p className="text-3xl font-semibold text-teal">{data.sessions}</p>
          <p className="text-sm text-forest/70">sesi ujian</p>
        </div>
        <div>
          <p className="text-3xl font-semibold text-teal">{data.average}</p>
          <p className="text-sm text-forest/70">rata-rata skor (estimasi AI)</p>
        </div>
      </div>

      <section className="space-y-2">
        <h2 className="font-semibold">Rata-rata per kategori</h2>
        <dl className="grid gap-2 sm:grid-cols-2">
          {keys.map((k) => (
            <div key={k}>
              <dt className="flex justify-between text-sm">
                <span>{labels[k]}</span>
                <span>{data.categories[k]}</span>
              </dt>
              <dd className="h-2 rounded bg-sage">
                <div className="h-2 rounded bg-teal" style={{ width: `${data.categories[k]}%` }} />
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold">Topik dan jadwal ulang</h2>
        <ul className="space-y-2">
          {data.topics.map((t) => (
            <li key={t.topic} className="flex items-center justify-between rounded-md border border-sage bg-white p-3 text-sm">
              <span>
                <span className="block font-medium">{t.topic}</span>
                <span className="text-forest/70">
                  {t.attempts}× latihan · rata-rata {t.average} · terakhir {t.latest} ({date(t.last)})
                </span>
              </span>
              <span className={t.overdue ? "font-medium text-red-700" : "text-forest/70"}>
                {t.overdue ? "Waktunya diulang" : `Ulang ${date(t.due)}`}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {data.revision.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-semibold">Topik revisi yang sering muncul</h2>
          <ul className="list-disc pl-5 text-sm">
            {data.revision.map((r) => (
              <li key={r.text}>
                {r.text} <span className="text-forest/60">({r.count}×)</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
