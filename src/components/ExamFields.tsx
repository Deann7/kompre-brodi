import { EXAMINERS, type ExamConfig } from "@/lib/types";

export const field = "w-full rounded-md border border-mint bg-white px-3 py-2 text-sm focus:outline-teal";
export const label = "block space-y-1 text-sm font-medium";

type Props = { config: ExamConfig; set: <K extends keyof ExamConfig>(key: K, value: ExamConfig[K]) => void };

export default function ExamFields({ config, set }: Props) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <label className={label}>
        Penguji
        <select className={field} value={config.examiner}
          onChange={(e) => set("examiner", e.target.value as ExamConfig["examiner"])}>
          {Object.entries(EXAMINERS).map(([id, e]) => (
            <option key={id} value={id}>{e.name}</option>
          ))}
        </select>
      </label>
      <label className={label}>
        Gaya
        <select className={field} value={config.personality}
          onChange={(e) => set("personality", e.target.value as ExamConfig["personality"])}>
          <option value="friendly">Ramah</option>
          <option value="standard">Standar</option>
          <option value="strict">Tegas</option>
        </select>
      </label>
      <label className={label}>
        Tingkat
        <select className={field} value={config.difficulty}
          onChange={(e) => set("difficulty", e.target.value as ExamConfig["difficulty"])}>
          <option value="beginner">Dasar</option>
          <option value="intermediate">Menengah</option>
          <option value="advanced">Lanjut</option>
        </select>
      </label>
      <label className={label}>
        Jumlah pertanyaan
        <input type="number" min={1} max={15} className={field} value={config.questions}
          onChange={(e) => set("questions", Number(e.target.value))} />
      </label>
      <label className={label}>
        Durasi (menit)
        <select className={field} value={config.minutes} onChange={(e) => set("minutes", Number(e.target.value))}>
          {[5, 10, 15, 20, 30].map((m) => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>
      </label>
    </div>
  );
}
