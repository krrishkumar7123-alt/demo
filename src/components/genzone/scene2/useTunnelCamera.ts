import { useScroll, useSpring, useTransform } from "motion/react";
import type { RefObject } from "react";
import { KEYS, PITCH, TRAVEL, YAW, interpolateKeyframes } from "./timeline";

/**
 * Single smoothed scroll progress driving BOTH the WebGL tunnel camera
 * and the CSS-3D DOM world using the EXACT SAME cubic smoothstep easing
 * so DOM niches & graffiti stay locked to WebGL bricks with 0px float mid-scroll.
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

  return { rawProgress: scrollYProgress, p, travel, yaw, pitch };
}
