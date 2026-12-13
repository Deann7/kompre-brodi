"use client";

import { Canvas } from "@react-three/fiber";
import { useCallback, useEffect, useState } from "react";
import type { ExaminerId } from "@/lib/types";
import Procedural from "./avatar/Procedural";
import Vrm from "./avatar/Vrm";
import type { AvatarState } from "./avatar/pose";

export type { AvatarState };

type Props = { id: ExaminerId; state: AvatarState; lowPower: boolean };

export default function Avatar({ id, state, lowPower }: Props) {
  const url = `/avatars/${id}.vrm`;
  const [hasVrm, setHasVrm] = useState(false);
  const fail = useCallback(() => setHasVrm(false), []);

  useEffect(() => {
    let alive = true;
    fetch(url, { method: "HEAD" })
      .then((r) => alive && setHasVrm(r.ok && !(r.headers.get("content-type") ?? "").includes("html")))
      .catch(() => alive && setHasVrm(false));
    return () => {
      alive = false;
    };
  }, [url]);

  return (
    <Canvas camera={{ position: [0, 0.2, 4], fov: 35 }} dpr={lowPower ? 1 : [1, 2]}>
      <ambientLight intensity={1.1} />
      <directionalLight position={[2, 3, 4]} intensity={1.6} />
      {hasVrm ? <Vrm url={url} state={state} onFail={fail} /> : <Procedural id={id} state={state} />}
    </Canvas>
  );
}
