import { useScroll, useSpring, useTransform } from "motion/react";
import type { RefObject } from "react";
import { CAM_X_DESKTOP, CAM_Y_DESKTOP, KEYS, PITCH, TRAVEL, YAW, interpolateKeyframes } from "./timeline";

/**
 * Single smoothed scroll progress driving BOTH the WebGL tunnel camera
 * and the CSS-3D DOM world using identical cubic smoothstep easing & dolly position
 * so DOM graffiti stays locked to WebGL concrete walls with 0px float mid-scroll.
 */
export function useTunnelCamera(ref: RefObject<HTMLElement | null>, L: number) {
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start start", "end end"],
  });

  const p = useSpring(scrollYProgress, {
    stiffness: 120,
    damping: 30,
    mass: 0.4,
    restDelta: 0.0001,
  });

  const travel = useTransform(p, (latest) => interpolateKeyframes(latest, KEYS, TRAVEL) * L);
  const yaw = useTransform(p, (latest) => interpolateKeyframes(latest, KEYS, YAW));
  const pitch = useTransform(p, (latest) => interpolateKeyframes(latest, KEYS, PITCH));
  const camX = useTransform(p, (latest) => interpolateKeyframes(latest, KEYS, CAM_X_DESKTOP));
  const camY = useTransform(p, (latest) => interpolateKeyframes(latest, KEYS, CAM_Y_DESKTOP));

  return { rawProgress: scrollYProgress, p, travel, yaw, pitch, camX, camY };
}
