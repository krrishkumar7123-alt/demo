import { Link } from "@tanstack/react-router";
import { ArrowRight, Calendar, Clock, MapPin, Ticket, Users } from "lucide-react";
import {
  fontFamilyFor,
  formatEventTime,
  formatShortDate,
  getRegistrationState,
  type NewspaperConfig,
  type NewspaperEvent,
} from "./types";

export interface CurrentEventPageProps {
  event: NewspaperEvent | null;
  config: NewspaperConfig;
}

export function CurrentEventPage({ event, config }: CurrentEventPageProps) {
  if (!event) {
    return (
      <div
        className="gz-news-current-page"
        data-newspaper-page="current"
        style={{ fontFamily: fontFamilyFor(config.bodyFont) }}
      >
        <div className="gz-news-page-bar">
          <span>{config.currentPageLabel}</span>
        </div>

        <div className="flex flex-1 flex-col items-center justify-center border-[1.5px] border-dashed border-[#4b4338] bg-[#ebe2cf] px-6 py-16 text-center">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.22em] text-[#6d5f49]">
            Pressroom Notice
          </p>
          <h3
            className="mt-2 text-[clamp(1.6rem,3vw,2.45rem)] font-bold uppercase leading-[0.98] text-[#161310]"
            style={{ fontFamily: fontFamilyFor(config.headlineFont) }}
          >
            {config.emptyCurrentHeading}
          </h3>
          <p className="mt-3 max-w-sm text-[0.95rem] leading-relaxed text-[#38322a]">
            {config.emptyCurrentBody}
          </p>
        </div>
      </div>
    );
  }

  const reg = getRegistrationState(event, config);
  const dateLabel = formatShortDate(event.event_date) ?? "Coming Soon";
  const timeLabel = formatEventTime(event.event_date);
  const highlights = Array.isArray(event.highlights) ? event.highlights.slice(0, 4) : [];

  return (
    <div
      className="gz-news-current-page"
      data-newspaper-page="current"
      style={{ fontFamily: fontFamilyFor(config.bodyFont) }}
    >
      <div className="gz-news-page-bar">
        <span>{config.currentPageLabel}</span>
        {import.meta.env.DEV && event.__isDevSample && <span className="gz-news-test-badge-color">[TEST]</span>}
      </div>

      {/* Reference-matched poster (~66%) + ruled editorial sidebar (~34%) */}
      <div className="gz-news-current-layout">
        <Link
          to="/events/$slug"
          params={{ slug: event.slug }}
          className="gz-news-poster-link group"
          aria-label={`View full details for ${event.title}`}
        >
          {event.image_url ? (
            <img
              src={event.image_url}
              alt={event.title}
              loading="lazy"
              width={900}
              height={680}
              style={{ objectPosition: event.cover_focal_point || "50% 50%" }}
              className="gz-news-color-img"
            />
          ) : (
            <div className="flex h-full min-h-[300px] w-full flex-col items-center justify-center bg-gradient-to-br from-[#2b103f] via-[#7c1b5f] to-[#d97706] p-8 text-center text-white">
              <span className="font-mono text-xs uppercase tracking-[0.22em] text-white/80">
                {event.kicker || event.category || "GENZONE PRESENTS"}
              </span>
              <span
                className="mt-3 text-4xl font-bold uppercase leading-[0.95]"
                style={{ fontFamily: fontFamilyFor(config.headlineFont) }}
              >
                {event.title}
              </span>
            </div>
          )}

          {/* Subtle corner kicker strip when hovered */}
          <span className="pointer-events-none absolute bottom-3 left-3 bg-[#141210]/90 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#f9f5eb] transition-opacity group-hover:bg-[#ff168a] group-hover:text-[#111111]">
            Full Event Page →
          </span>
        </Link>

        {/* Right editorial sidebar */}
        <div className="gz-news-sidebar">
          <div>
            {(event.kicker || event.category) && (
              <p className="mb-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#b01560]">
                {event.kicker || event.category}
              </p>
            )}

            <Link to="/events/$slug" params={{ slug: event.slug }} className="block hover:opacity-80">
              <h3
                className="text-[clamp(1.6rem,2.6vw,2.2rem)] font-bold uppercase leading-[1.03] tracking-tight text-[#141210]"
                style={{ fontFamily: fontFamilyFor(config.headlineFont) }}
              >
                {event.headline || event.title}
              </h3>
            </Link>

            <p className="mt-2.5 text-[0.9rem] leading-snug text-[#2e2922]">
              {event.deck ||
                event.description ||
                "Read the full event briefing, schedule, and registration details inside."}
            </p>
          </div>

          <div className="space-y-3">
            {/* Ruled meta rows matching reference icons */}
            <dl className="gz-news-meta-list text-[0.82rem]">
              <div className="gz-news-meta-row">
                <Calendar size={15} className="mt-0.5 shrink-0 text-[#1a1815]" aria-hidden="true" />
                <div className="min-w-0">
                  <dt className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#5a5144]">
                    Date
                  </dt>
                  <dd className="font-semibold text-[#141210]">{dateLabel}</dd>
                </div>
              </div>

              {timeLabel && (
                <div className="gz-news-meta-row">
                  <Clock size={15} className="mt-0.5 shrink-0 text-[#1a1815]" aria-hidden="true" />
                  <div className="min-w-0">
                    <dt className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#5a5144]">
                      Time
                    </dt>
                    <dd className="font-semibold text-[#141210]">{timeLabel}</dd>
                  </div>
                </div>
              )}

              <div className="gz-news-meta-row">
                <MapPin size={15} className="mt-0.5 shrink-0 text-[#1a1815]" aria-hidden="true" />
                <div className="min-w-0">
                  <dt className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#5a5144]">
                    Venue
                  </dt>
                  <dd className="font-semibold text-[#141210]">{event.venue || "VIT Bhopal"}</dd>
                </div>
              </div>

              <div className="gz-news-meta-row">
                <Users size={15} className="mt-0.5 shrink-0 text-[#1a1815]" aria-hidden="true" />
                <div className="min-w-0">
                  <dt className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#5a5144]">
                    Open For
                  </dt>
                  <dd className="font-semibold text-[#141210]">{event.eligibility || "All"}</dd>
                </div>
              </div>

              {event.entry_fee && (
                <div className="gz-news-meta-row">
                  <Ticket size={15} className="mt-0.5 shrink-0 text-[#1a1815]" aria-hidden="true" />
                  <div className="min-w-0">
                    <dt className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#5a5144]">
                      Fee
                    </dt>
                    <dd className="font-semibold text-[#141210]">{event.entry_fee}</dd>
                  </div>
                </div>
              )}
            </dl>

            {/* Primary CTA: Google Form / external link in new tab with rel="noopener noreferrer" */}
            {reg.isClosed || !reg.url ? (
              <button type="button" disabled aria-disabled="true" className="gz-news-cta">
                {reg.label}
              </button>
            ) : (
              <a
                href={reg.url}
                target="_blank"
                rel="noopener noreferrer"
                className="gz-news-cta"
                data-newspaper-register="true"
              >
                <span>{reg.label}</span>
                <ArrowRight size={15} aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Compact ruled Highlights strip ONLY when non-empty (max 4 bullets) */}
      {highlights.length > 0 && (
        <div className="gz-news-highlights">
          <p className="mb-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#5c5345]">
            Edition Highlights
          </p>
          <ul className="gz-news-highlights-grid text-[0.82rem] leading-snug text-[#1f1c17]">
            {highlights.map((h, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#d81b6f]" aria-hidden="true" />
                <span>
                  <strong className="font-bold">{h.title}</strong>
                  {h.text ? ` — ${h.text}` : ""}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
