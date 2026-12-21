import { Link } from "@tanstack/react-router";
import { motion, type MotionStyle } from "motion/react";
import { ChevronLeft, ChevronRight, ExternalLink, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  fontFamilyFor,
  formatShortDate,
  splitStoryParagraphs,
  type NewspaperConfig,
  type NewspaperEvent,
  type StoryGalleryItem,
} from "./types";

export interface StoryArticleOverlayProps {
  stories: readonly NewspaperEvent[];
  activeIndex: number;
  config: NewspaperConfig;
  reduceMotion: boolean;
  onSelectIndex: (index: number) => void;
  onClose: () => void;
}

export function StoryArticleOverlay({
  stories,
  activeIndex,
  config,
  reduceMotion,
  onSelectIndex,
  onClose,
}: StoryArticleOverlayProps) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const [lightboxPhoto, setLightboxPhoto] = useState<StoryGalleryItem | null>(null);

  const story = stories[activeIndex];
  const total = stories.length;

  // Lock page scroll while article modal is open
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  // Auto-focus Close button when opened / switched
  useEffect(() => {
    setLightboxPhoto(null);
    closeBtnRef.current?.focus();
  }, [activeIndex]);

  // Keyboard navigation + focus trap
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        if (lightboxPhoto) {
          setLightboxPhoto(null);
        } else {
          onClose();
        }
        return;
      }
      if (lightboxPhoto) return;
      if (e.key === "ArrowLeft" && total > 1) {
        e.preventDefault();
        onSelectIndex((activeIndex - 1 + total) % total);
        return;
      }
      if (e.key === "ArrowRight" && total > 1) {
        e.preventDefault();
        onSelectIndex((activeIndex + 1) % total);
        return;
      }
      if (e.key === "Tab" && sheetRef.current) {
        const focusables = Array.from(
          sheetRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
          ),
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (!first || !last) return;
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeIndex, lightboxPhoto, onClose, onSelectIndex, total]);

  if (!story) return null;

  const paragraphs = splitStoryParagraphs(
    story.story || story.full_description || story.deck || story.description,
  );
  const dateLabel = formatShortDate(story.event_date);
  const gallery: StoryGalleryItem[] = Array.isArray(story.story_gallery)
    ? story.story_gallery.filter((g) => g && typeof g.url === "string" && g.url.trim())
    : [];

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={story.headline || story.title}
      data-newspaper-overlay="true"
      initial={reduceMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={reduceMotion ? { opacity: 0 } : { opacity: 0 }}
      transition={{ duration: reduceMotion ? 0.12 : 0.22 }}
      className="gz-news-article-overlay fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-6"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <motion.div
        ref={sheetRef}
        initial={reduceMotion ? false : { opacity: 0, scale: 0.92, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 12 }}
        transition={{ duration: reduceMotion ? 0.12 : 0.28, ease: [0.22, 1, 0.36, 1] }}
        className="gz-news-article-sheet relative flex max-h-[90dvh] w-full max-w-4xl flex-col overflow-hidden"
        style={
          {
            fontFamily: fontFamilyFor(config.bodyFont),
            "--gz-archive-contrast": String(config.archiveContrast),
            "--gz-archive-brightness": String(config.archiveBrightness),
          } as MotionStyle
        }
      >
        {/* Top bar */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b-2 border-[#111111] bg-[#141414] px-4 py-2.5 text-[#f0f0f0]">
          <div className="flex min-w-0 items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.14em]">
            <span>{config.pastPageLabel}</span>
            <span aria-hidden="true">·</span>
            <span>
              {activeIndex + 1} / {total}
            </span>
            {import.meta.env.DEV && story.__isDevSample && <span className="gz-news-test-badge-bw">[TEST]</span>}
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close article"
            className="inline-flex h-8 w-8 items-center justify-center border border-[#d6d6d6] text-[#f0f0f0] transition-colors hover:bg-[#f0f0f0] hover:text-[#111111]"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable broadsheet article */}
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-8 sm:py-6">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-[#181818] pb-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-[#2e2e2e]">
            <span>{story.byline || story.kicker || story.category || "ARCHIVE DISPATCH"}</span>
            <span>
              {[story.dateline || story.venue, dateLabel].filter(Boolean).join(" · ")}
            </span>
          </div>

          <h2
            className="text-[clamp(1.8rem,4.2vw,3.1rem)] font-bold uppercase leading-[1.03] tracking-tight text-[#111111]"
            style={{ fontFamily: fontFamilyFor(config.headlineFont) }}
          >
            {story.headline || story.title}
          </h2>

          {story.deck && (
            <p className="mt-2.5 border-b border-[#3a3a3a]/40 pb-3 text-base italic text-[#262626]">
              {story.deck}
            </p>
          )}

          {story.image_url && (
            <figure className="my-4 border-[1.5px] border-[#141414] bg-[#dcdcd8] p-1.5">
              <img
                src={story.image_url}
                alt={story.title}
                width={1000}
                height={560}
                style={{ objectPosition: story.cover_focal_point || "50% 50%" }}
                className="gz-news-mono-img max-h-[380px] w-full object-cover"
              />
            </figure>
          )}

          {story.pull_quote && (
            <blockquote className="my-4 border-y-2 border-[#141414] py-3 text-center text-lg font-bold italic text-[#141414]">
              &ldquo;{story.pull_quote}&rdquo;
            </blockquote>
          )}

          <div className="gz-news-article-body mt-4 space-y-3">
            {paragraphs.length > 0 ? (
              paragraphs.map((p, i) => (
                <p key={i} className={i === 0 ? "gz-news-dropcap" : ""}>
                  {p}
                </p>
              ))
            ) : (
              <p>Archived edition record for {story.title}.</p>
            )}
          </div>

          {/* Photo gallery (monochrome thumbnails + click to open lightbox) */}
          {gallery.length > 0 && (
            <div className="mt-6 border-t-2 border-[#161616] pt-4">
              <p className="mb-2.5 font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#222222]">
                Archive Photographs
              </p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {gallery.map((g, i) => (
                  <button
                    key={`${g.url}-${i}`}
                    type="button"
                    onClick={() => setLightboxPhoto(g)}
                    className="group border border-[#242424] bg-[#dfdfdc] p-1 text-left"
                  >
                    <div className="aspect-[4/3] overflow-hidden bg-[#1a1a1a]">
                      <img
                        src={g.url}
                        alt={g.alt || g.caption || `${story.title} photo ${i + 1}`}
                        loading="lazy"
                        width={320}
                        height={240}
                        className="gz-news-mono-img h-full w-full object-cover group-hover:scale-105"
                      />
                    </div>
                    {g.caption && (
                      <p className="mt-1 line-clamp-2 font-mono text-[10px] text-[#2b2b2b]">
                        {g.caption}
                      </p>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer nav bar: Prev / Full page / Next */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t-2 border-[#111111] bg-[#dfdfdc] px-4 py-2.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={total <= 1}
              onClick={() => onSelectIndex((activeIndex - 1 + total) % total)}
              className="inline-flex items-center gap-1 border border-[#141414] bg-[#f2f2ef] px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#111111] hover:bg-[#141414] hover:text-[#f2f2ef] disabled:opacity-40"
            >
              <ChevronLeft size={14} aria-hidden="true" /> Prev
            </button>
            <button
              type="button"
              disabled={total <= 1}
              onClick={() => onSelectIndex((activeIndex + 1) % total)}
              className="inline-flex items-center gap-1 border border-[#141414] bg-[#f2f2ef] px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#111111] hover:bg-[#141414] hover:text-[#f2f2ef] disabled:opacity-40"
            >
              Next <ChevronRight size={14} aria-hidden="true" />
            </button>
          </div>

          {!story.__isDevSample && (
            <Link
              to="/events/$slug"
              params={{ slug: story.slug }}
              onClick={onClose}
              className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#111111] underline underline-offset-2 hover:opacity-70"
            >
              Open archive page <ExternalLink size={12} aria-hidden="true" />
            </Link>
          )}
        </div>
      </motion.div>

      {/* Monochrome photo lightbox */}
      {lightboxPhoto && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/92 p-4"
          onClick={() => setLightboxPhoto(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxPhoto(null)}
            aria-label="Close photo"
            className="absolute right-4 top-4 border border-white/60 p-2 text-white hover:bg-white hover:text-black"
          >
            <X size={18} />
          </button>
          <figure className="max-h-[88dvh] max-w-4xl" onClick={(e) => e.stopPropagation()}>
            <img
              src={lightboxPhoto.url}
              alt={lightboxPhoto.alt || lightboxPhoto.caption || story.title}
              className="gz-news-mono-img max-h-[80dvh] w-auto border border-[#444] object-contain"
            />
            {lightboxPhoto.caption && (
              <figcaption className="mt-2 text-center font-mono text-xs text-[#dfdfdf]">
                {lightboxPhoto.caption}
              </figcaption>
            )}
          </figure>
        </div>
      )}
    </motion.div>
  );
}
