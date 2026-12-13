"use client";

import { ArrowRight, BarChart3, BookOpen, CalendarClock, Mic, Stethoscope } from "lucide-react";
import { motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Reveal from "@/components/Reveal";
import { save } from "@/hooks/useStorage";
import { STAGES } from "@/lib/schemas";
import { STAGE_LABEL, type CaseItem, type Doc } from "@/lib/types";

type Item = { id: string; topic: string; overall: number | null; created_at: string };

const STEP_NOTES = [
  "Mengenali kegawatan dan menstabilkan pasien.",
  "Anda bertanya, penguji menjawab dengan data dari PDF.",
  "Minta pemeriksaan; temuan diberikan sesuai materi.",
  "Laboratorium dan pencitraan sesuai permintaan Anda.",
  "Diagnosis kerja, banding, dan dasar penalaran.",
  "Obat, dosis, pemantauan, dan rujukan.",
  "Edukasi, pencegahan, komunikasi, dan EBM.",
];

const STEPS = STAGES.filter((s) => s !== "pemicu" && s !== "selesai");

export default function Home() {
  const router = useRouter();
  const [docs, setDocs] = useState<Doc[] | null>(null);
  const [cases, setCases] = useState<CaseItem[] | null>(null);
  const [history, setHistory] = useState<Item[]>([]);

  useEffect(() => {
    fetch("/api/materials").then((r) => r.json()).then((d) => setDocs(d.documents ?? []));
    fetch("/api/cases").then((r) => r.json()).then((d) => setCases(d.cases ?? []));
    fetch("/api/sessions").then((r) => r.json()).then((d) => setHistory(d.sessions ?? []));
  }, []);

  const categories = new Map<string, number>();
  for (const c of cases ?? []) categories.set(c.category, (categories.get(c.category) ?? 0) + 1);
  const stats = [
    [cases?.length, "kasus"],
    [categories.size || undefined, "kategori"],
    [docs?.reduce((n, d) => n + d.pages, 0), "halaman materi"],
    [history.length, "sesi ujian"],
  ] as const;

  const open = async (id: string) => {
    const res = await fetch(`/api/sessions?id=${id}`);
    if (!res.ok) return;
    const d = await res.json();
    save("komdef:last", { id: d.id, date: d.created_at, config: d.config, messages: d.messages, evaluation: d.evaluation }, "session");
    router.push("/results");
  };

  return (
    <div className="space-y-24">
      <section className="grid items-center gap-12 pt-4 lg:grid-cols-[1.05fr_1fr] lg:pt-10">
        <div>
          <Reveal><p className="eyebrow">Simulasi ujian lisan kedokteran</p></Reveal>
          <Reveal delay={0.08}>
            <h1 className="display mt-4 text-5xl leading-[1.04] sm:text-6xl lg:text-7xl">
              Latihan ujian lisan <span className="text-brand">seperti di depan penguji sungguhan.</span>
            </h1>
          </Reveal>
          <Reveal delay={0.16}>
            <p className="mt-6 max-w-xl text-lg text-muted">
              Penguji AI membawakan kasus dari materi Anda: memberi data pasien saat Anda minta, menguji penalaran langkah demi langkah, lalu menilai hasilnya.
            </p>
          </Reveal>
          <Reveal delay={0.24} className="mt-8 flex flex-wrap gap-3">
            <Link href="/cases" className="btn btn-primary px-6 py-3">
              Mulai ujian kasus <ArrowRight size={16} />
            </Link>
            <Link href="/setup" className="btn px-6 py-3">Ujian topik bebas</Link>
          </Reveal>
        </div>

        <Reveal delay={0.12} className="relative">
          <div className="card relative aspect-[3/2] overflow-hidden">
            <Image src="/hero.png" alt="Ilustrasi meja belajar kedokteran" fill priority sizes="(min-width: 1024px) 560px, 100vw" className="object-cover" />
          </div>
          <motion.div
            animate={{ y: [0, -8, 0] }}
            transition={{ repeat: Infinity, duration: 6, ease: "easeInOut" }}
            className="card absolute -bottom-6 -left-2 flex max-w-[19rem] items-start gap-3 p-3 sm:-left-8"
          >
            <span className="relative size-11 shrink-0 overflow-hidden rounded-full bg-soft">
              <Image src="/avatars/amanda.png" alt="" fill sizes="44px" className="object-cover object-top" />
            </span>
            <span className="text-sm">
              <span className="block text-xs font-medium text-brand">Dr. Amanda</span>
              An. A, 1 tahun, dibawa ke IGD dengan sesak sejak 1 hari. Apa yang Anda lakukan pertama kali?
            </span>
          </motion.div>
          <motion.div
            animate={{ y: [0, 8, 0] }}
            transition={{ repeat: Infinity, duration: 7, ease: "easeInOut" }}
            className="card absolute -right-2 -top-5 flex items-center gap-2 px-3 py-2 text-sm sm:-right-5"
          >
            <Stethoscope size={16} className="text-brand" /> Data pasien dari PDF Anda
          </motion.div>
        </Reveal>
      </section>

      <Reveal>
        <dl className="card grid grid-cols-2 divide-line sm:grid-cols-4 sm:divide-x">
          {stats.map(([value, label]) => (
            <div key={label} className="p-6 text-center">
              <dt className="order-2 text-sm text-muted">{label}</dt>
              <dd className="display text-4xl text-brand tabular-nums">{value ?? "–"}</dd>
            </div>
          ))}
        </dl>
      </Reveal>

      <section className="space-y-8">
        <Reveal className="max-w-2xl">
          <p className="eyebrow">Alur ujian</p>
          <h2 className="display mt-3 text-4xl sm:text-5xl">Berurutan, seperti di ruang ujian.</h2>
          <p className="mt-3 text-muted">Penguji mengunci urutan tahap, jadi Anda berlatih runtutan klinis yang benar, dari pemicu hingga edukasi.</p>
        </Reveal>
        <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <Reveal key={s} delay={(i % 4) * 0.06}>
              <li className="card h-full space-y-2 p-5">
                <span className="display text-3xl text-brand/60">{String(i + 1).padStart(2, "0")}</span>
                <p className="font-medium">{STAGE_LABEL[s]}</p>
                <p className="text-sm text-muted">{STEP_NOTES[i]}</p>
              </li>
            </Reveal>
          ))}
        </ol>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        <Reveal className="md:col-span-2">
          <div className="card h-full space-y-4 p-6">
            <p className="eyebrow">Data pasien nyata</p>
            <h3 className="display text-3xl">Penguji menjawab dari materi, bukan mengarang.</h3>
            <div className="space-y-2 text-sm">
              <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-brand px-4 py-2.5 text-on-brand">Berapa tanda vital dan berat badannya?</p>
              <p className="w-fit max-w-[90%] rounded-2xl rounded-bl-md bg-soft px-4 py-2.5">
                Frekuensi napas 70 kali per menit, nadi 160, suhu 38 derajat. Berat badan 6,8 kg, panjang badan 69 cm.
              </p>
            </div>
            <p className="text-sm text-muted">Data hanya dibuka saat diminta. Kunci diagnosis dan tatalaksana dirahasiakan sampai evaluasi.</p>
          </div>
        </Reveal>
        {[
          [Mic, "Dikte suara", "Tekan mikrofon untuk mendikte jawaban, lalu koreksi istilah medis sebelum dikirim."],
          [BarChart3, "Evaluasi terstruktur", "Skor per kategori, konsep yang terlewat, dan sitasi halaman materi."],
          [BookOpen, "Pembaca materi", "Cari, bookmark, dan catat langsung di PDF Anda."],
        ].map(([Icon, title, text], i) => {
          const I = Icon as typeof Mic;
          return (
            <Reveal key={title as string} delay={0.06 * (i + 1)}>
              <div className="card h-full space-y-3 p-6">
                <span className="grid size-10 place-items-center rounded-xl bg-soft text-brand"><I size={20} /></span>
                <h3 className="font-semibold">{title as string}</h3>
                <p className="text-sm text-muted">{text as string}</p>
              </div>
            </Reveal>
          );
        })}
        <Reveal className="md:col-span-3">
          <div className="card flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center">
            <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-soft text-brand"><CalendarClock size={22} /></span>
            <div className="flex-1">
              <h3 className="font-semibold">Kemajuan dan jadwal ulang</h3>
              <p className="text-sm text-muted">Topik dengan skor rendah muncul lebih cepat untuk diulang, lengkap dengan topik revisi yang paling sering muncul.</p>
            </div>
            <Link href="/progress" className="btn">Lihat kemajuan <ArrowRight size={15} /></Link>
          </div>
        </Reveal>
      </section>

      {categories.size > 0 && (
        <section className="space-y-6">
          <Reveal className="max-w-2xl">
            <p className="eyebrow">Katalog kasus</p>
            <h2 className="display mt-3 text-4xl sm:text-5xl">Pilih berdasarkan bagian.</h2>
          </Reveal>
          <Reveal className="flex flex-wrap gap-2">
            {[...categories].sort((a, b) => b[1] - a[1]).map(([name, n]) => (
              <Link key={name} href="/cases" className="chip px-4 py-2">
                {name} <span className="text-muted">{n}</span>
              </Link>
            ))}
          </Reveal>
        </section>
      )}

      {history.length > 0 && (
        <section className="space-y-5">
          <Reveal><h2 className="display text-3xl">Riwayat terakhir</h2></Reveal>
          <ul className="grid gap-3 sm:grid-cols-2">
            {history.slice(0, 6).map((s, i) => (
              <Reveal key={s.id} delay={(i % 2) * 0.05}>
                <li>
                  <button onClick={() => open(s.id)} className="card flex w-full items-center justify-between gap-4 p-4 text-left transition-colors hover:border-brand">
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{s.topic}</span>
                      <span className="text-sm text-muted">{new Date(s.created_at).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })}</span>
                    </span>
                    <span className="display text-3xl text-brand">{s.overall ?? "–"}</span>
                  </button>
                </li>
              </Reveal>
            ))}
          </ul>
        </section>
      )}

      <Reveal>
        <section className="card overflow-hidden bg-brand p-10 text-center text-on-brand">
          <h2 className="display text-4xl sm:text-5xl">Siap berlatih?</h2>
          <p className="mx-auto mt-3 max-w-lg opacity-90">Pilih satu kasus dan mulai dari pemicu. Penguji sudah menunggu.</p>
          <Link href="/cases" className="btn mt-6 border-transparent bg-canvas px-6 py-3 text-ink hover:border-transparent hover:opacity-90">
            Pilih kasus <ArrowRight size={16} />
          </Link>
        </section>
      </Reveal>
    </div>
  );
}
