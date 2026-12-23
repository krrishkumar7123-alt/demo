import { useScroll, useSpring, useTransform } from "motion/react";
import type { RefObject } from "react";
import { KEYS, PITCH, TRAVEL, YAW } from "./timeline";

/**
 * Single smoothed scroll progress driving BOTH the WebGL tunnel camera
 * and the CSS-3D DOM world (no second spring, no per-frame React state).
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

  const travel = useTransform(p, [...KEYS], TRAVEL.map((t) => t * L));
  const yaw = useTransform(p, [...KEYS], [...YAW]);
  const pitch = useTransform(p, [...KEYS], [...PITCH]);

  return { rawProgress: scrollYProgress, p, travel, yaw, pitch };
}
