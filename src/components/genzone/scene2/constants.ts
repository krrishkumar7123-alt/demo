import { DEFAULT_ABOUT_VOICES, type AboutVoiceMessage } from "@/content/aboutVoices";

/**
 * Single source of truth for the smartphone bezel & inner screen geometry (% of phone outer box).
 * When a transparent-screen frame image is supplied later, update only this object.
 */
export const PHONE_SCREEN_RECT = {
  insetTopPct: 1.9,
  insetRightPct: 3.1,
  insetBottomPct: 1.9,
  insetLeftPct: 3.1,
  outerRadiusPct: 13.2,
  screenRadiusPct: 10.6,
  aspectRatio: "9 / 19.5",
} as const;

/**
 * Calibration quad (% of TV container) reserved for Phase 2 photo-based fallback if ever needed.
 */
export const SCREEN_QUAD = {
  topLeft: [8, 12] as [number, number],
  topRight: [74, 12] as [number, number],
  bottomRight: [74, 88] as [number, number],
  bottomLeft: [8, 88] as [number, number],
} as const;

export type ChatTurnKind = "out" | "in" | "separator" | "cards";

export interface Scene2ChatTurn {
  id: string;
  step: number;
  threshold: number;
  kind: ChatTurnKind;
  text?: string;
  seenLabel?: boolean;
  preDelayMs?: number;
  typingMs?: number;
}

export interface Scene2InfoCard {
  id: string;
  number: string;
  title: string;
  teaser: string;
  /** Draft copy using strictly facts already present on the site (no invented stats/dates). */
  body: string;
  draft: true;
}

export const DEFAULT_SCENE2_PROFILE = {
  name: "GenZone",
  status: "Active now",
  timestampLabel: "TODAY",
  inputPlaceholder: "Message…",
} as const;

export const DEFAULT_SCENE2_SEPARATOR = "THE TEA IS SERVED ☕";

export const DEFAULT_SCENE2_TURNS: readonly Scene2ChatTurn[] = [
  {
    id: "turn-1",
    step: 1,
    threshold: 0.1,
    kind: "out",
    text: "Have you heard about GenZone?",
    seenLabel: true,
    preDelayMs: 550,
  },
  {
    id: "turn-2",
    step: 2,
    threshold: 0.19,
    kind: "in",
    text: "Nooo, what is it?",
    typingMs: 950,
  },
  {
    id: "turn-3",
    step: 3,
    threshold: 0.28,
    kind: "out",
    text: "Let me give you the tea on GenZone\u00A0☕",
    preDelayMs: 650,
  },
  {
    id: "turn-4",
    step: 4,
    threshold: 0.37,
    kind: "in",
    text: "☕ Okayyy, spill it!",
    typingMs: 1050,
  },
  {
    id: "turn-sep",
    step: 5,
    threshold: 0.46,
    kind: "separator",
    text: DEFAULT_SCENE2_SEPARATOR,
    preDelayMs: 320,
  },
  {
    id: "turn-cards",
    step: 6,
    threshold: 0.54,
    kind: "cards",
    preDelayMs: 300,
  },
  {
    id: "turn-6",
    step: 7,
    threshold: 0.65,
    kind: "in",
    text: "Okayyy, but who's actually behind all this? 👀",
    typingMs: 1200,
  },
  {
    id: "turn-7",
    step: 8,
    threshold: 0.73,
    kind: "out",
    text: "Meet the people making GenZone happen.",
    preDelayMs: 650,
  },
];

// Draft descriptions grounded strictly in existing site copy (aboutCube.ts, aboutVoices.ts, Hero/index.tsx).
export const DEFAULT_SCENE2_CARDS: readonly Scene2InfoCard[] = [
  {
    id: "card-01",
    number: "01",
    title: "About GenZone",
    teaser: "Get to know the people and the vibe.",
    body: "GenZone is the college's creative and technical club — a crew of designers, coders, filmmakers, artists and curious minds who'd rather build than sit still.",
    draft: true,
  },
  {
    id: "card-02",
    number: "02",
    title: "Our Mission",
    teaser: "What we're here to do.",
    body: "Build things worth showing up for. We give students a space where bold experiments, hands-on projects, and creative teamwork turn ideas into real experiences beyond the classroom.",
    draft: true,
  },
  {
    id: "card-03",
    number: "03",
    title: "Our Vision",
    teaser: "Where we're headed.",
    body: "Where creativity gets louder, ideas get bolder, and possibilities have no limits — a campus stage where every maker can code, design, film, or organize together.",
    draft: true,
  },
  {
    id: "card-04",
    number: "04",
    title: "The GenZone Experience",
    teaser: "What makes us different.",
    body: "Not another club. Hands-on workshops, hackathons, showcases and campus experiences built because students step up with wild ideas and back each other to ship them.",
    draft: true,
  },
];

export const DEFAULT_SCENE2_TESTIMONIALS: readonly AboutVoiceMessage[] = DEFAULT_ABOUT_VOICES;
