import type { MotionValue } from "motion/react";
import { PhoneChatStage } from "./PhoneChatStage";
import { RetroTVStage } from "./RetroTVStage";

export interface Scene2SectionProps {
  /** Optional hero scroll progress hook (already handed off cleanly when mounted inside <Scroll3DEmerge>). */
  heroProgress?: MotionValue<number>;
}

/**
 * Scene 2 container anchored at `#about` so Nav.tsx scroll-spy highlights About cleanly
 * across both Part A (pinned DM phone chat + 4 info cards) and Part B (neon retro TV carousel).
 */
export function Scene2Section(_props: Scene2SectionProps) {
  return (
    <section
      id="about"
      aria-label="About GenZone"
      data-scene2-section="true"
      className="relative w-full scroll-mt-0 bg-[#050508]"
    >
      <PhoneChatStage />
      <RetroTVStage />
    </section>
  );
}
