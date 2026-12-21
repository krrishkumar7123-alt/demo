import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  ChevronDown,
  Clock,
  Download,
  ExternalLink,
  MapPin,
  MessageCircle,
  Share2,
  Ticket,
  Users,
} from "lucide-react";
import { useState, type CSSProperties } from "react";
import { supabase } from "@/lib/supabase";
import {
  buildIcsHref,
  classifyEvents,
  fontFamilyFor,
  formatEventTime,
  formatShortDate,
  getRegistrationState,
  normalizeEventRow,
  resolveNewspaperConfig,
  safeExternalUrl,
  splitStoryParagraphs,
  type NewspaperConfig,
  type NewspaperEvent,
} from "@/components/newspaper/types";
import "@/components/newspaper/newspaper.css";

async function loadEventBySlug(slug: string): Promise<{
  event: NewspaperEvent;
  isPast: boolean;
  config: NewspaperConfig;
}> {
  let rows: Record<string, unknown>[] = [];
  let rawNewspaperCfg: unknown = undefined;
  try {
    const [eventsRes, cfgRes] = await Promise.all([
      supabase.from("events").select("*").eq("is_published", true),
      supabase
        .from("site_config")
        .select("value")
        .eq("key", "events.newspaper")
        .eq("status", "published")
        .maybeSingle(),
    ]);
    if (!eventsRes.error && Array.isArray(eventsRes.data)) {
      rows = eventsRes.data as Record<string, unknown>[];
    }
    if (!cfgRes.error && cfgRes.data && "value" in cfgRes.data) {
      rawNewspaperCfg = (cfgRes.data as { value?: unknown }).value;
    }
  } catch {
    rows = [];
  }

  const config = resolveNewspaperConfig(
    rawNewspaperCfg ? { "events.newspaper": rawNewspaperCfg } : {},
  );

  const normalized = rows.map((r) => normalizeEventRow(r));
  let matched = normalized.find((e) => e.slug === slug || e.id === slug) ?? null;

  // Dev-only sample support so clicking a [TEST] current event during Phase 1 preview works too
  if (!matched && import.meta.env.DEV) {
    const { DEV_SAMPLE_EVENTS } = await import("@/components/newspaper/devSamples");
    matched = DEV_SAMPLE_EVENTS.find((e) => e.slug === slug || e.id === slug) ?? null;
  }

  if (!matched || !matched.is_published) {
    throw notFound();
  }

  const pool = matched.__isDevSample ? [matched] : normalized;
  const { current } = classifyEvents(pool, {
    autoArchive: config.autoArchive,
    graceDays: config.graceDays,
  });

  const isPast = !current || current.id !== matched.id;
  return { event: matched, isPast, config };
}

export const Route = createFileRoute("/events/$slug")({
  loader: async ({ params }) => loadEventBySlug(params.slug),
  head: ({ loaderData }) => {
    const ev = loaderData?.event;
    if (!ev) {
      return {
        meta: [{ title: "Edition Not Found — The GenZone Times" }],
      };
    }
    const title = `${ev.headline || ev.title} — The GenZone Times`;
    const description =
      ev.deck || ev.description || `Event coverage and details for ${ev.title} by GenZone.`;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        ...(ev.image_url ? [{ property: "og:image", content: ev.image_url }] : []),
      ],
    };
  },
  notFoundComponent: () => (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#0b0b0d] px-4 py-16 text-center">
      <div className="gz-news-sheet max-w-lg p-8">
        <p className="font-mono text-xs font-bold uppercase tracking-[0.2em] text-[#444]">
          The GenZone Times · 404
        </p>
        <h1
          className="mt-2 text-4xl font-bold uppercase text-[#111111]"
          style={{ fontFamily: fontFamilyFor("oswald") }}
        >
          Edition Not Found
        </h1>
        <p className="mt-3 text-sm text-[#333333]">
          This event page does not exist or has not been published yet.
        </p>
        <Link
          to="/"
          hash="events"
          className="gz-news-cta mt-6 inline-flex w-auto px-6"
        >
          <ArrowLeft size={15} /> Back to The GenZone Times
        </Link>
      </div>
    </div>
  ),
  component: EventDetailPage,
});

function EventDetailPage() {
  const { event, isPast, config } = Route.useLoaderData();
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);

  const reg = getRegistrationState(event, config);
  const dateLabel = formatShortDate(event.event_date);
  const timeLabel = formatEventTime(event.event_date);
  const icsHref = buildIcsHref(event);
  const brochureUrl = safeExternalUrl(event.brochure_url);
  const whatsappGroupUrl = safeExternalUrl(event.whatsapp_group_url);
  const contactWa = event.contact_whatsapp
    ? safeExternalUrl(event.contact_whatsapp) ||
      `https://wa.me/${event.contact_whatsapp.replace(/\D/g, "")}`
    : null;
  const mapHref = event.venue
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(event.venue)}`
    : null;

  const paragraphs = splitStoryParagraphs(
    isPast
      ? event.story || event.full_description || event.deck || event.description
      : event.full_description || event.story || event.deck || event.description,
  );

  const highlights = Array.isArray(event.highlights) ? event.highlights : [];
  const schedule = Array.isArray(event.schedule) ? event.schedule : [];
  const speakers = Array.isArray(event.speakers) ? event.speakers : [];
  const faqs = Array.isArray(event.faqs) ? event.faqs : [];

  const handleShare = async () => {
    try {
      const url = window.location.href;
      if (navigator.share) {
        await navigator.share({ title: event.title, url });
      } else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      // Ignore canceled share sheets
    }
  };

  return (
    <div
      className={`min-h-screen bg-[#0b0b0d] px-3 py-8 sm:px-6 sm:py-12 ${
        isPast ? "gz-event-page-mono" : "gz-event-page-color"
      }`}
    >
      <div
        className="gz-news-sheet mx-auto max-w-5xl"
        style={
          {
            backgroundColor: isPast ? config.pastPaperTint : config.currentPaperTint,
            fontFamily: fontFamilyFor(config.bodyFont),
            "--gz-grain-opacity": String(config.grainOpacity),
            "--gz-fold-opacity": String(config.foldOpacity),
            "--gz-archive-contrast": String(config.archiveContrast),
            "--gz-archive-brightness": String(config.archiveBrightness),
          } as CSSProperties
        }
      >
        <div className="gz-news-creases" aria-hidden="true" />
        <div className="gz-news-inner space-y-6">
          {/* Top navigation bar */}
          <div className="gz-news-topstrip">
            <Link
              to="/"
              hash="events"
              className="inline-flex items-center gap-1.5 underline-offset-2 hover:underline"
            >
              <ArrowLeft size={14} aria-hidden="true" />
              Back to The GenZone Times
            </Link>
            <div className="flex items-center gap-2">
              {import.meta.env.DEV && event.__isDevSample && (
                <span className={isPast ? "gz-news-test-badge-bw" : "gz-news-test-badge-color"}>
                  [TEST]
                </span>
              )}
              <span>{isPast ? "ARCHIVE EDITION" : "CURRENT EDITION"}</span>
            </div>
          </div>

          {/* Event Headline */}
          <header className="border-b-2 border-[#161616] pb-4">
            {(event.kicker || event.category) && (
              <p
                className={`mb-1 font-mono text-[11px] font-bold uppercase tracking-[0.18em] ${
                  isPast ? "text-[#333333]" : "text-[#b01560]"
                }`}
              >
                {event.kicker || event.category}
              </p>
            )}
            <h1
              className="text-[clamp(2rem,5vw,3.8rem)] font-bold uppercase leading-[1.03] tracking-tight text-[#111111]"
              style={{ fontFamily: fontFamilyFor(config.headlineFont) }}
            >
              {event.headline || event.title}
            </h1>
            {(event.deck || event.description) && (
              <p className="mt-2.5 max-w-3xl text-lg italic leading-snug text-[#262626]">
                {event.deck || event.description}
              </p>
            )}
          </header>

          {/* Hero poster + Ruled Event Info Box */}
          <div className="grid gap-6 md:grid-cols-[minmax(0,1.65fr)_minmax(240px,1fr)]">
            {event.image_url && (
              <div className="overflow-hidden border-2 border-[#161616] bg-[#161616]">
                <img
                  src={event.image_url}
                  alt={event.title}
                  width={1000}
                  height={650}
                  style={{ objectPosition: event.cover_focal_point || "50% 50%" }}
                  className="gz-event-hero-img max-h-[500px] w-full object-cover"
                />
              </div>
            )}

            <aside className="flex flex-col justify-between gap-4 border-[1.5px] border-[#181818] bg-black/[0.03] p-4">
              <dl className="gz-news-meta-list text-sm">
                <div className="gz-news-meta-row">
                  <Calendar size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                  <div>
                    <dt className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#4b4b4b]">
                      Date
                    </dt>
                    <dd className="font-bold">{dateLabel ?? "Date TBA"}</dd>
                  </div>
                </div>
                {timeLabel && (
                  <div className="gz-news-meta-row">
                    <Clock size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                    <div>
                      <dt className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#4b4b4b]">
                        Time
                      </dt>
                      <dd className="font-bold">{timeLabel}</dd>
                    </div>
                  </div>
                )}
                <div className="gz-news-meta-row">
                  <MapPin size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                  <div>
                    <dt className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#4b4b4b]">
                      Venue
                    </dt>
                    <dd className="font-bold">
                      {event.venue || "VIT Bhopal"}
                      {mapHref && (
                        <a
                          href={mapHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ml-2 font-mono text-[10px] uppercase underline"
                        >
                          Map ↗
                        </a>
                      )}
                    </dd>
                  </div>
                </div>
                <div className="gz-news-meta-row">
                  <Users size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                  <div>
                    <dt className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#4b4b4b]">
                      Eligibility
                    </dt>
                    <dd className="font-bold">{event.eligibility || "All"}</dd>
                  </div>
                </div>
                {event.entry_fee && (
                  <div className="gz-news-meta-row">
                    <Ticket size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
                    <div>
                      <dt className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#4b4b4b]">
                        Fee
                      </dt>
                      <dd className="font-bold">{event.entry_fee}</dd>
                    </div>
                  </div>
                )}
              </dl>

              <div className="space-y-2.5">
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
                  >
                    <span>{reg.label}</span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </a>
                )}

                <div className="flex flex-wrap gap-2">
                  {icsHref && (
                    <a
                      href={icsHref}
                      download={`${event.slug}.ics`}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 border border-[#1a1a1a] px-3 py-1.5 font-mono text-[11px] font-bold uppercase hover:bg-[#141414] hover:text-[#f2f2ef]"
                    >
                      <Download size={13} /> .ICS
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={handleShare}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 border border-[#1a1a1a] px-3 py-1.5 font-mono text-[11px] font-bold uppercase hover:bg-[#141414] hover:text-[#f2f2ef]"
                  >
                    {copied ? <Check size={13} /> : <Share2 size={13} />}
                    {copied ? "Copied" : "Share"}
                  </button>
                </div>
              </div>
            </aside>
          </div>

          {/* Story / Description body */}
          {paragraphs.length > 0 && (
            <section className="border-t-2 border-[#161616] pt-5">
              <div className="gz-news-article-body space-y-3">
                {paragraphs.map((p, i) => (
                  <p key={i} className={i === 0 ? "gz-news-dropcap" : ""}>
                    {p}
                  </p>
                ))}
              </div>
            </section>
          )}

          {/* Highlights */}
          {highlights.length > 0 && (
            <section className="border-t-2 border-[#161616] pt-5">
              <h2
                className="mb-3 text-2xl font-bold uppercase"
                style={{ fontFamily: fontFamilyFor("oswald") }}
              >
                Highlights
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {highlights.map((h, i) => (
                  <div key={i} className="border border-[#262626] bg-black/[0.03] p-3">
                    <h3 className="font-bold text-[#111111]">{h.title}</h3>
                    {h.text && <p className="mt-1 text-sm text-[#2c2c2c]">{h.text}</p>}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Schedule */}
          {schedule.length > 0 && (
            <section className="border-t-2 border-[#161616] pt-5">
              <h2
                className="mb-3 text-2xl font-bold uppercase"
                style={{ fontFamily: fontFamilyFor("oswald") }}
              >
                Schedule
              </h2>
              <div className="divide-y divide-[#262626]/40 border-y border-[#181818]">
                {schedule.map((s, i) => (
                  <div key={i} className="grid gap-1 py-2.5 sm:grid-cols-[120px_1fr] sm:gap-4">
                    <span className="font-mono text-xs font-bold uppercase text-[#333333]">
                      {s.time}
                    </span>
                    <div>
                      <p className="font-bold text-[#111111]">{s.title}</p>
                      {s.text && <p className="text-sm text-[#2d2d2d]">{s.text}</p>}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Speakers */}
          {speakers.length > 0 && (
            <section className="border-t-2 border-[#161616] pt-5">
              <h2
                className="mb-3 text-2xl font-bold uppercase"
                style={{ fontFamily: fontFamilyFor("oswald") }}
              >
                Speakers &amp; Hosts
              </h2>
              <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
                {speakers.map((sp, i) => (
                  <div key={i} className="flex items-center gap-3 border border-[#262626] p-3">
                    {sp.photo_url && (
                      <img
                        src={sp.photo_url}
                        alt={sp.name}
                        loading="lazy"
                        className={`h-12 w-12 rounded-full border border-[#1a1a1a] object-cover ${
                          isPast ? "gz-news-mono-img" : ""
                        }`}
                      />
                    )}
                    <div>
                      <p className="font-bold text-[#111111]">{sp.name}</p>
                      <p className="font-mono text-[11px] uppercase text-[#444444]">{sp.role}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Resources & Contact */}
          {(brochureUrl || whatsappGroupUrl || event.contact_name || contactWa) && (
            <section className="flex flex-wrap items-center gap-3 border-t-2 border-[#161616] pt-5">
              {whatsappGroupUrl && (
                <a
                  href={whatsappGroupUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 border-[1.5px] border-[#141414] px-4 py-2 font-mono text-xs font-bold uppercase hover:bg-[#141414] hover:text-[#f2f2ef]"
                >
                  <MessageCircle size={14} /> WhatsApp Group <ExternalLink size={12} />
                </a>
              )}
              {brochureUrl && (
                <a
                  href={brochureUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 border-[1.5px] border-[#141414] px-4 py-2 font-mono text-xs font-bold uppercase hover:bg-[#141414] hover:text-[#f2f2ef]"
                >
                  <Download size={14} /> Brochure <ExternalLink size={12} />
                </a>
              )}
              {(event.contact_name || contactWa) && (
                <div className="font-mono text-xs text-[#242424]">
                  Contact: <strong>{event.contact_name || "Event Desk"}</strong>
                  {contactWa && (
                    <a
                      href={contactWa}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ml-2 underline"
                    >
                      WhatsApp ↗
                    </a>
                  )}
                </div>
              )}
            </section>
          )}

          {/* FAQs */}
          {faqs.length > 0 && (
            <section className="border-t-2 border-[#161616] pt-5">
              <h2
                className="mb-3 text-2xl font-bold uppercase"
                style={{ fontFamily: fontFamilyFor("oswald") }}
              >
                Frequently Asked Questions
              </h2>
              <div className="divide-y divide-[#262626]/40 border-y border-[#181818]">
                {faqs.map((faq, i) => (
                  <div key={i}>
                    <button
                      type="button"
                      onClick={() => setOpenFaq(openFaq === i ? null : i)}
                      className="flex w-full items-center justify-between py-3 text-left font-bold text-[#111111]"
                    >
                      <span>{faq.question}</span>
                      <ChevronDown
                        size={16}
                        className={`shrink-0 transition-transform ${openFaq === i ? "rotate-180" : ""}`}
                      />
                    </button>
                    {openFaq === i && (
                      <p className="pb-3 text-sm leading-relaxed text-[#2c2c2c]">{faq.answer}</p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
