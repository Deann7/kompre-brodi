"use client";

import { Mic, MicOff } from "lucide-react";
import { useSpeechSupport } from "@/hooks/useDictation";

export default function Capabilities() {
  const supported = useSpeechSupport();

  return (
    <p className="flex items-start gap-2 text-sm text-muted">
      {supported ? <Mic size={16} className="mt-0.5 shrink-0 text-brand" /> : <MicOff size={16} className="mt-0.5 shrink-0 text-amber-600" />}
      {supported
        ? "Dikte suara didukung: tekan tombol mikrofon di kolom jawaban."
        : "Browser ini tidak mendukung dikte suara. Ketik jawaban Anda (Chrome atau Edge disarankan)."}
    </p>
  );
}
