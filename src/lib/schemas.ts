import { z } from "zod";

export const configSchema = z.object({
  topic: z.string().trim().min(2).max(200),
  source: z.string().max(200),
  caseId: z.uuid().optional(),
  examiner: z.enum(["amanda", "adrian"]),
  personality: z.enum(["friendly", "standard", "strict"]),
  difficulty: z.enum(["beginner", "intermediate", "advanced"]),
  questions: z.number().int().min(1).max(15),
  minutes: z.number().int().min(1).max(60),
});

export const STAGES = [
  "pemicu",
  "kegawatan",
  "anamnesis",
  "pemeriksaan_fisik",
  "penunjang",
  "diagnosis",
  "tatalaksana",
  "edukasi",
  "selesai",
] as const;

export type Stage = (typeof STAGES)[number];

const stageSchema = z.enum(STAGES);

export const messagesSchema = z
  .array(z.object({ role: z.enum(["examiner", "student"]), text: z.string().max(4000), stage: stageSchema.optional() }))
  .max(120);

export const caseTurnSchema = z.object({ reply: z.string().min(1), stage: stageSchema });

const score = z.number().min(0).max(100);

export const evaluationSchema = z.object({
  categories: z.object({
    knowledge: score,
    reasoning: score,
    completeness: score,
    communication: score,
    followUp: score,
  }),
  questions: z.array(
    z.object({
      question: z.string(),
      answer: z.string(),
      feedback: z.string(),
      correct: z.array(z.string()),
      incorrect: z.array(z.string()),
      missing: z.array(z.string()),
      improved: z.string(),
      references: z.array(z.string()),
    }),
  ),
  strengths: z.array(z.string()),
  improvements: z.array(z.string()),
  revision: z.array(z.string()),
  nextStep: z.string(),
});

export type Evaluation = z.infer<typeof evaluationSchema> & { overall: number };

export const sessionSchema = z.object({
  id: z.uuid(),
  config: configSchema,
  messages: messagesSchema,
  evaluation: evaluationSchema.extend({ overall: score }),
});

export const markSchema = z.object({
  document: z.uuid(),
  page: z.number().int().min(1).max(100_000),
  bookmarked: z.boolean(),
  note: z.string().max(5000),
});

export const WEIGHTS = { knowledge: 0.3, reasoning: 0.25, completeness: 0.2, communication: 0.15, followUp: 0.1 };
