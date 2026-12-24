import { lazy, Suspense, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ChevronLeft, ChevronRight, X, ZoomIn } from 'lucide-react';
import { CircularGallery } from './CircularGallery';
import CoverflowCarousel, { type CoverflowCarouselItem } from '@/components/ui/coverflow-carousel';
import './GalleryShowcase.css';

export const GALLERY_PARALLAX_ENABLED = true;

const AlbumParallaxViewer = lazy(() => import('./AlbumParallaxViewer'));

export interface GalleryPhoto {
  id: string;
  src: string;
  alt?: string | undefined;
  title?: string | undefined;
  subtitle?: string | undefined;
}

export interface GalleryAlbum {
  id: string;
  title: string;
  coverImage: string;
  photos: GalleryPhoto[];
}

export interface GalleryShowcaseProps {
  /** Albums to display. When omitted, the bundled mock collection is used. */
  albums?: GalleryAlbum[];
  /** Height of the interactive gallery stage; defaults to 560px. */
  height?: number | string;
  className?: string;
  style?: CSSProperties;
  onAlbumSelect?: (album: GalleryAlbum) => void;
  onPhotoSelect?: (photo: GalleryPhoto, album: GalleryAlbum) => void;
}

const fallbackPhoto = (seed: string) => `https://picsum.photos/seed/${seed}/1400/1000`;

export const MOCK_GALLERY_ALBUMS: GalleryAlbum[] = [
  {
    id: 'coastal-light',
    title: 'Coastal Light',
    coverImage: fallbackPhoto('coastal-light-cover'),
    photos: [
      { id: 'coast-01', src: fallbackPhoto('coastline-dawn'), alt: 'Soft morning light over a quiet coastline', title: 'First Light', subtitle: 'Pacific coast' },
      { id: 'coast-02', src: fallbackPhoto('coastline-cliffs'), alt: 'Cliffs rising above blue ocean water', title: 'The Edge', subtitle: 'West shore' },
      { id: 'coast-03', src: fallbackPhoto('coastline-tide'), alt: 'Waves drawing patterns in the sand', title: 'Low Tide', subtitle: 'Late afternoon' },
      { id: 'coast-04', src: fallbackPhoto('coastline-evening'), alt: 'A pastel sunset over the sea', title: 'Afterglow', subtitle: 'Golden hour' },
    ],
  },
  {
    id: 'quiet-forms',
    title: 'Quiet Forms',
    coverImage: fallbackPhoto('quiet-forms-cover'),
    photos: [
      { id: 'forms-01', src: fallbackPhoto('sculpture-stone'), alt: 'Sculptural stone form against a neutral wall', title: 'Still Shape', subtitle: 'Material study' },
      { id: 'forms-02', src: fallbackPhoto('sculpture-shadow'), alt: 'A minimal object casting a long shadow', title: 'Long Shadow', subtitle: 'Light and volume' },
      { id: 'forms-03', src: fallbackPhoto('sculpture-curve'), alt: 'Curved abstract sculpture in a gallery', title: 'The Curve', subtitle: 'Object study' },
      { id: 'forms-04', src: fallbackPhoto('sculpture-white'), alt: 'White sculptural forms arranged together', title: 'White Space', subtitle: 'Studio series' },
    ],
  },
  {
    id: 'city-after-hours',
    title: 'City After Hours',
    coverImage: fallbackPhoto('city-after-hours-cover'),
    photos: [
      { id: 'city-01', src: fallbackPhoto('city-neon'), alt: 'Neon signs reflected on a rain-soaked street', title: 'Reflections', subtitle: 'Downtown, 10:42 pm' },
      { id: 'city-02', src: fallbackPhoto('city-crossing'), alt: 'People crossing a busy city avenue at night', title: 'Crossing', subtitle: 'Midtown' },
      { id: 'city-03', src: fallbackPhoto('city-window'), alt: 'Warm lights glowing through city windows', title: 'Windows', subtitle: 'Blue hour' },
      { id: 'city-04', src: fallbackPhoto('city-train'), alt: 'A train moving through a city station', title: 'Last Train', subtitle: 'Platform 2' },
    ],
  },
  {
    id: 'weekend-table',
    title: 'Weekend Table',
    coverImage: fallbackPhoto('weekend-table-cover'),
    photos: [
      { id: 'table-01', src: fallbackPhoto('table-breakfast'), alt: 'A bright breakfast table set for two', title: 'Slow Morning', subtitle: 'At home' },
      { id: 'table-02', src: fallbackPhoto('table-fruit'), alt: 'Fresh fruit arranged in a ceramic bowl', title: 'Seasonal', subtitle: 'Market finds' },
      { id: 'table-03', src: fallbackPhoto('table-coffee'), alt: 'A cup of coffee beside a book', title: 'Coffee Break', subtitle: 'Sunday ritual' },
      { id: 'table-04', src: fallbackPhoto('table-supper'), alt: 'A simple dinner served in warm evening light', title: 'Gather', subtitle: 'Around the table' },
    ],
  },
];

/**
 * Album browser + full-screen photo viewer modal.
 * Choose an album in the curved CircularGallery to open its photos inside a
 * full-screen FlexCarousel portal modal; close via X, Back button, or Escape.
 */
export function GalleryShowcase({
  albums,
  height = 560,
  className = '',
  style,
  onAlbumSelect,
  onPhotoSelect,
}: GalleryShowcaseProps) {
  const [mounted, setMounted] = useState(false);
  const [selectedAlbumId, setSelectedAlbumId] = useState<string | null>(null);
  const [originRect, setOriginRect] = useState<DOMRect | null>(null);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [isEnlarged, setIsEnlarged] = useState(false);
  const reduceMotion = useReducedMotion();
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const normalizedAlbums = useMemo(() => {
    if (albums === undefined) return MOCK_GALLERY_ALBUMS;
    return albums;
  }, [albums]);

  const selectedAlbum = useMemo(
    () => normalizedAlbums.find(album => album.id === selectedAlbumId) ?? null,
    [normalizedAlbums, selectedAlbumId]
  );

  const activePhotos = useMemo<GalleryPhoto[]>(() => {
    if (!selectedAlbum) return [];
    return selectedAlbum.photos.length
      ? selectedAlbum.photos
      : [
          {
            id: `${selectedAlbum.id}-cover`,
            src: selectedAlbum.coverImage,
            alt: `${selectedAlbum.title} album cover`,
            title: selectedAlbum.title,
          },
        ];
  }, [selectedAlbum]);

  // Lock body scroll and listen for Escape while the legacy album modal / lightbox is open
  useEffect(() => {
    if (GALLERY_PARALLAX_ENABLED || !selectedAlbum || typeof document === 'undefined' || typeof window === 'undefined') return undefined;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // Focus the close button (or carousel) cleanly after mount
    const focusTimer = window.setTimeout(() => {
      closeBtnRef.current?.focus({ preventScroll: true });
    }, 30);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) {
        e.preventDefault();
        if (isEnlarged) {
          setIsEnlarged(false);
        } else {
          setSelectedAlbumId(null);
        }
      } else if (isEnlarged && activePhotos.length > 1) {
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          setActivePhotoIndex((prev) => (prev + 1) % activePhotos.length);
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          setActivePhotoIndex((prev) => (prev - 1 + activePhotos.length) % activePhotos.length);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [selectedAlbum, isEnlarged, activePhotos.length]);

  const albumItems = useMemo(
    () =>
      normalizedAlbums.map(album => ({
        image: album.coverImage,
        text: album.title,
        description: `${album.photos.length} ${album.photos.length === 1 ? 'photograph' : 'photographs'}`,
      })),
    [normalizedAlbums]
  );

  const coverflowItems = useMemo<CoverflowCarouselItem[]>(() => {
    if (!selectedAlbum) return [];
    return activePhotos.map((item) => ({
      id: item.id,
      image: item.src,
      alt: item.alt ?? item.title ?? selectedAlbum.title,
    }));
  }, [activePhotos, selectedAlbum]);

  const activePhoto = activePhotos[activePhotoIndex] ?? activePhotos[0];

  const stageStyle = {
    '--gallery-showcase-height': typeof height === 'number' ? `${height}px` : height,
    ...style,
  } as CSSProperties;

  const openAlbum = (index: number, cardRect?: DOMRect) => {
    const album = normalizedAlbums[index];
    if (!album) return;
    setActivePhotoIndex(0);
    setIsEnlarged(false);
    setOriginRect(cardRect ?? null);
    setSelectedAlbumId(album.id);
    onAlbumSelect?.(album);
  };

  return (
    <div className={`gallery-showcase ${className}`.trim()} style={stageStyle} aria-label="Gallery showcase">
      <div className="gallery-showcase__stage">
        {mounted && albumItems.length > 0 && (
          <CircularGallery
            items={albumItems}
            openOnClick={false}
            paused={Boolean(selectedAlbum)}
            showTitles
            snap
            itemAspect={0.86}
            itemSize={1}
            onItemClick={(_: unknown, index: number, cardRect?: DOMRect) => openAlbum(index, cardRect)}
            className="gallery-showcase__albums"
          />
        )}
      </div>

      {mounted && GALLERY_PARALLAX_ENABLED && selectedAlbum && (
        <Suspense fallback={null}>
          <AlbumParallaxViewer
            album={selectedAlbum}
            photos={selectedAlbum.photos}
            initialIndex={0}
            originRect={originRect}
            onClose={() => {
              setSelectedAlbumId(null);
              setOriginRect(null);
            }}
          />
        </Suspense>
      )}

      {mounted &&
        !GALLERY_PARALLAX_ENABLED &&
        selectedAlbum &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="gallery-showcase-modal"
            role="dialog"
            aria-modal="true"
            aria-label={`${selectedAlbum.title} photo viewer`}
          >
            <div
              className="gallery-showcase-modal__backdrop"
              onClick={() => setSelectedAlbumId(null)}
              aria-hidden="true"
            />

            <div className="gallery-showcase-modal__toolbar">
              <button
                type="button"
                className="gallery-showcase-modal__back"
                onClick={() => setSelectedAlbumId(null)}
                aria-label="Back to albums"
              >
                <span aria-hidden="true">←</span> Albums
              </button>

              <div className="gallery-showcase-modal__heading" aria-live="polite">
                <h2>{selectedAlbum.title}</h2>
                <p>
                  {selectedAlbum.photos.length}{' '}
                  {selectedAlbum.photos.length === 1 ? 'photograph' : 'photographs'}
                </p>
              </div>

              <button
                ref={closeBtnRef}
                type="button"
                className="gallery-showcase-modal__close"
                onClick={() => setSelectedAlbumId(null)}
                aria-label="Close album viewer"
              >
                <X size={20} />
              </button>
            </div>

            <div className="gallery-showcase-modal__stage flex flex-col items-center justify-center overflow-hidden px-4 pb-8">
              <CoverflowCarousel
                key={selectedAlbum.id}
                items={coverflowItems}
                index={activePhotoIndex}
                loop={coverflowItems.length > 2}
                onIndexChange={(index: number) => {
                  setActivePhotoIndex(index);
                  const photo = selectedAlbum.photos[index];
                  if (photo) onPhotoSelect?.(photo, selectedAlbum);
                }}
                onItemClick={() => setIsEnlarged(true)}
                className="gallery-showcase__carousel flex max-w-4xl flex-col justify-center"
              />
              {activePhoto && (
                <div className="mt-5 text-center space-y-1 pointer-events-none">
                  {activePhoto.subtitle && (
                    <p className="font-mono text-[10px] uppercase tracking-[0.25em] text-cyan">
                      {activePhoto.subtitle}
                    </p>
                  )}
                  <p className="font-display text-lg sm:text-2xl font-bold uppercase tracking-wide text-white">
                    {activePhoto.title || activePhoto.alt || selectedAlbum.title}
                  </p>
                  <p className="inline-flex items-center justify-center gap-1.5 font-mono text-[11px] text-white/45">
                    <span>{String(activePhotoIndex + 1).padStart(2, '0')} / {String(coverflowItems.length).padStart(2, '0')}</span>
                    <span aria-hidden="true">·</span>
                    <ZoomIn size={11} className="text-cyan/70" />
                    <span>Tap image to enlarge</span>
                  </p>
                </div>
              )}
            </div>

            <AnimatePresence>
              {isEnlarged && activePhoto && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  onClick={() => setIsEnlarged(false)}
                  role="dialog"
                  aria-modal="true"
                  aria-label={`Enlarged view of ${activePhoto.title || selectedAlbum.title}`}
                  className="fixed inset-0 z-[130] flex flex-col items-center justify-center bg-black/92 backdrop-blur-xl p-4 sm:p-8"
                >
                  <button
                    type="button"
                    onClick={() => setIsEnlarged(false)}
                    aria-label="Close enlarged image"
                    className="absolute top-4 right-4 sm:top-6 sm:right-6 z-20 flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-black/70 text-white hover:border-cyan hover:text-cyan transition-colors cursor-pointer"
                  >
                    <X size={20} />
                  </button>

                  {activePhotos.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActivePhotoIndex((prev) => (prev - 1 + activePhotos.length) % activePhotos.length);
                        }}
                        aria-label="Previous enlarged photo"
                        className="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 z-20 flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-black/70 text-white hover:border-cyan hover:text-cyan transition-colors cursor-pointer"
                      >
                        <ChevronLeft size={22} />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActivePhotoIndex((prev) => (prev + 1) % activePhotos.length);
                        }}
                        aria-label="Next enlarged photo"
                        className="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 z-20 flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-black/70 text-white hover:border-cyan hover:text-cyan transition-colors cursor-pointer"
                      >
                        <ChevronRight size={22} />
                      </button>
                    </>
                  )}

                  <motion.div
                    initial={reduceMotion ? { opacity: 0 } : { scale: 0.9, opacity: 0 }}
                    animate={reduceMotion ? { opacity: 1 } : { scale: 1, opacity: 1 }}
                    exit={reduceMotion ? { opacity: 0 } : { scale: 0.92, opacity: 0 }}
                    transition={{ type: 'spring', stiffness: 320, damping: 28 }}
                    onClick={(e) => e.stopPropagation()}
                    className="relative flex max-h-[82dvh] max-w-[92vw] flex-col items-center"
                  >
                    <img
                      src={activePhoto.src}
                      alt={activePhoto.alt || activePhoto.title || selectedAlbum.title}
                      onClick={() => setIsEnlarged(false)}
                      className="max-h-[78dvh] max-w-[92vw] w-auto rounded-2xl border border-white/15 object-contain shadow-[0_24px_80px_rgba(0,0,0,0.85)] cursor-zoom-out"
                    />
                    <div className="mt-3 text-center space-y-0.5">
                      <p className="font-display text-base sm:text-xl font-bold uppercase text-white">
                        {activePhoto.title || activePhoto.alt || selectedAlbum.title}
                      </p>
                      <p className="font-mono text-[11px] text-white/50">
                        {String(activePhotoIndex + 1).padStart(2, '0')} / {String(activePhotos.length).padStart(2, '0')} · Click image or press Esc to close
                      </p>
                    </div>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>,
          document.body
        )}
    </div>
  );
}

export default GalleryShowcase;
