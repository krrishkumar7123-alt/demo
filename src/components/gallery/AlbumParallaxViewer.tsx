// Adapted from 3D Parallax Unfurling Gallery by @piyushxdev
// Source: https://21st.dev/@piyushxdev/components/3d-parallax-unfurling-gallery

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "motion/react";
import { ChevronLeft, ChevronRight, ImageOff, X } from "lucide-react";
import type { GalleryAlbum, GalleryPhoto } from "./GalleryShowcase";

export interface AlbumParallaxViewerProps {
  album: GalleryAlbum;
  photos: GalleryPhoto[];
  initialIndex?: number;
  originRect: DOMRect | null;
  onClose: () => void;
}

interface ColumnSlot {
  photo: GalleryPhoto;
  realIndex: number;
  isDuplicate: boolean;
}

function sanitizeImageUrl(url?: string | null): string {
  if (!url) return "";
  const trimmed = url.trim();
  if (trimmed.startsWith("https://") || trimmed.startsWith("/")) {
    return trimmed;
  }
  return "";
}

function isRectVisible(rect: DOMRect | null): rect is DOMRect {
  if (!rect || rect.width <= 0 || rect.height <= 0) return false;
  if (typeof window === "undefined") return false;
  return (
    rect.bottom > 0 &&
    rect.top < window.innerHeight &&
    rect.right > 0 &&
    rect.left < window.innerWidth
  );
}

interface WallImageCardProps {
  slot: ColumnSlot;
  isMobile: boolean;
  onOpenPhoto: (realIndex: number) => void;
}

const WallImageCard = React.memo(function WallImageCard({
  slot,
  isMobile,
  onOpenPhoto,
}: WallImageCardProps) {
  const safeSrc = sanitizeImageUrl(slot.photo.src);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(!safeSrc);
  const pointerDownPos = useRef<{ x: number; y: number } | null>(null);

  const handlePointerDown = (e: React.PointerEvent) => {
    pointerDownPos.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    const start = pointerDownPos.current;
    pointerDownPos.current = null;
    if (!start) return;
    const dist = Math.hypot(e.clientX - start.x, e.clientY - start.y);
    if (dist <= 8) {
      onOpenPhoto(slot.realIndex);
    }
  };

  return (
    <div
      role={slot.isDuplicate ? undefined : "button"}
      tabIndex={slot.isDuplicate ? -1 : 0}
      aria-hidden={slot.isDuplicate ? true : undefined}
      aria-label={
        slot.isDuplicate
          ? undefined
          : `View ${slot.photo.title || slot.photo.alt || `photo ${slot.realIndex + 1}`}`
      }
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => {
        pointerDownPos.current = null;
      }}
      onKeyDown={(e) => {
        if (!slot.isDuplicate && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          onOpenPhoto(slot.realIndex);
        }
      }}
      className="group relative h-[180px] sm:h-[280px] md:h-[380px] w-full flex-shrink-0 cursor-pointer overflow-hidden rounded-sm border border-white/10 bg-[#111] transition-transform duration-300 hover:scale-[1.02] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan"
    >
      {!loaded && !failed && (
        <div
          className={`absolute inset-0 bg-gradient-to-br from-white/5 via-white/10 to-white/5 ${
            isMobile ? "" : "animate-pulse"
          }`}
          aria-hidden="true"
        />
      )}

      {failed ? (
        <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[#141418] px-3 text-center text-white/45">
          <ImageOff size={22} aria-hidden="true" />
          <span className="font-mono text-[10px] uppercase tracking-widest">
            Image unavailable
          </span>
        </div>
      ) : (
        <img
          src={safeSrc}
          alt={slot.isDuplicate ? "" : slot.photo.alt || slot.photo.title || "Gallery photo"}
          loading="lazy"
          decoding="async"
          draggable={false}
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={`h-full w-full object-cover transition-opacity duration-300 ${
            loaded ? "opacity-85 group-hover:opacity-100" : "opacity-0"
          }`}
        />
      )}
    </div>
  );
});

export default function AlbumParallaxViewer({
  album,
  photos,
  initialIndex = 0,
  originRect,
  onClose,
}: AlbumParallaxViewerProps) {
  const reduceMotion = Boolean(useReducedMotion());
  const scrollWrapperRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const isClosingRef = useRef(false);

  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth < 768 : false,
  );
  const [phase, setPhase] = useState<"entering" | "open" | "closing">("entering");
  const [coverVisible, setCoverVisible] = useState(() => Boolean(sanitizeImageUrl(album.coverImage)));
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [slideIndex, setSlideIndex] = useState(() =>
    photos.length > 0 ? Math.min(Math.max(0, initialIndex), photos.length - 1) : 0,
  );
  const [lightboxFailed, setLightboxFailed] = useState(false);

  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const viewerPushedHistoryRef = useRef(false);
  const lightboxPushedHistoryRef = useRef(false);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener("resize", onResize, { passive: true });
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // Lock page scroll with scrollbar compensation & pause background loops
  useEffect(() => {
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const savedScrollY = window.scrollY;
    const html = document.documentElement;
    const body = document.body;
    const scrollbarWidth = Math.max(0, window.innerWidth - html.clientWidth);

    const prevHtmlOverflow = html.style.overflow;
    const prevBodyOverflow = body.style.overflow;
    const prevBodyPaddingRight = body.style.paddingRight;

    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    if (scrollbarWidth > 0) {
      body.style.paddingRight = `${scrollbarWidth}px`;
    }

    window.dispatchEvent(new CustomEvent("genzone:gallery-modal", { detail: { open: true } }));

    const rafId = requestAnimationFrame(() => {
      setPhase("open");
      closeBtnRef.current?.focus({ preventScroll: true });
    });

    const coverTimer = window.setTimeout(() => {
      setCoverVisible(false);
    }, reduceMotion ? 60 : 380);

    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(coverTimer);
      html.style.overflow = prevHtmlOverflow;
      body.style.overflow = prevBodyOverflow;
      body.style.paddingRight = prevBodyPaddingRight;
      if (window.scrollY !== savedScrollY) {
        window.scrollTo(0, savedScrollY);
      }
      window.dispatchEvent(new CustomEvent("genzone:gallery-modal", { detail: { open: false } }));
      previousFocusRef.current?.focus?.({ preventScroll: true });
    };
  }, [reduceMotion]);

  const finishClose = useCallback(() => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;
    setPhase("closing");

    if (viewerPushedHistoryRef.current && window.history.state?.genzoneGalleryViewer) {
      viewerPushedHistoryRef.current = false;
      window.history.back();
    }

    const delay = reduceMotion ? 120 : 280;
    window.setTimeout(() => {
      onClose();
    }, delay);
  }, [onClose, reduceMotion]);

  const openLightbox = useCallback((index: number) => {
    if (photos.length === 0) return;
    const clamped = Math.min(Math.max(0, index), photos.length - 1);
    setLightboxFailed(false);
    setLightboxIndex(clamped);
    if (!lightboxPushedHistoryRef.current) {
      window.history.pushState({ ...window.history.state, genzoneGalleryLightbox: true }, "");
      lightboxPushedHistoryRef.current = true;
    }
  }, [photos.length]);

  const closeLightbox = useCallback(() => {
    setLightboxIndex(null);
    if (lightboxPushedHistoryRef.current && window.history.state?.genzoneGalleryLightbox) {
      lightboxPushedHistoryRef.current = false;
      window.history.back();
    }
  }, []);

  // Push history state for viewer + listen to popstate (Back button)
  useEffect(() => {
    if (!viewerPushedHistoryRef.current) {
      window.history.pushState({ ...window.history.state, genzoneGalleryViewer: true }, "");
      viewerPushedHistoryRef.current = true;
    }

    const onPopState = () => {
      if (lightboxPushedHistoryRef.current) {
        lightboxPushedHistoryRef.current = false;
        setLightboxIndex(null);
        return;
      }
      if (viewerPushedHistoryRef.current) {
        viewerPushedHistoryRef.current = false;
        finishClose();
      }
    };

    window.addEventListener("popstate", onPopState);
    return () => {
      window.removeEventListener("popstate", onPopState);
    };
  }, [finishClose]);

  const activePhotoIndex = lightboxIndex !== null ? lightboxIndex : slideIndex;

  // Preload current + next 2 photos
  useEffect(() => {
    if (photos.length === 0) return;
    for (let offset = 0; offset <= 2; offset++) {
      const target = photos[(activePhotoIndex + offset) % photos.length];
      const url = sanitizeImageUrl(target?.src);
      if (url) {
        const img = new Image();
        img.decoding = "async";
        img.src = url;
      }
    }
  }, [activePhotoIndex, photos]);

  const stepPhoto = useCallback(
    (delta: number) => {
      if (photos.length <= 1) return;
      setLightboxFailed(false);
      if (lightboxIndex !== null) {
        setLightboxIndex((prev) =>
          prev === null ? 0 : (prev + delta + photos.length) % photos.length,
        );
      } else {
        setSlideIndex((prev) => (prev + delta + photos.length) % photos.length);
      }
    },
    [lightboxIndex, photos.length],
  );

  // Keyboard navigation + focus trap
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        if (lightboxIndex !== null) {
          closeLightbox();
        } else {
          finishClose();
        }
        return;
      }

      if (e.key === "ArrowRight") {
        if (lightboxIndex !== null || reduceMotion) {
          e.preventDefault();
          stepPhoto(1);
        }
        return;
      }

      if (e.key === "ArrowLeft") {
        if (lightboxIndex !== null || reduceMotion) {
          e.preventDefault();
          stepPhoto(-1);
        }
        return;
      }

      if (e.key === "Tab" && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
          ),
        ).filter((el) => el.offsetParent !== null || el === document.activeElement);

        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];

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
  }, [closeLightbox, finishClose, lightboxIndex, reduceMotion, stepPhoto]);

  // Build 4 parallax columns (repeat 1-2 photos decoratively; 3+ repeat only to fill seamless loop)
  const colMedia = useMemo(() => {
    if (photos.length === 0) {
      return { col1: [], col2: [], col3: [], col4: [] };
    }

    const cols: ColumnSlot[][] = [[], [], [], []];

    if (photos.length <= 2) {
      for (let c = 0; c < 4; c++) {
        const primaryIdx = c % photos.length;
        const secondaryIdx = (c + 1) % photos.length;
        const isFirstAppearance = c < photos.length;
        cols[c].push({
          photo: photos[primaryIdx],
          realIndex: primaryIdx,
          isDuplicate: !isFirstAppearance,
        });
        cols[c].push({
          photo: photos[secondaryIdx],
          realIndex: secondaryIdx,
          isDuplicate: true,
        });
        cols[c].push({
          photo: photos[primaryIdx],
          realIndex: primaryIdx,
          isDuplicate: true,
        });
        cols[c].push({
          photo: photos[secondaryIdx],
          realIndex: secondaryIdx,
          isDuplicate: true,
        });
      }
    } else {
      photos.forEach((photo, idx) => {
        cols[idx % 4].push({ photo, realIndex: idx, isDuplicate: false });
      });
      const minPerCol = 4;
      for (let c = 0; c < 4; c++) {
        const base = cols[c].length > 0 ? [...cols[c]] : [{ photo: photos[c % photos.length], realIndex: c % photos.length, isDuplicate: true }];
        if (cols[c].length === 0) {
          cols[c].push(base[0]);
        }
        let cursor = 0;
        while (cols[c].length < minPerCol) {
          const srcSlot = base[cursor % base.length];
          cols[c].push({ ...srcSlot, isDuplicate: true });
          cursor++;
        }
        // Duplicate once more for seamless vertical travel
        base.forEach((slot) => {
          cols[c].push({ ...slot, isDuplicate: true });
        });
      }
    }

    return {
      col1: cols[0],
      col2: cols[1],
      col3: cols[2],
      col4: cols[3],
    };
  }, [photos]);

  // Linked scroll inside the viewer wrapper
  const { scrollYProgress } = useScroll({
    target: containerRef,
    container: scrollWrapperRef,
    offset: ["start start", "end end"],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 100,
    damping: 20,
    mass: 0.5,
  });

  const bannerWidth = useTransform(smoothProgress, [0, 0.15], [isMobile ? "94vw" : "90vw", "100vw"]);
  const bannerHeight = useTransform(smoothProgress, [0, 0.15], [isMobile ? "84dvh" : "80dvh", "100dvh"]);
  const bannerRadius = useTransform(smoothProgress, [0, 0.15], [isMobile ? "24px" : "48px", "0px"]);
  const bannerBorderWidth = useTransform(smoothProgress, [0, 0.15], ["4px", "0px"]);

  const rotateY = useTransform(smoothProgress, [0.15, 1], isMobile ? [-22, -4] : [-45, -8]);
  const rotateX = useTransform(smoothProgress, [0.15, 1], isMobile ? [14, 2] : [25, 4]);
  const rotateZ = useTransform(smoothProgress, [0.15, 1], isMobile ? [8, 1] : [15, 2]);
  const translateZ = useTransform(smoothProgress, [0.15, 1], isMobile ? [-420, 0] : [-800, 0]);

  const yCol1 = useTransform(smoothProgress, [0.15, 1], ["0%", "-40%"]);
  const yCol2 = useTransform(smoothProgress, [0.15, 1], ["-40%", "10%"]);
  const yCol3 = useTransform(smoothProgress, [0.15, 1], ["0%", "-40%"]);
  const yCol4 = useTransform(smoothProgress, [0.15, 1], ["-30%", "20%"]);

  // Origin rect transform calculation for card-to-fullscreen animation
  const hasOrigin = isRectVisible(originRect);
  const originTransform = useMemo(() => {
    if (!hasOrigin || !originRect || typeof window === "undefined") return null;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const scaleX = Math.max(0.08, originRect.width / vw);
    const scaleY = Math.max(0.08, originRect.height / vh);
    const dx = originRect.left + originRect.width / 2 - vw / 2;
    const dy = originRect.top + originRect.height / 2 - vh / 2;
    return `translate3d(${dx}px, ${dy}px, 0) scale(${scaleX}, ${scaleY})`;
  }, [hasOrigin, originRect]);

  const overlayTransform =
    reduceMotion || !originTransform
      ? "translate3d(0, 0, 0) scale(1)"
      : phase === "open"
        ? "translate3d(0, 0, 0) scale(1)"
        : originTransform;

  const overlayOpacity = phase === "open" ? 1 : hasOrigin && !reduceMotion ? 0.85 : 0;

  const safeCoverSrc = sanitizeImageUrl(album.coverImage);
  const activeLightboxPhoto = lightboxIndex !== null ? photos[lightboxIndex] : null;
  const activeSlidePhoto = photos[slideIndex] ?? null;

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="gz-parallax-album-title"
      className="fixed inset-0 z-[120] overflow-hidden bg-black/95 text-white"
      style={{
        transform: overlayTransform,
        opacity: overlayOpacity,
        transition: reduceMotion
          ? "opacity 140ms ease"
          : "transform 340ms cubic-bezier(0.22, 1, 0.36, 1), opacity 260ms ease",
        willChange: "transform, opacity",
      }}
    >
      {/* Seamless cover image placeholder during card expansion */}
      {coverVisible && safeCoverSrc && !reduceMotion && (
        <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center bg-black">
          <img
            src={safeCoverSrc}
            alt=""
            aria-hidden="true"
            className="h-full w-full object-cover opacity-90"
          />
        </div>
      )}

      {/* Top HUD Bar */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-50 flex items-center justify-between gap-4 px-4 py-4 sm:px-8 sm:py-5">
        <div className="pointer-events-auto min-w-0 rounded-full border border-white/15 bg-black/75 px-4 py-2">
          <h2
            id="gz-parallax-album-title"
            className="truncate font-display text-sm font-bold uppercase tracking-wider text-white sm:text-base"
          >
            {album.title}
          </h2>
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-cyan">
            {photos.length} {photos.length === 1 ? "photo" : "photos"}
            {photos.length > 0 && !reduceMotion && lightboxIndex === null
              ? " · Scroll to unfurl · Tap photo"
              : ""}
          </p>
        </div>

        <button
          ref={closeBtnRef}
          type="button"
          onClick={finishClose}
          aria-label="Close album viewer"
          className="pointer-events-auto flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/20 bg-black/80 text-white transition-colors hover:border-pink hover:text-pink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan"
        >
          <X size={20} aria-hidden="true" />
        </button>
      </header>

      {/* Empty State (0 photos) */}
      {photos.length === 0 ? (
        <div className="flex h-[100dvh] w-full flex-col items-center justify-center px-6 text-center">
          <p className="font-display text-xl font-bold uppercase tracking-wide text-white/90 sm:text-2xl">
            No photos in this album yet
          </p>
          <p className="mt-2 font-mono text-xs uppercase tracking-[0.2em] text-white/50">
            Check back soon for new memories
          </p>
        </div>
      ) : reduceMotion ? (
        /* Reduced-Motion Cross-fade Slideshow */
        <div
          className="relative flex h-[100dvh] w-full flex-col items-center justify-center px-4 pt-20 pb-8"
          onTouchStart={(e) => {
            touchStartRef.current = {
              x: e.touches[0].clientX,
              y: e.touches[0].clientY,
            };
          }}
          onTouchEnd={(e) => {
            const start = touchStartRef.current;
            touchStartRef.current = null;
            if (!start) return;
            const dx = e.changedTouches[0].clientX - start.x;
            const dy = e.changedTouches[0].clientY - start.y;
            if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
              stepPhoto(dx < 0 ? 1 : -1);
            }
          }}
        >
          {activeSlidePhoto && (
            <div className="flex max-h-[72dvh] max-w-4xl flex-col items-center">
              <img
                src={sanitizeImageUrl(activeSlidePhoto.src)}
                alt={activeSlidePhoto.alt || activeSlidePhoto.title || album.title}
                decoding="async"
                className="max-h-[65dvh] w-auto rounded-md border border-white/15 object-contain"
              />
              <div className="mt-4 text-center">
                <p className="font-mono text-xs tracking-widest text-cyan">
                  {slideIndex + 1} / {photos.length}
                </p>
                {(activeSlidePhoto.title || activeSlidePhoto.subtitle) && (
                  <p className="mt-1 font-display text-sm uppercase tracking-wide text-white/90">
                    {activeSlidePhoto.title || activeSlidePhoto.subtitle}
                  </p>
                )}
              </div>
            </div>
          )}

          {photos.length > 1 && (
            <div className="mt-5 flex items-center gap-4">
              <button
                type="button"
                onClick={() => stepPhoto(-1)}
                aria-label="Previous photo"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-black/80 text-white hover:border-cyan"
              >
                <ChevronLeft size={18} />
              </button>
              <button
                type="button"
                onClick={() => stepPhoto(1)}
                aria-label="Next photo"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-black/80 text-white hover:border-cyan"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          )}
        </div>
      ) : (
        /* 3D Parallax Unfurling Gallery Wall */
        <div
          ref={scrollWrapperRef}
          className="h-[100dvh] w-full overflow-y-auto overflow-x-hidden bg-[#050505] overscroll-contain"
        >
          <section
            ref={containerRef}
            className={`relative w-full bg-[#050505] font-sans text-white ${
              isMobile ? "h-[420vh]" : "h-[600vh]"
            }`}
          >
            <div className="sticky top-0 flex h-[100dvh] w-full items-center justify-center overflow-hidden">
              <motion.div
                style={{
                  width: bannerWidth,
                  height: bannerHeight,
                  borderRadius: bannerRadius,
                  borderWidth: bannerBorderWidth,
                  borderColor: "#2c2738",
                }}
                className="relative mx-auto flex max-w-[1920px] items-center justify-center overflow-hidden bg-black will-change-transform"
              >
                <div
                  className="pointer-events-none absolute inset-0 flex items-center justify-center"
                  style={{ perspective: isMobile ? "720px" : "1000px" }}
                >
                  {/* Ambient Shadow Box Masking */}
                  <div className="pointer-events-none absolute inset-0 z-20 shadow-[inset_0_100px_150px_-50px_rgba(0,0,0,1),inset_0_-100px_150px_-50px_rgba(0,0,0,1)]" />
                  <div className="pointer-events-none absolute inset-0 z-20 shadow-[inset_150px_0_150px_-50px_rgba(0,0,0,1),inset_-150px_0_150px_-50px_rgba(0,0,0,1)]" />

                  {/* Parallax Image Grid Matrix */}
                  <motion.div
                    style={{
                      rotateX,
                      rotateY,
                      rotateZ,
                      z: translateZ,
                      transformStyle: "preserve-3d",
                    }}
                    className="flex h-[150vh] w-[120vw] origin-center items-center justify-center gap-3 sm:gap-4 md:gap-6 will-change-transform"
                  >
                    <motion.div
                      style={{ y: yCol1 }}
                      className="pointer-events-auto flex w-[22vw] min-w-[130px] sm:min-w-[180px] md:min-w-[200px] flex-col gap-3 sm:gap-4 md:gap-6"
                    >
                      {colMedia.col1.map((slot, index) => (
                        <WallImageCard
                          key={`col1-${slot.photo.id}-${index}`}
                          slot={slot}
                          isMobile={isMobile}
                          onOpenPhoto={openLightbox}
                        />
                      ))}
                    </motion.div>

                    <motion.div
                      style={{ y: yCol2 }}
                      className="pointer-events-auto flex w-[22vw] min-w-[130px] sm:min-w-[180px] md:min-w-[200px] flex-col gap-3 sm:gap-4 md:gap-6"
                    >
                      {colMedia.col2.map((slot, index) => (
                        <WallImageCard
                          key={`col2-${slot.photo.id}-${index}`}
                          slot={slot}
                          isMobile={isMobile}
                          onOpenPhoto={openLightbox}
                        />
                      ))}
                    </motion.div>

                    <motion.div
                      style={{ y: yCol3 }}
                      className="pointer-events-auto flex w-[22vw] min-w-[130px] sm:min-w-[180px] md:min-w-[200px] flex-col gap-3 sm:gap-4 md:gap-6"
                    >
                      {colMedia.col3.map((slot, index) => (
                        <WallImageCard
                          key={`col3-${slot.photo.id}-${index}`}
                          slot={slot}
                          isMobile={isMobile}
                          onOpenPhoto={openLightbox}
                        />
                      ))}
                    </motion.div>

                    <motion.div
                      style={{ y: yCol4 }}
                      className="pointer-events-auto flex w-[22vw] min-w-[130px] sm:min-w-[180px] md:min-w-[200px] flex-col gap-3 sm:gap-4 md:gap-6"
                    >
                      {colMedia.col4.map((slot, index) => (
                        <WallImageCard
                          key={`col4-${slot.photo.id}-${index}`}
                          slot={slot}
                          isMobile={isMobile}
                          onOpenPhoto={openLightbox}
                        />
                      ))}
                    </motion.div>
                  </motion.div>
                </div>
              </motion.div>
            </div>
          </section>
        </div>
      )}

      {/* Focused Single-Photo Lightbox */}
      <AnimatePresence>
        {lightboxIndex !== null && activeLightboxPhoto && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            role="dialog"
            aria-modal="true"
            aria-label={`${album.title} photo ${lightboxIndex + 1} of ${photos.length}`}
            className="fixed inset-0 z-[130] flex flex-col items-center justify-center bg-black/95 px-4 py-16"
            onClick={(e) => {
              if (e.target === e.currentTarget) closeLightbox();
            }}
            onTouchStart={(e) => {
              touchStartRef.current = {
                x: e.touches[0].clientX,
                y: e.touches[0].clientY,
              };
            }}
            onTouchEnd={(e) => {
              const start = touchStartRef.current;
              touchStartRef.current = null;
              if (!start) return;
              const dx = e.changedTouches[0].clientX - start.x;
              const dy = e.changedTouches[0].clientY - start.y;
              if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
                stepPhoto(dx < 0 ? 1 : -1);
              }
            }}
          >
            <button
              type="button"
              onClick={closeLightbox}
              aria-label="Close photo view"
              className="fixed right-4 top-4 sm:right-8 sm:top-5 z-10 flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-black/80 text-white transition-colors hover:border-pink hover:text-pink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan"
            >
              <X size={20} aria-hidden="true" />
            </button>

            <div className="relative flex max-h-[74dvh] w-full max-w-5xl items-center justify-center">
              {photos.length > 1 && (
                <button
                  type="button"
                  onClick={() => stepPhoto(-1)}
                  aria-label="Previous photo"
                  className="mr-2 hidden h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/20 bg-black/75 text-white transition-colors hover:border-cyan hover:text-cyan sm:flex"
                >
                  <ChevronLeft size={22} />
                </button>
              )}

              <div className="relative flex max-h-[72dvh] flex-1 items-center justify-center">
                {lightboxFailed || !sanitizeImageUrl(activeLightboxPhoto.src) ? (
                  <div className="flex h-64 w-80 flex-col items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#141418] text-white/55">
                    <ImageOff size={28} aria-hidden="true" />
                    <span className="font-mono text-xs uppercase tracking-widest">
                      Image unavailable
                    </span>
                  </div>
                ) : (
                  <img
                    src={sanitizeImageUrl(activeLightboxPhoto.src)}
                    alt={activeLightboxPhoto.alt || activeLightboxPhoto.title || album.title}
                    decoding="async"
                    onError={() => setLightboxFailed(true)}
                    className="max-h-[72dvh] w-auto max-w-full rounded-md border border-white/15 object-contain shadow-2xl"
                  />
                )}
              </div>

              {photos.length > 1 && (
                <button
                  type="button"
                  onClick={() => stepPhoto(1)}
                  aria-label="Next photo"
                  className="ml-2 hidden h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/20 bg-black/75 text-white transition-colors hover:border-cyan hover:text-cyan sm:flex"
                >
                  <ChevronRight size={22} />
                </button>
              )}
            </div>

            {/* Counter & Caption */}
            <div className="mt-5 max-w-2xl text-center">
              <p className="font-mono text-xs uppercase tracking-[0.22em] text-cyan">
                {lightboxIndex + 1} / {photos.length}
              </p>
              {(activeLightboxPhoto.title || activeLightboxPhoto.subtitle) && (
                <p className="mt-1.5 font-display text-base font-bold uppercase tracking-wide text-white sm:text-lg">
                  {activeLightboxPhoto.title || activeLightboxPhoto.subtitle}
                </p>
              )}
              {activeLightboxPhoto.subtitle && activeLightboxPhoto.title !== activeLightboxPhoto.subtitle && (
                <p className="mt-0.5 font-mono text-[11px] uppercase tracking-widest text-white/60">
                  {activeLightboxPhoto.subtitle}
                </p>
              )}

              {photos.length > 1 && (
                <div className="mt-4 flex items-center justify-center gap-4 sm:hidden">
                  <button
                    type="button"
                    onClick={() => stepPhoto(-1)}
                    aria-label="Previous photo"
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-black/80 text-white"
                  >
                    <ChevronLeft size={18} />
                  </button>
                  <button
                    type="button"
                    onClick={() => stepPhoto(1)}
                    aria-label="Next photo"
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-black/80 text-white"
                  >
                    <ChevronRight size={18} />
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>,
    document.body,
  );
}
