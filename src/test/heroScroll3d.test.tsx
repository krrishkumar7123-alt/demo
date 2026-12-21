import { render, waitFor } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { Hero } from "@/components/genzone/Hero";
import {
  DEFAULT_HERO_SCROLL3D_CONFIG,
  Scroll3D,
  Scroll3DEmerge,
  mergeHeroScroll3DConfig,
} from "@/components/genzone/Scroll3D";
import {
  DEFAULT_SCENE1_CONFIG,
  detectInitialTier,
  stepDownTier,
} from "@/components/genzone/scene1/config";
import { dedupeMarqueeWords } from "@/components/genzone/scene1/wordTextures";

let mockSiteConfig: Record<string, unknown> = {
  "text.hero.line1": { text: "NOT ANOTHER" },
  "text.hero.line2": { text: "CLUB. THIS IS" },
  "text.hero.line3": { text: "GENZONE." },
};

vi.mock("@/lib/config-context", () => ({
  useSiteConfig: () => mockSiteConfig,
  useText: (id: string, defaultText: string) => {
    const entry = mockSiteConfig[`text.${id}`];
    if (entry && typeof entry === "object" && "text" in (entry as object)) {
      return String((entry as { text: string }).text) || defaultText;
    }
    return defaultText;
  },
}));

beforeAll(() => {
  if (typeof globalThis.IntersectionObserver === "undefined") {
    globalThis.IntersectionObserver = class IntersectionObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords(): IntersectionObserverEntry[] {
        return [];
      }
    } as unknown as typeof IntersectionObserver;
  }
  if (typeof window.matchMedia !== "function") {
    window.matchMedia = (query: string) =>
      ({
        matches: false,
        media: query,
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => false,
      }) as MediaQueryList;
  }
});

describe("Scene 1 Hero & Scroll3D Option A contract", () => {
  it("deduplicates marquee words while preserving order and falling back safely", () => {
    const raw = ["repeat", "CREATE", "Repeat", "  build ", "DESIGN", "code", "PERFORM", "BUILD"];
    expect(dedupeMarqueeWords(raw, DEFAULT_SCENE1_CONFIG.spiral.defaultWords)).toEqual([
      "REPEAT",
      "CREATE",
      "BUILD",
      "DESIGN",
      "CODE",
      "PERFORM",
    ]);
    expect(dedupeMarqueeWords(["", "  "], ["one", "two"])).toEqual(["ONE", "TWO"]);
  });

  it("defines Scene 1 tier budgets, timeline stops, and downgrade steps", () => {
    expect(DEFAULT_SCENE1_CONFIG.wrapperHeightVh.desktop).toBe(650);
    expect(DEFAULT_SCENE1_CONFIG.wrapperHeightVh.mobile).toBe(500);
    expect(DEFAULT_SCENE1_CONFIG.tiers.desktop.logoParticles).toBe(14000);
    expect(DEFAULT_SCENE1_CONFIG.tiers.tablet.logoParticles).toBe(8000);
    expect(DEFAULT_SCENE1_CONFIG.tiers.mobile.logoParticles).toBe(4000);
    expect(DEFAULT_SCENE1_CONFIG.timeline.revealStart).toBe(0.75);

    expect(detectInitialTier(1440, 8)).toBe("desktop");
    expect(detectInitialTier(820, 8)).toBe("tablet");
    expect(detectInitialTier(390, 8)).toBe("mobile");
    expect(detectInitialTier(1440, 2)).toBe("mobile");

    expect(stepDownTier("desktop")).toBe("tablet");
    expect(stepDownTier("tablet")).toBe("mobile");
    expect(stepDownTier("mobile")).toBe("fallback");
  });

  it("keeps Scroll3D wrapper length locked to Scene 1 runway even with legacy hero.scroll3d config", () => {
    const merged = mergeHeroScroll3DConfig({
      scrollLengthVh: 250,
      layers: { nextSection: { zStart: -800, zEnd: 0, scaleStart: 0.9, scaleEnd: 1, fadeStart: 0.5, fadeEnd: 0.9 } },
    });
    expect(merged.scrollLengthVh).toBe(DEFAULT_HERO_SCROLL3D_CONFIG.scrollLengthVh);
    expect(merged.scrollLengthVh).toBe(650);
    expect(merged.layers.nextSection.fadeStart).toBe(0.75);
    expect(merged.layers.nextSection.fadeEnd).toBe(1);
  });

  it("renders fallback circular logo, unbroken headline words, and G gesture zone when WebGL2 is unavailable", async () => {
    mockSiteConfig = {
      "text.hero.line1": { text: "NOT ANOTHER" },
      "text.hero.line2": { text: "CLUB. THIS IS" },
      "text.hero.line3": { text: "GENZONE." },
      site_identity: { logo_url: "https://example.com/logo.webp" },
    };

    const { container } = render(<Hero ready={true} />);

    await waitFor(() => {
      const root = container.querySelector('[data-scene1-root="true"]') as HTMLElement | null;
      expect(root?.getAttribute("data-scene1-fallback")).toBe("true");
      expect(root?.getAttribute("data-scene1-assembled")).toBe("true");
    });

    const h1 = container.querySelector("h1") as HTMLElement;
    expect(h1.style.overflowWrap).toBe("normal");
    expect(h1.style.wordBreak).toBe("keep-all");
    expect(h1.style.hyphens).toBe("none");
    expect(Array.from(h1.querySelectorAll("span.whitespace-nowrap")).map((s) => s.textContent)).toEqual([
      "NOT",
      "ANOTHER",
      "CLUB.",
      "THIS",
      "IS",
      "GENZONE.",
    ]);

    const img = container.querySelector('img[alt="GenZone logo"]');
    expect(img).toBeTruthy();
    const wrapper = img?.parentElement as HTMLElement;
    expect(wrapper.style.borderRadius).toBe("50%");
    expect(wrapper.style.overflow).toBe("hidden");

    expect(container.querySelector('[data-easter-egg-logo-zone="true"]')).toBeTruthy();
  });

  it("renders Scroll3DEmerge hand-off glow layer behind the next section without editing About", () => {
    const { container } = render(
      <Scroll3D ready={true}>
        <Hero ready={true} />
        <Scroll3DEmerge>
          <div data-testid="mock-about">About</div>
        </Scroll3DEmerge>
      </Scroll3D>,
    );
    expect(container.querySelector('[data-scroll3d-emerge="true"]')).toBeTruthy();
    expect(container.querySelector('[data-scene1-handoff-glow="true"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="mock-about"]')).toBeTruthy();
  });
});
