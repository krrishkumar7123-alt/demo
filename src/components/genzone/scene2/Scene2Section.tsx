import type { MotionValue } from "motion/react";
import { TunnelStage } from "./TunnelStage";

export interface Scene2SectionProps {
  /** Optional hero scroll progress hook (already synced through shared WebGL context & scroll overlap). */
  heroProgress?: MotionValue<number>;
}

/**
 * Scene 2 container anchored at `#about`: replaces the phone DM chat with a single
 * continuous scroll-driven 3D WebGL + CSS-3D tunnel landing inside the real Retro TV.
 */
export function Scene2Section(_props: Scene2SectionProps) {
  return <TunnelStage />;
}
