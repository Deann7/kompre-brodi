import { ThinkingLevel } from "@google/genai";
import { z } from "zod";
import { ApiError, throttle, toResponse } from "@/lib/api";
import { generate, maxTokens, turnModel } from "@/lib/gemini";
import { casePrompt, examPrompt, MAX_CASE_TURNS } from "@/lib/prompts";
import { caseFile, formatSources, search } from "@/lib/retrieval";
import { caseTurnSchema, configSchema, messagesSchema, STAGES, type Stage } from "@/lib/schemas";
import type { ExamConfig, Msg } from "@/lib/types";

const body = z.object({ config: configSchema, messages: messagesSchema });

const toContents = (messages: Msg[]) =>
  messages.length
    ? messages.map((m) => ({ role: m.role === "examiner" ? "model" : "user", parts: [{ text: m.text }] }))
    : [{ role: "user", parts: [{ text: "Mulai ujian." }] }];

function nextStage(current: Stage, proposed: Stage, wrapUp: boolean): Stage {
  if (wrapUp) return "selesai";
  const from = STAGES.indexOf(current);
  return STAGES[Math.min(Math.max(STAGES.indexOf(proposed), from), from + 1)];
}

async function caseTurn(config: ExamConfig & { caseId: string }, messages: Msg[]) {
  const file = await caseFile(config.caseId);
  const current = messages.findLast((m) => m.role === "examiner")?.stage ?? "pemicu";
  const wrapUp = messages.filter((m) => m.role === "student").length >= MAX_CASE_TURNS;

  const res = await generate(
    {
      contents: toContents(messages),
      config: {
        systemInstruction: casePrompt(config, file, current, wrapUp),
        responseMimeType: "application/json",
        responseJsonSchema: z.toJSONSchema(caseTurnSchema),
        maxOutputTokens: 4096,
        temperature: 0.3,
        thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
      },
    },
    turnModel(),
  );

  const parsed = caseTurnSchema.safeParse(JSON.parse(res.text ?? "{}"));
  if (!parsed.success) throw new ApiError(502, "Format balasan penguji tidak valid. Coba lagi.");
  const stage = nextStage(current, parsed.data.stage, wrapUp);
  return { text: parsed.data.reply.trim(), stage, done: stage === "selesai" };
}

async function topicTurn(config: ExamConfig, messages: Msg[]) {
  const asked = messages.filter((m) => m.role === "examiner").length;
  const closing = asked >= config.questions && messages.at(-1)?.role === "student";
  const lastAnswer = messages.findLast((m) => m.role === "student")?.text ?? "";
  const sources = formatSources(await search(`${config.topic} ${lastAnswer}`, config.source));

  const res = await generate(
    {
      contents: toContents(messages),
      config: {
        systemInstruction: examPrompt(config, asked, closing, sources),
        maxOutputTokens: maxTokens(),
        temperature: 0.6,
      },
    },
    turnModel(),
  );
  const text = res.text?.trim();
  if (!text) throw new ApiError(502, "Respons kosong dari Gemini.");
  return { text, done: closing };
}

export async function POST(req: Request) {
  try {
    throttle(req);
    const parsed = body.safeParse(await req.json());
    if (!parsed.success) throw new ApiError(400, "Permintaan tidak valid.");
    const { config, messages } = parsed.data;

    const turn = config.caseId ? await caseTurn({ ...config, caseId: config.caseId }, messages) : await topicTurn(config, messages);
    return Response.json(turn);
  } catch (e) {
    return toResponse(e);
  }
}
