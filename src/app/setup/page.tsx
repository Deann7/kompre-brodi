"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Capabilities from "@/components/Capabilities";
import ExamFields from "@/components/ExamFields";
import Reveal from "@/components/Reveal";
import { save } from "@/hooks/useStorage";
import { DEFAULT_CONFIG, type Doc, type ExamConfig } from "@/lib/types";

export default function SetupPage() {
  const router = useRouter();
  const [docs, setDocs] = useState<Doc[]>([]);
  const [config, setConfig] = useState<ExamConfig>(DEFAULT_CONFIG);

  useEffect(() => {
    fetch("/api/materials")
      .then((r) => r.json())
      .then((d) => setDocs(d.documents ?? []));
  }, []);

  const set = <K extends keyof ExamConfig>(k: K, v: ExamConfig[K]) => setConfig((c) => ({ ...c, [k]: v }));

  const start = (e: React.FormEvent) => {
    e.preventDefault();
    save("komdef:config", config, "session");
    router.push("/exam");
  };

  return (
    <div className="mx-auto grid max-w-4xl gap-6 lg:grid-cols-[1.4fr_1fr]">
      <Reveal>
        <form onSubmit={start} className="card space-y-5 p-6">
          <div>
            <p className="eyebrow">Ujian topik</p>
            <h1 className="display mt-2 text-4xl">Mulai ujian topik bebas</h1>
            <p className="mt-2 text-sm text-muted">Penguji mengajukan pertanyaan seputar topik, dengan kutipan dari materi Anda.</p>
          </div>

          <label className="block space-y-1.5 text-sm font-medium">
            Topik
            <input required minLength={2} maxLength={200} className="input" value={config.topic} onChange={(e) => set("topic", e.target.value)} placeholder="mis. Pendekatan pasien sesak napas" />
          </label>

          <label className="block space-y-1.5 text-sm font-medium">
            Sumber materi
            <select className="input" value={config.source} onChange={(e) => set("source", e.target.value)}>
              <option value="all">Semua dokumen</option>
              {docs.map((d) => (
                <option key={d.id} value={d.name}>{d.name}</option>
              ))}
            </select>
          </label>

          <ExamFields config={config} set={set} />
          <Capabilities />
          <p className="text-xs text-muted">Jangan menyebut data pasien yang dapat diidentifikasi.</p>

          <button className="btn btn-primary w-full py-3">
            Mulai ujian <ArrowRight size={16} />
          </button>
        </form>
      </Reveal>

      <Reveal delay={0.1}>
        <aside className="card space-y-3 bg-soft p-6">
          <p className="eyebrow">Lebih realistis</p>
          <h2 className="display text-2xl">Coba ujian kasus berpasien</h2>
          <p className="text-sm text-muted">
            Penguji membawakan satu kasus dari materi: Anda menggali anamnesis, meminta pemeriksaan, dan penguji menjawab dengan data pasien dari PDF.
          </p>
          <Link href="/cases" className="btn btn-primary">
            Pilih kasus <ArrowRight size={16} />
          </Link>
        </aside>
      </Reveal>
    </div>
  );
}
