import { useFrame } from "@react-three/fiber";
import { useEffect, useState } from "react";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { VRMLoaderPlugin, VRMUtils, type VRM } from "@pixiv/three-vrm";
import { MathUtils } from "three";
import { pose, type AvatarState } from "./pose";

type Props = { url: string; state: AvatarState; onFail(): void };

export default function Vrm({ url, state, onFail }: Props) {
  const [vrm, setVrm] = useState<VRM | null>(null);

  useEffect(() => {
    let alive = true;
    let loaded: VRM | null = null;
    const loader = new GLTFLoader();
    loader.register((parser) => new VRMLoaderPlugin(parser));
    loader.load(
      url,
      (gltf) => {
        const model = gltf.userData.vrm as VRM | undefined;
        if (!model) return onFail();
        VRMUtils.rotateVRM0(model);
        if (!alive) return VRMUtils.deepDispose(model.scene);
        loaded = model;
        setVrm(model);
      },
      undefined,
      () => alive && onFail(),
    );
    return () => {
      alive = false;
      if (loaded) VRMUtils.deepDispose(loaded.scene);
    };
  }, [url, onFail]);

  useFrame(({ clock }, dt) => {
    if (!vrm) return;
    const p = pose(state, clock.elapsedTime);
    const em = vrm.expressionManager;
    const set = (name: string, value: number) => em?.setValue(name, MathUtils.damp(em.getValue(name) ?? 0, value, 14, dt));
    set("blink", p.blink);
    set("happy", p.smile);
    set("sad", state === "ERROR" ? 0.4 : 0);

    const head = vrm.humanoid.getNormalizedBoneNode("head");
    if (head) {
      head.rotation.x = MathUtils.damp(head.rotation.x, p.nod, 6, dt);
      head.rotation.y = MathUtils.damp(head.rotation.y, p.yaw, 4, dt);
      head.rotation.z = MathUtils.damp(head.rotation.z, p.tilt, 4, dt);
    }
    const chest = vrm.humanoid.getNormalizedBoneNode("chest");
    if (chest) chest.rotation.x = p.breath * 0.01;
    vrm.update(dt);
  });

  return vrm ? <primitive object={vrm.scene} position={[0, -1.35, 0]} /> : null;
}
