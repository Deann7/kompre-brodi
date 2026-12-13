import type { Evaluation, Stage } from "./schemas";

export type Chunk = { id: string; doc: string; page: number; text: string };

export type Doc = { id: string; name: string; pages: number; review: number };

export type CaseItem = {
  id: string;
  number: number;
  title: string;
  category: string;
  surgical: boolean;
  auto: boolean;
  pageStart: number;
  pageEnd: number;
  documentId: string;
  doc: string;
};

export type Personality = "friendly" | "standard" | "strict";
export type Difficulty = "beginner" | "intermediate" | "advanced";
export type ExaminerId = "amanda" | "adrian";

export type ExamConfig = {
  topic: string;
  source: string;
  caseId?: string;
  examiner: ExaminerId;
  personality: Personality;
  difficulty: Difficulty;
  questions: number;
  minutes: number;
};

export const DEFAULT_CONFIG: ExamConfig = {
  topic: "",
  source: "all",
  examiner: "amanda",
  personality: "standard",
  difficulty: "intermediate",
  questions: 5,
  minutes: 10,
};

export type Msg = { role: "examiner" | "student"; text: string; stage?: Stage };

export const STAGE_LABEL: Record<Stage, string> = {
  pemicu: "Pemicu",
  kegawatan: "Penilaian awal",
  anamnesis: "Anamnesis",
  pemeriksaan_fisik: "Pemeriksaan fisik",
  penunjang: "Penunjang",
  diagnosis: "Diagnosis",
  tatalaksana: "Tatalaksana",
  edukasi: "Edukasi",
  selesai: "Selesai",
};

export type Session = { id: string; date: string; config: ExamConfig; messages: Msg[]; evaluation?: Evaluation };

export const EXAMINERS: Record<ExaminerId, { name: string; role: string }> = {
  amanda: { name: "Dr. Amanda", role: "Pembimbing ramah dan suportif" },
  adrian: { name: "Dr. Adrian", role: "Penguji tegas dan kritis" },
};
