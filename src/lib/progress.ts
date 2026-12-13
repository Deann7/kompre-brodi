import type { Evaluation } from "./schemas";

export type Row = { topic: string; overall: number | null; created_at: string; evaluation: Evaluation | null };

export type TopicStat = { topic: string; attempts: number; average: number; latest: number; last: string; due: string; overdue: boolean };

export type Progress = {
  sessions: number;
  average: number;
  categories: Record<keyof Evaluation["categories"], number>;
  topics: TopicStat[];
  revision: { text: string; count: number }[];
};

const DAY = 86_400_000;
const interval = (score: number) => (score < 60 ? 1 : score < 75 ? 3 : score < 90 ? 7 : 14);
const mean = (n: number[]) => (n.length ? Math.round(n.reduce((a, b) => a + b, 0) / n.length) : 0);

export function summarize(rows: Row[]): Progress {
  const scored = rows.filter((r): r is Row & { overall: number } => r.overall !== null);
  const groups = new Map<string, typeof scored>();
  for (const r of scored) {
    const key = r.topic.trim().toLowerCase();
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }

  const topics = [...groups.values()]
    .map((g) => {
      const [latest] = g;
      const due = new Date(latest.created_at).getTime() + interval(latest.overall) * DAY;
      return {
        topic: latest.topic,
        attempts: g.length,
        average: mean(g.map((r) => r.overall)),
        latest: latest.overall,
        last: latest.created_at,
        due: new Date(due).toISOString(),
        overdue: due <= Date.now(),
      };
    })
    .sort((a, b) => a.due.localeCompare(b.due));

  const keys = ["knowledge", "reasoning", "completeness", "communication", "followUp"] as const;
  const evals = rows.flatMap((r) => (r.evaluation ? [r.evaluation] : []));
  const categories = Object.fromEntries(keys.map((k) => [k, mean(evals.map((e) => e.categories[k]))])) as Progress["categories"];

  const counts = new Map<string, { text: string; count: number }>();
  for (const e of evals)
    for (const text of e.revision) {
      const key = text.trim().toLowerCase();
      counts.set(key, { text: text.trim(), count: (counts.get(key)?.count ?? 0) + 1 });
    }

  return {
    sessions: scored.length,
    average: mean(scored.map((r) => r.overall)),
    categories,
    topics,
    revision: [...counts.values()].sort((a, b) => b.count - a.count).slice(0, 8),
  };
}
