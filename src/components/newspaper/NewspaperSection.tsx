import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { supabase } from "@/lib/supabase";
import { useSiteConfig } from "@/lib/config-context";
import { CurrentEventPage } from "./CurrentEventPage";
import { NewspaperMasthead } from "./NewspaperMasthead";
import { PastArchivePage } from "./PastArchivePage";
import { StoryArticleOverlay } from "./StoryArticleOverlay";
import {
  classifyEvents,
  normalizeEventRow,
  resolveNewspaperConfig,
  type NewspaperEvent,
} from "./types";
import "./newspaper.css";

export interface NewspaperSectionProps {
  initialEvents?: NewspaperEvent[];
}

export function NewspaperSection({ initialEvents }: NewspaperSectionProps) {
  const reduceMotion = Boolean(useReducedMotion());
  const siteConfig = useSiteConfig();
  const config = useMemo(() => resolveNewspaperConfig(siteConfig), [siteConfig]);

  const [realEvents, setRealEvents] = useState<NewspaperEvent[]>(initialEvents ?? []);
  const [devSamples, setDevSamples] = useState<NewspaperEvent[]>([]);
  const [sampleParamOn, setSampleParamOn] = useState(false);
  const [loaded, setLoaded] = useState(Boolean(initialEvents));
  const [activeStorySlug, setActiveStorySlug] = useState<string | null>(null);
  const openerRef = useRef<HTMLButtonElement | null>(null);

  // Sync ?story=<slug> and ?sample=1 from URL safely on client
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    setSampleParamOn(params.get("sample") === "1");
    const story = params.get("story");
    if (story) setActiveStorySlug(story);
  }, []);

  // Fetch published events using select('*') so older schemas without 08_event_fields.sql never 400
  useEffect(() => {
    let mounted = true;
    async function loadEvents() {
      try {
        const { data, error } = await supabase
          .from("events")
          .select("*")
          .eq("is_published", true)
          .order("created_at", { ascending: false });

        if (!mounted) return;
        if (!error && Array.isArray(data)) {
          setRealEvents(data.map((r) => normalizeEventRow(r as Record<string, unknown>)));
        }
      } finally {
        if (mounted) setLoaded(true);
      }
    }
    loadEvents();
    return () => {
      mounted = false;
    };
  }, []);

  // Dev-only dynamic import so sample data is 100% tree-shaken out of production builds
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    if (!loaded) return;
    if (!sampleParamOn && realEvents.length >= 4) {
      setDevSamples([]);
      return;
    }
    let active = true;
    import("./devSamples").then((mod) => {
      if (active) setDevSamples(mod.DEV_SAMPLE_EVENTS);
    });
    return () => {
      active = false;
    };
  }, [loaded, realEvents.length, sampleParamOn]);

  const combinedEvents = useMemo(() => {
    if (import.meta.env.DEV && devSamples.length > 0 && (sampleParamOn || realEvents.length < 4)) {
      return [...realEvents, ...devSamples];
    }
    return realEvents;
  }, [devSamples, realEvents, sampleParamOn]);

  const { current, past } = useMemo(
    () =>
      classifyEvents(combinedEvents, {
        autoArchive: config.autoArchive,
        graceDays: config.graceDays,
      }),
    [combinedEvents, config.autoArchive, config.graceDays],
  );

  const activeStoryIndex = useMemo(() => {
    if (!activeStorySlug) return -1;
    return past.findIndex((e) => e.slug === activeStorySlug);
  }, [activeStorySlug, past]);

  const updateStoryUrl = useCallback((slug: string | null) => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (slug) url.searchParams.set("story", slug);
    else url.searchParams.delete("story");
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  }, []);

  const handleOpenStory = useCallback(
    (ev: NewspaperEvent, opener: HTMLButtonElement | null) => {
      openerRef.current = opener;
      setActiveStorySlug(ev.slug);
      updateStoryUrl(ev.slug);
    },
    [updateStoryUrl],
  );

  const handleCloseStory = useCallback(() => {
    setActiveStorySlug(null);
    updateStoryUrl(null);
    requestAnimationFrame(() => {
      openerRef.current?.focus();
    });
  }, [updateStoryUrl]);

  const handleSelectStoryIndex = useCallback(
    (idx: number) => {
      const next = past[idx];
      if (!next) return;
      setActiveStorySlug(next.slug);
      updateStoryUrl(next.slug);
    },
    [past, updateStoryUrl],
  );

  const sheetVars = {
    "--gz-past-paper": config.pastPaperTint,
    "--gz-current-paper": config.currentPaperTint,
    "--gz-grain-opacity": String(config.grainOpacity),
    "--gz-fold-opacity": String(config.foldOpacity),
    "--gz-archive-contrast": String(config.archiveContrast),
    "--gz-archive-brightness": String(config.archiveBrightness),
  } as CSSProperties;

  return (
    <section
      id="events"
      aria-label="The GenZone Times — Events"
      data-newspaper-section="true"
      className="gz-news-section scroll-mt-14"
    >
      <div className="gz-news-sheet" style={sheetVars}>
        <div className="gz-news-creases" aria-hidden="true" />

        <div className="gz-news-inner">
          <NewspaperMasthead
            config={config}
            latestPastTitle={past[0]?.title ?? null}
            reduceMotion={reduceMotion}
          />

          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.08 }}
            transition={{ duration: 0.45, delay: reduceMotion ? 0 : 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="gz-news-spread"
          >
            {/* LEFT PAGE: Strictly B&W Past Events Archive (first on mobile) */}
            <PastArchivePage
              events={past}
              config={config}
              onSelectStory={handleOpenStory}
            />

            {/* Horizontal divider on mobile / vertical center gutter rule on desktop */}
            <div className="gz-news-h-divider" aria-hidden="true" />
            <div className="gz-news-gutter" aria-hidden="true" />

            {/* RIGHT PAGE: Full-colour Current Event (or Coming Soon notice) */}
            <CurrentEventPage event={current} config={config} />
          </motion.div>
        </div>
      </div>

      {/* Animated monochrome broadsheet article overlay (?story=<slug>) */}
      <AnimatePresence>
        {activeStoryIndex >= 0 && (
          <StoryArticleOverlay
            stories={past}
            activeIndex={activeStoryIndex}
            config={config}
            reduceMotion={reduceMotion}
            onSelectIndex={handleSelectStoryIndex}
            onClose={handleCloseStory}
          />
        )}
      </AnimatePresence>
    </section>
  );
}
