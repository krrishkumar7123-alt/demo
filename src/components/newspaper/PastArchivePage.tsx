import { useState } from "react";
import { fontFamilyFor, formatShortDate, splitStoryParagraphs, type NewspaperConfig, type NewspaperEvent } from "./types";

export interface PastArchivePageProps {
  events: readonly NewspaperEvent[];
  config: NewspaperConfig;
  onSelectStory: (event: NewspaperEvent, opener: HTMLButtonElement | null) => void;
}

function getStoryExcerpt(event: NewspaperEvent): string {
  return (
    event.story ||
    event.full_description ||
    event.deck ||
    event.description ||
    "Full coverage from the GenZone archive."
  );
}

export function PastArchivePage({ events, config, onSelectStory }: PastArchivePageProps) {
  const [expandedMobile, setExpandedMobile] = useState(false);

  const lead = events[0] ?? null;
  const secondaryAll = events.slice(1);
  const mobileCap = Math.max(1, config.archiveLimitMobile - (lead ? 1 : 0));

  return (
    <div
      className="gz-news-past-page"
      data-newspaper-page="past"
      style={{ fontFamily: fontFamilyFor(config.bodyFont) }}
    >
      <div className="gz-news-page-bar">
        <span>{config.pastPageLabel}</span>
      </div>

      {!lead ? (
        <div className="flex flex-1 flex-col items-center justify-center border border-[#1a1a1a] bg-[#ecece9] px-4 py-14 text-center">
          <p
            className="text-xl font-bold uppercase tracking-wide text-[#141414]"
            style={{ fontFamily: fontFamilyFor(config.headlineFont) }}
          >
            First Edition Archive
          </p>
          <p className="mt-2 max-w-xs text-sm text-[#363636]">
            Completed events will appear here automatically in black-and-white broadsheet print.
          </p>
        </div>
      ) : (
        <>
          {/* Lead past story (headline, high-contrast B&W photo, multi-column editorial body) */}
          <article aria-label={lead.title}>
            <button
              type="button"
              onClick={(e) => onSelectStory(lead, e.currentTarget)}
              className="gz-news-card gz-news-lead-frame"
              data-newspaper-story={lead.slug}
            >
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 border-b border-[#181818] pb-1 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#2d2d2d]">
                <span>{lead.kicker || lead.category || "ARCHIVE EDITION"}</span>
                <span className="flex items-center gap-2">
                  {import.meta.env.DEV && lead.__isDevSample && <span className="gz-news-test-badge-bw">[TEST]</span>}
                  {formatShortDate(lead.event_date) && <span>{formatShortDate(lead.event_date)}</span>}
                </span>
              </div>

              <h3
                className="mb-2 text-[clamp(1.65rem,3.1vw,2.65rem)] font-bold uppercase leading-[1.03] tracking-tight text-[#111111]"
                style={{ fontFamily: fontFamilyFor(config.headlineFont) }}
              >
                {lead.headline || lead.title}
              </h3>

              {lead.image_url && (
                <div className="mb-2.5 aspect-[16/9] w-full overflow-hidden border border-[#141414] bg-[#1a1a1a]">
                  <img
                    src={lead.image_url}
                    alt={lead.title}
                    loading="lazy"
                    width={800}
                    height={450}
                    style={{
                      objectPosition: lead.cover_focal_point || "50% 50%",
                    }}
                    className="gz-news-mono-img h-full w-full object-cover"
                  />
                </div>
              )}

              <div className="gz-news-lead-cols">
                {splitStoryParagraphs(getStoryExcerpt(lead))
                  .slice(0, 3)
                  .map((para, i) => (
                    <p key={i} className={i === 0 ? "mb-2" : "mb-2"}>
                      {para}
                    </p>
                  ))}
              </div>

              <div className="mt-2 flex items-center justify-between border-t border-[#303030]/40 pt-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#141414]">
                <span>{lead.venue || "Campus Archive"}</span>
                <span className="underline underline-offset-2">Read full story →</span>
              </div>
            </button>
          </article>

          {/* Secondary past stories in 2-column grid (newest first; undated at the end with no dateline) */}
          {secondaryAll.length > 0 && (
            <>
              <div className="gz-news-secondary-grid">
                {secondaryAll.map((ev, idx) => {
                  const dateLabel = formatShortDate(ev.event_date);
                  const hiddenOnMobile = !expandedMobile && idx >= mobileCap;
                  return (
                    <article
                      key={ev.id}
                      className={hiddenOnMobile ? "hidden md:block" : "block"}
                      aria-label={ev.title}
                    >
                      <button
                        type="button"
                        onClick={(e) => onSelectStory(ev, e.currentTarget)}
                        className="gz-news-card gz-news-sec-card h-full w-full"
                        data-newspaper-story={ev.slug}
                      >
                        <div className="mb-1 flex items-center justify-between gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#3a3a3a]">
                          <span className="truncate">{ev.category || "ARCHIVE"}</span>
                          <span className="flex shrink-0 items-center gap-1.5">
                            {import.meta.env.DEV && ev.__isDevSample && <span className="gz-news-test-badge-bw">[TEST]</span>}
                            {dateLabel && <span>{dateLabel}</span>}
                          </span>
                        </div>

                        {ev.image_url && (
                          <div className="mb-2 aspect-[16/10] w-full overflow-hidden border border-[#222222] bg-[#1e1e1e]">
                            <img
                              src={ev.image_url}
                              alt={ev.title}
                              loading="lazy"
                              width={420}
                              height={262}
                              style={{ objectPosition: ev.cover_focal_point || "50% 50%" }}
                              className="gz-news-mono-img h-full w-full object-cover"
                            />
                          </div>
                        )}

                        <h4
                          className="text-lg font-bold uppercase leading-[1.08] text-[#111111]"
                          style={{ fontFamily: fontFamilyFor(config.headlineFont) }}
                        >
                          {ev.headline || ev.title}
                        </h4>

                        <p className="mt-1.5 line-clamp-3 flex-1 text-[0.82rem] leading-snug text-[#262626]">
                          {ev.deck || ev.description || "Read the archived dispatch from GenZone."}
                        </p>

                        <span className="mt-2 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#141414] underline underline-offset-2">
                          Open story →
                        </span>
                      </button>
                    </article>
                  );
                })}
              </div>

              {secondaryAll.length > mobileCap && (
                <button
                  type="button"
                  onClick={() => setExpandedMobile((v) => !v)}
                  className="mt-1 w-full border-[1.5px] border-[#141414] bg-[#dcdcd8] py-2 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#111111] transition-colors hover:bg-[#141414] hover:text-[#efefef] md:hidden"
                >
                  {expandedMobile
                    ? "Show fewer stories"
                    : `More from the archive (${secondaryAll.length - mobileCap} more)`}
                </button>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
