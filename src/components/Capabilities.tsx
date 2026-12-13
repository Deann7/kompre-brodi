"use client";

import { useSpeechSupport } from "@/hooks/useDictation";

export default function Capabilities() {
  const supported = useSpeechSupport();

  return (
    <p className="flex gap-2 text-sm">
      <span className={supported ? "text-teal" : "text-amber-700"} aria-hidden>
        {supported ? "✓" : "!"}
      </span>
      <span>
        <strong>Dikte suara:</strong>{" "}
        {supported
          ? "Didukung. Tekan tombol mikrofon di kolom jawaban."
          : "Tidak didukung browser ini. Ketik jawaban Anda (Chrome atau Edge disarankan)."}
      </span>
    </p>
  );
}
