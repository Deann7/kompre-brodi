import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import { MathUtils, type Group, type Mesh } from "three";
import { EXAMINERS, type ExaminerId } from "@/lib/types";
import { pose, type AvatarState } from "./pose";

export default function Procedural({ id, state }: { id: ExaminerId; state: AvatarState }) {
  const { skin, hair, coat } = EXAMINERS[id];
  const body = useRef<Group>(null);
  const head = useRef<Group>(null);
  const eyes = useRef<Group>(null);
  const brows = useRef<Group>(null);
  const mouth = useRef<Mesh>(null);

  useFrame(({ clock }, dt) => {
    const p = pose(state, clock.elapsedTime);
    if (body.current) body.current.scale.y = 1 + p.breath * 0.012;
    if (head.current) {
      const h = head.current.rotation;
      h.x = MathUtils.damp(h.x, p.nod, 6, dt);
      h.y = MathUtils.damp(h.y, p.yaw, 4, dt);
      h.z = MathUtils.damp(h.z, p.tilt, 4, dt);
    }
    if (eyes.current) eyes.current.scale.y = p.blink ? 0.1 : 1;
    if (brows.current) brows.current.position.y = MathUtils.damp(brows.current.position.y, 0.16 + p.brow, 8, dt);
    if (mouth.current) {
      mouth.current.scale.y = MathUtils.damp(mouth.current.scale.y, 0.08 + p.smile * 0.1, 10, dt);
      mouth.current.scale.x = MathUtils.damp(mouth.current.scale.x, 1 + p.smile * 0.5, 10, dt);
    }
  });

  return (
    <group position={[0, -0.6, 0]}>
      <group ref={body}>
        <mesh position={[0, -0.2, 0]}>
          <capsuleGeometry args={[0.55, 0.9, 8, 24]} />
          <meshStandardMaterial color={coat} />
        </mesh>
        <mesh position={[0, 0.55, 0]}>
          <cylinderGeometry args={[0.14, 0.16, 0.25, 16]} />
          <meshStandardMaterial color={skin} />
        </mesh>
        <mesh position={[0, 0.2, 0.55]} rotation={[0, 0, Math.PI / 4]}>
          <boxGeometry args={[0.28, 0.28, 0.02]} />
          <meshStandardMaterial color="#267568" />
        </mesh>
      </group>
      <group ref={head} position={[0, 1.05, 0]}>
        <mesh>
          <sphereGeometry args={[0.45, 32, 32]} />
          <meshStandardMaterial color={skin} />
        </mesh>
        <mesh position={[0, 0.08, -0.06]} scale={[1.04, 1, 1.02]}>
          <sphereGeometry args={[0.46, 32, 32, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
          <meshStandardMaterial color={hair} />
        </mesh>
        {id === "amanda" && (
          <mesh position={[0, -0.2, -0.25]} scale={[1, 1.2, 0.6]}>
            <sphereGeometry args={[0.42, 24, 24]} />
            <meshStandardMaterial color={hair} />
          </mesh>
        )}
        <group ref={eyes} position={[0, 0.05, 0.4]}>
          {[-0.16, 0.16].map((x) => (
            <mesh key={x} position={[x, 0, 0]}>
              <sphereGeometry args={[0.045, 16, 16]} />
              <meshStandardMaterial color="#1b1b1b" />
            </mesh>
          ))}
        </group>
        <group ref={brows} position={[0, 0.16, 0.42]}>
          {[-0.16, 0.16].map((x) => (
            <mesh key={x} position={[x, 0, 0]}>
              <boxGeometry args={[0.13, 0.02, 0.02]} />
              <meshStandardMaterial color={hair} />
            </mesh>
          ))}
        </group>
        <mesh ref={mouth} position={[0, -0.18, 0.41]} scale={[1, 0.08, 1]}>
          <sphereGeometry args={[0.09, 16, 16]} />
          <meshStandardMaterial color="#7a2e2e" />
        </mesh>
      </group>
    </group>
  );
}
