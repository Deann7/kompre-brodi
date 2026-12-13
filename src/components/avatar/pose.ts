export type AvatarState = "IDLE" | "LISTENING" | "THINKING" | "PAUSED" | "ERROR";

export function pose(state: AvatarState, t: number) {
  const calm = state === "PAUSED";
  return {
    breath: calm ? 0 : Math.sin(t * 1.6),
    nod: state === "LISTENING" ? Math.sin(t * 2.2) * 0.05 : state === "THINKING" ? -0.08 : state === "ERROR" ? 0.12 : 0,
    tilt: state === "THINKING" ? 0.12 : state === "ERROR" ? -0.08 : 0,
    yaw: calm ? 0 : Math.sin(t * 0.5) * 0.08,
    blink: t % 4 > 3.85 ? 1 : 0,
    smile: state === "LISTENING" ? 0.3 : state === "IDLE" ? 0.15 : 0,
    brow: state === "LISTENING" ? 0.04 : state === "ERROR" ? -0.02 : 0,
  };
}
