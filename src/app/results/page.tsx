"use client";

import Link from "next/link";
import { useState } from "react";
import { save, useStored } from "@/hooks/useStorage";
import type { Evaluation } from "@/lib/schemas";
import type { Session } from "@/lib/types";

const labels: Record<keyof Evaluation["categories"], string> = {
  knowledge: "Akurasi pengetahuan (30%)",
  reasoning: "Penalaran klinis (25%)",
  completeness: "Kelengkapan (20%)",
  communication: "Komunikasi (15%)",
  followUp: "Pertanyaan lanjutan (10%)",
};

const List = ({ title, items }: { title: string; items: string[] }) =>
  items.length > 0 && (
    <div>
      <h3 className="text-sm font-semibold">{title}</h3>
      <ul className="list-disc pl-5 text-sm">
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
      <p className="text-sm">
        Tidak ada hasil.{" "}
        <Link href="/" className="text-teal underline">
          Kembali ke beranda
        </Link>
      </p>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Hasil: {session.config.topic}</h1>
        <Link href="/" className="text-sm text-teal underline">
          Beranda
        </Link>
      </div>

      {loading && <p className="text-sm">Menyusun evaluasi…</p>}
      {unsaved && (
        <p className="rounded-md bg-red-50 p-3 text-sm text-red-800">
          Hasil belum tersimpan di riwayat: {saveError}{" "}
          <button className="underline" onClick={() => store(unsaved)}>
            Simpan ulang
          </button>
        </p>
      )}
      {error && (
        <p className="text-sm text-red-800">
          {error}{" "}
          <button className="underline" onClick={evaluate}>
            Coba lagi
          </button>
        </p>
      )}

      {!evaluation && !loading && (
        <div className="space-y-3 rounded-lg border border-sage bg-white p-5">
          <h2 className="font-semibold">Periksa transkrip</h2>
          <p className="text-sm text-forest/70">
            Pengenalan suara bisa salah menangkap istilah medis. Koreksi jawaban Anda sebelum dievaluasi.
          </p>
          {session.messages.map((m, i) =>
            m.role === "student" ? (
              <label key={i} className="block space-y-1 text-sm">
                <span className="font-medium text-teal">Jawaban Anda</span>
                <textarea
                  rows={3}
                  maxLength={2000}
                  className="w-full rounded-md border border-mint px-3 py-2"
                  value={edits[i] ?? m.text}
                  onChange={(e) => setEdits((prev) => ({ ...prev, [i]: e.target.value }))}
                />
              </label>
            ) : (
              <p key={i} className="text-sm text-forest/80">
                <span className="font-medium">Penguji:</span> {m.text}
              </p>
            ),
          )}
          <button
            className="rounded-md bg-teal px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            disabled={!answered}
            onClick={evaluate}
          >
            Evaluasi
          </button>
          {!answered && <p className="text-sm">Belum ada jawaban untuk dievaluasi.</p>}
        </div>
      )}

      {evaluation && (
        <>
          <div className="rounded-lg border border-sage bg-white p-5">
            <p className="text-4xl font-semibold text-teal">{evaluation.overall}</p>
            <p className="text-xs text-forest/70">Estimasi AI, bukan nilai akademik resmi atau prediksi hasil ujian sebenarnya.</p>
            <dl className="mt-4 grid gap-2 sm:grid-cols-2">
              {(Object.keys(labels) as (keyof typeof labels)[]).map((k) => (
                <div key={k}>
                  <dt className="flex justify-between text-sm">
                    <span>{labels[k]}</span>
                    <span>{evaluation.categories[k]}</span>
                  </dt>
                  <dd className="h-2 rounded bg-sage">
                    <div className="h-2 rounded bg-teal" style={{ width: `${evaluation.categories[k]}%` }} />
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="grid gap-4 rounded-lg border border-sage bg-white p-5 sm:grid-cols-3">
            <List title="Kekuatan" items={evaluation.strengths} />
            <List title="Perlu ditingkatkan" items={evaluation.improvements} />
            <List title="Topik revisi" items={evaluation.revision} />
          </div>
          <p className="text-sm">
            <strong>Latihan berikutnya:</strong> {evaluation.nextStep}
          </p>

          <ul className="space-y-3">
            {evaluation.questions.map((q, i) => (
              <li key={i} className="space-y-2 rounded-lg border border-sage bg-white p-4">
                <p className="font-medium">
                  {i + 1}. {q.question}
                </p>
                <p className="text-sm text-forest/80">Jawaban Anda: {q.answer}</p>
                <p className="text-sm">{q.feedback}</p>
                <List title="Konsep benar" items={q.correct} />
                <List title="Konsep keliru" items={q.incorrect} />
                <List title="Konsep terlewat" items={q.missing} />
                <p className="text-sm">
                  <strong>Jawaban yang lebih baik:</strong> {q.improved}
                </p>
                {q.references.length > 0 && <p className="text-xs text-forest/70">Sumber: {q.references.join("; ")}</p>}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
