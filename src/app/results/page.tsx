"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import Reveal from "@/components/Reveal";
import { save, useStored } from "@/hooks/useStorage";
import type { Evaluation } from "@/lib/schemas";
import type { Session } from "@/lib/types";

const labels: Record<keyof Evaluation["categories"], string> = {
  knowledge: "Akurasi pengetahuan · 30%",
  reasoning: "Penalaran klinis · 25%",
  completeness: "Kelengkapan · 20%",
  communication: "Komunikasi · 15%",
  followUp: "Pertanyaan lanjutan · 10%",
};

function Ring({ value }: { value: number }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 120 120" className="size-36 -rotate-90" role="img" aria-label={`Skor ${value} dari 100`}>
      <circle cx="60" cy="60" r={r} fill="none" strokeWidth="9" className="stroke-soft" />
      <motion.circle
        cx="60"
        cy="60"
        r={r}
        fill="none"
        strokeWidth="9"
        strokeLinecap="round"
        className="stroke-brand"
        strokeDasharray={c}
        initial={{ strokeDashoffset: c }}
        animate={{ strokeDashoffset: c * (1 - value / 100) }}
        transition={{ duration: 1.1, ease: "easeOut" }}
      />
    </svg>
  );
}

const List = ({ title, items }: { title: string; items: string[] }) =>
  items.length > 0 && (
    <div>
      <h3 className="mb-1 text-sm font-semibold">{title}</h3>
      <ul className="list-disc space-y-0.5 pl-5 text-sm text-muted">
        {items.map((t, i) => (
          <li key={i}>{t}</li>
        ))}
      </ul>
    </div>
  );

export default function ResultsPage() {
  const session = useStored<Session>("komdef:last", "session");
  const [fresh, setFresh] = useState<Evaluation | null>(null);
  const [edits, setEdits] = useState<Record<number, string>>({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [unsaved, setUnsaved] = useState<Session | null>(null);
  const [saveError, setSaveError] = useState("");
  const evaluation = fresh ?? session?.evaluation ?? null;
  const messages = session?.messages.map((m, i) => ({ ...m, text: edits[i] ?? m.text })) ?? [];
  const answered = messages.some((m) => m.role === "student" && m.text.trim());

  const store = async (s: Session) => {
    try {
      const res = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: s.id, config: s.config, messages: s.messages, evaluation: s.evaluation }),
      });
      setUnsaved(res.ok ? null : s);
      setSaveError(res.ok ? "" : (await res.json()).error);
    } catch {
      setUnsaved(s);
      setSaveError("Gagal menghubungi server.");
    }
  };

  const evaluate = async () => {
    if (!session) return;
    const reviewed = messages.filter((m) => m.text.trim());
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config: session.config, messages: reviewed }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setFresh(data);
      const done = { ...session, messages: reviewed, evaluation: data };
      save("komdef:last", done, "session");
      await store(done);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Evaluasi gagal.");
    } finally {
      setLoading(false);
    }
  };

  if (!session) {
    return (
      <div className="card mx-auto max-w-md space-y-3 p-6 text-center">
        <p className="text-sm text-muted">Tidak ada hasil.</p>
        <Link href="/" className="btn btn-primary">Ke beranda</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Reveal>
        <p className="eyebrow">Hasil ujian</p>
        <h1 className="display mt-2 text-4xl">{session.config.topic}</h1>
      </Reveal>

      {loading && (
        <div className="card flex items-center gap-3 p-5 text-sm">
          <span className="size-4 animate-spin rounded-full border-2 border-brand border-t-transparent" />
          Menyusun evaluasi…
        </div>
      )}
      {error && (
        <p className="card flex items-center justify-between gap-3 bg-red-500/10 p-4 text-sm text-red-700 dark:text-red-300">
          {error}
          <button className="shrink-0 font-medium underline" onClick={evaluate}>Coba lagi</button>
        </p>
      )}
      {unsaved && (
        <p className="card flex items-center justify-between gap-3 bg-red-500/10 p-4 text-sm text-red-700 dark:text-red-300">
          Hasil belum tersimpan di riwayat: {saveError}
          <button className="shrink-0 font-medium underline" onClick={() => store(unsaved)}>Simpan ulang</button>
        </p>
      )}

      {!evaluation && !loading && (
        <Reveal>
          <div className="card space-y-4 p-6">
            <div>
              <h2 className="font-semibold">Periksa transkrip</h2>
              <p className="text-sm text-muted">Dikte suara bisa salah menangkap istilah medis. Koreksi jawaban Anda sebelum dievaluasi.</p>
            </div>
            <div className="space-y-3">
              {session.messages.map((m, i) =>
                m.role === "student" ? (
                  <label key={i} className="block space-y-1 text-sm">
                    <span className="font-medium text-brand">Jawaban Anda</span>
                    <textarea rows={2} maxLength={2000} className="input" value={edits[i] ?? m.text} onChange={(e) => setEdits((prev) => ({ ...prev, [i]: e.target.value }))} />
                  </label>
                ) : (
                  <p key={i} className="rounded-xl bg-soft px-4 py-2.5 text-sm text-muted">
                    <span className="font-medium text-ink">Penguji:</span> {m.text}
                  </p>
                ),
              )}
            </div>
            <button className="btn btn-primary" disabled={!answered} onClick={evaluate}>Evaluasi</button>
            {!answered && <p className="text-sm text-muted">Belum ada jawaban untuk dievaluasi.</p>}
          </div>
        </Reveal>
      )}

      {evaluation && (
        <>
          <Reveal>
            <div className="card grid items-center gap-6 p-6 sm:grid-cols-[auto_1fr]">
              <div className="relative mx-auto">
                <Ring value={evaluation.overall} />
                <span className="display absolute inset-0 grid place-items-center text-5xl text-brand">{evaluation.overall}</span>
              </div>
              <div className="space-y-3">
                <p className="text-xs text-muted">Estimasi AI, bukan nilai akademik resmi atau prediksi hasil ujian sebenarnya.</p>
                <dl className="space-y-2.5">
                  {(Object.keys(labels) as (keyof typeof labels)[]).map((k) => (
                    <div key={k}>
                      <dt className="flex justify-between text-sm">
                        <span>{labels[k]}</span>
                        <span className="tabular-nums">{evaluation.categories[k]}</span>
                      </dt>
                      <dd className="mt-1 h-1.5 overflow-hidden rounded-full bg-soft">
                        <motion.div className="h-full rounded-full bg-brand" initial={{ width: 0 }} animate={{ width: `${evaluation.categories[k]}%` }} transition={{ duration: 0.9, ease: "easeOut" }} />
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>
          </Reveal>

          <Reveal>
            <div className="card grid gap-5 p-6 sm:grid-cols-3">
              <List title="Kekuatan" items={evaluation.strengths} />
              <List title="Perlu ditingkatkan" items={evaluation.improvements} />
              <List title="Topik revisi" items={evaluation.revision} />
            </div>
          </Reveal>
          <Reveal>
            <p className="card bg-soft p-5 text-sm">
              <strong>Latihan berikutnya:</strong> {evaluation.nextStep}
            </p>
          </Reveal>

          <ul className="space-y-3">
            {evaluation.questions.map((q, i) => (
              <Reveal key={i}>
                <li className="card space-y-3 p-5">
                  <p className="font-medium"><span className="display mr-2 text-2xl text-brand/60">{i + 1}</span>{q.question}</p>
                  <p className="rounded-xl bg-soft px-4 py-2.5 text-sm text-muted"><span className="font-medium text-ink">Jawaban Anda:</span> {q.answer}</p>
                  <p className="text-sm">{q.feedback}</p>
                  <div className="grid gap-4 sm:grid-cols-3">
                    <List title="Konsep benar" items={q.correct} />
                    <List title="Konsep keliru" items={q.incorrect} />
                    <List title="Konsep terlewat" items={q.missing} />
                  </div>
                  <p className="text-sm"><strong>Jawaban yang lebih baik:</strong> <span className="text-muted">{q.improved}</span></p>
                  {q.references.length > 0 && <p className="text-xs text-muted">Sumber: {q.references.join("; ")}</p>}
                </li>
              </Reveal>
            ))}
          </ul>
          <div className="flex gap-2">
            <Link href="/cases" className="btn btn-primary">Ujian kasus lain</Link>
            <Link href="/progress" className="btn">Lihat kemajuan</Link>
          </div>
        </>
      )}
    </div>
  );
}
