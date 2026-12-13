import Image from "next/image";
import { EXAMINERS, type ExamConfig, type ExaminerId } from "@/lib/types";

export type SetField = <K extends keyof ExamConfig>(key: K, value: ExamConfig[K]) => void;

type Props = { config: ExamConfig; set: SetField; caseMode?: boolean };

const label = "block space-y-1.5 text-sm font-medium";

export default function ExamFields({ config, set, caseMode }: Props) {
  return (
    <div className="space-y-4">
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">Penguji</legend>
        <div className="grid grid-cols-2 gap-3">
          {(Object.keys(EXAMINERS) as ExaminerId[]).map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={config.examiner === id}
              onClick={() => set("examiner", id)}
              className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-2.5 text-left transition-colors hover:border-brand aria-pressed:border-brand aria-pressed:bg-soft"
            >
              <span className="relative size-12 shrink-0 overflow-hidden rounded-full bg-soft">
                <Image src={`/avatars/${id}.png`} alt="" fill sizes="48px" className="object-cover object-top" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-medium">{EXAMINERS[id].name}</span>
                <span className="block truncate text-xs text-muted">{EXAMINERS[id].role}</span>
              </span>
            </button>
          ))}
        </div>
      </fieldset>

      <div className="grid grid-cols-2 gap-3">
        <label className={label}>
          Gaya
          <select className="input" value={config.personality} onChange={(e) => set("personality", e.target.value as ExamConfig["personality"])}>
            <option value="friendly">Ramah</option>
            <option value="standard">Standar</option>
            <option value="strict">Tegas</option>
          </select>
        </label>
        <label className={label}>
          Tingkat
          <select className="input" value={config.difficulty} onChange={(e) => set("difficulty", e.target.value as ExamConfig["difficulty"])}>
            <option value="beginner">Dasar</option>
            <option value="intermediate">Menengah</option>
            <option value="advanced">Lanjut</option>
          </select>
        </label>
        {!caseMode && (
          <label className={label}>
            Jumlah pertanyaan
            <input type="number" min={1} max={15} className="input" value={config.questions} onChange={(e) => set("questions", Number(e.target.value))} />
          </label>
        )}
        <label className={label}>
          Durasi
          <select className="input" value={config.minutes} onChange={(e) => set("minutes", Number(e.target.value))}>
            {[5, 10, 15, 20, 30, 45].map((m) => (
              <option key={m} value={m}>{m} menit</option>
            ))}
          </select>
        </label>
      </div>
    </div>
  );
}
