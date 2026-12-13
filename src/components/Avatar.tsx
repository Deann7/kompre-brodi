import Image from "next/image";
import { EXAMINERS, type ExaminerId } from "@/lib/types";

export type AvatarState = "idle" | "listening" | "thinking" | "paused" | "error";

type Props = { id: ExaminerId; state: AvatarState; className?: string; priority?: boolean };

export default function Avatar({ id, state, className = "", priority }: Props) {
  const src = `/avatars/${id}`;
  return (
    <div className={`avatar relative overflow-hidden bg-soft ${className}`} data-state={state}>
      <div className="avatar-body absolute inset-0">
        <Image src={`${src}.png`} alt={EXAMINERS[id].name} fill sizes="(min-width: 1024px) 360px, 100vw" priority={priority} className="object-cover object-top" />
        <Image src={`${src}-blink.png`} alt="" fill sizes="(min-width: 1024px) 360px, 100vw" aria-hidden className="avatar-blink object-cover object-top" />
      </div>
    </div>
  );
}
