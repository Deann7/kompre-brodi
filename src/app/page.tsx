"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Capabilities from "@/components/Capabilities";
import ExamFields, { field, label } from "@/components/ExamFields";
import { save } from "@/hooks/useStorage";
import { DEFAULT_CONFIG, type ExamConfig } from "@/lib/types";

type Item = { id: string; topic: string; overall: number | null; created_at: string };

export default function Home() {
  const router = useRouter();
  const [history, setHistory] = useState<Item[]>([]);
  const [historyError, setHistoryError] = useState("");
  const [docs, setDocs] = useState<{ id: string; name: string }[]>([]);
  const [config, setConfig] = useState<ExamConfig>(DEFAULT_CONFIG);

  useEffect(() => {
    fetch("/api/materials")
      .then((r) => r.json())
      .then((d) => setDocs(d.documents ?? []));
    fetch("/api/sessions")
      .then((r) => r.json())
      .then((d) => (d.error ? setHistoryError(d.error) : setHistory(d.sessions)));
  }, []);

  const set = <K extends keyof ExamConfig>(k: K, v: ExamConfig[K]) => setConfig((c) => ({ ...c, [k]: v }));

  const start = (e: React.FormEvent) => {
    e.preventDefault();
    save("komdef:config", config, "session");
    router.push("/exam");
  };

  const open = async (id: string) => {
    const res = await fetch(`/api/sessions?id=${id}`);
    const data = await res.json();
    if (!res.ok) return setHistoryError(data.error);
    save("komdef:last", { id: data.id, date: data.created_at, config: data.config, messages: data.messages, evaluation: data.evaluation }, "session");
    router.push("/results");
  };

  const remove = async (id: string) => {
    if (!confirm("Hapus sesi ini dari riwayat?")) return;
    const res = await fetch(`/api/sessions?id=${id}`, { method: "DELETE" });
    if (res.ok) setHistory((h) => h.filter((s) => s.id !== id));
  };

  return (
    <div className="grid gap-8 md:grid-cols-[1.2fr_1fr]">
      <form onSubmit={start} className="space-y-4 rounded-lg border border-sage bg-white p-5 shadow-sm">
        <h1 className="text-xl font-semibold">Mulai ujian lisan</h1>

        <label className={label}>
          Topik
          <input required minLength={2} maxLength={200} className={field} value={config.topic}
            onChange={(e) => set("topic", e.target.value)} placeholder="mis. Pendekatan pasien sesak napas" />
        </label>

        <label className={label}>
          Sumber materi
          <select className={field} value={config.source} onChange={(e) => set("source", e.target.value)}>
            <option value="all">Semua dokumen</option>
            {docs.map((d) => (
              <option key={d.id} value={d.name}>{d.name}</option>
            ))}
          </select>
        </label>

        <ExamFields config={config} set={set} />

        {!docs.length && (
          <p className="rounded-md bg-sage p-3 text-sm">
            Belum ada materi. Taruh PDF di <code>materials/original</code> lalu jalankan <code>npm run ingest</code>.
            Tanpa materi, penguji memakai pengetahuan umum.
          </p>
        )}

        <div className="rounded-md bg-sage/50 p-3">
          <Capabilities />
        </div>
        <p className="text-xs text-forest/70">Jangan menyebut data pasien yang dapat diidentifikasi.</p>

        <button className="w-full rounded-md bg-teal px-4 py-2.5 font-medium text-white hover:bg-forest">
          Mulai ujian
        </button>
      </form>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Riwayat</h2>
        {historyError ? (
          <p className="rounded-md bg-red-50 p-3 text-sm text-red-800">{historyError}</p>
        ) : history.length === 0 ? (
          <p className="text-sm text-forest/70">Belum ada ujian yang selesai.</p>
        ) : (
          <ul className="space-y-2">
            {history.map((s) => (
              <li key={s.id} className="flex items-stretch gap-1">
                <button onClick={() => open(s.id)}
                  className="flex flex-1 items-center justify-between rounded-md border border-sage bg-white p-3 text-left text-sm hover:border-teal">
                  <span>
                    <span className="block font-medium">{s.topic}</span>
                    <span className="text-forest/60">{new Date(s.created_at).toLocaleString("id-ID")}</span>
                  </span>
                  <span className="text-lg font-semibold text-teal">{s.overall ?? "–"}</span>
                </button>
                <button onClick={() => remove(s.id)} aria-label="Hapus sesi"
                  className="rounded-md border border-sage bg-white px-2 text-sm text-forest/60 hover:border-red-300 hover:text-red-700">
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
