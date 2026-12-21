// Shared types, defaults, event classification rules, and safe formatters for The GenZone Times.

export type NewspaperRole = "auto" | "current" | "archive";

export interface HighlightItem {
  icon?: string;
  title: string;
  text: string;
}

export interface ScheduleItem {
  time: string;
  title: string;
  text?: string;
}

export interface SpeakerItem {
  name: string;
  role: string;
  photo_url?: string;
}

export interface FaqItem {
  question: string;
  answer: string;
}

export interface StoryGalleryItem {
  url: string;
  caption?: string;
  alt?: string;
}

export interface NewspaperEvent {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  full_description?: string | null;
  event_date: string | null;
  event_end_time?: string | null;
  venue: string | null;
  category: string | null;
  accent?: string | null;
  image_url: string | null;
  image_path?: string | null;
  is_published: boolean;
  created_at?: string | null;
  registration_open?: boolean | null;
  registration_deadline?: string | null;
  max_seats?: number | null;
  form_mode?: string | null;
  external_form_url?: string | null;
  google_form_url?: string | null;
  register_button_label?: string | null;
  closed_label?: string | null;
  featured?: boolean | null;
  highlights?: HighlightItem[] | null;
  schedule?: ScheduleItem[] | null;
  entry_fee?: string | null;
  eligibility?: string | null;
  dress_code?: string | null;
  seats_note?: string | null;
  speakers?: SpeakerItem[] | null;
  faqs?: FaqItem[] | null;
  tags?: string[] | null;
  contact_name?: string | null;
  contact_whatsapp?: string | null;
  whatsapp_group_url?: string | null;
  brochure_url?: string | null;
  status_badge_override?: string | null;
  accent_color_hex?: string | null;
  // Phase 2 optional newspaper columns (gracefully absent in Phase 1 / older schemas)
  headline?: string | null;
  kicker?: string | null;
  deck?: string | null;
  story?: string | null;
  byline?: string | null;
  dateline?: string | null;
  pull_quote?: string | null;
  newspaper_role?: NewspaperRole | null;
  archived_at?: string | null;
  story_gallery?: StoryGalleryItem[] | null;
  cover_focal_point?: string | null;
  show_in_archive?: boolean | null;
  // Dev-only sample marker (never set on DB rows)
  __isDevSample?: boolean;
}

export interface NewspaperConfig {
  mastheadTitle: string;
  topLeftBrand: string;
  topLeftCampus: string;
  issueLabel: string;
  dateLine: string;
  autoDate: boolean;
  subRibbon: string;
  mainHeadline: string;
  pastPageLabel: string;
  currentPageLabel: string;
  emptyCurrentHeading: string;
  emptyCurrentBody: string;
  archiveLimitMobile: number;
  registerLabel: string;
  closedLabel: string;
  autoArchive: boolean;
  graceDays: number;
  pastPaperTint: string;
  currentPaperTint: string;
  grainOpacity: number;
  foldOpacity: number;
  archiveContrast: number;
  archiveBrightness: number;
  mastheadFont: "ultra" | "old-standard" | "oswald";
  headlineFont: "oswald" | "ultra" | "old-standard";
  bodyFont: "old-standard" | "space-grotesk";
}

export const DEFAULT_NEWSPAPER_CONFIG: NewspaperConfig = {
  mastheadTitle: "THE GENZONE TIMES",
  topLeftBrand: "GENZONE",
  topLeftCampus: "VIT BHOPAL",
  issueLabel: "VOL. 1 · ISSUE 1",
  dateLine: "NOV 2025",
  autoDate: true,
  subRibbon: "EVENTS · CULTURE · COMMUNITY",
  mainHeadline: "GENZONE EVENT WAS A SUCCESS",
  pastPageLabel: "PAST EVENTS",
  currentPageLabel: "CURRENT EVENT",
  emptyCurrentHeading: "NEXT EDITION COMING SOON",
  emptyCurrentBody:
    "Our newsroom is putting the finishing touches on the upcoming campus event. Watch this column for dates, venue, and registration.",
  archiveLimitMobile: 3,
  registerLabel: "REGISTER NOW",
  closedLabel: "REGISTRATION CLOSED",
  autoArchive: true,
  graceDays: 0,
  pastPaperTint: "#e9e9e6",
  currentPaperTint: "#f2ebdc",
  grainOpacity: 0.22,
  foldOpacity: 0.28,
  archiveContrast: 1.3,
  archiveBrightness: 0.95,
  mastheadFont: "ultra",
  headlineFont: "oswald",
  bodyFont: "old-standard",
};

/** URL-safe slug derived deterministically from title + short id suffix fallback. */
export function slugifyEventTitle(title: string, id?: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  if (base) return base;
  return id ? `event-${id.slice(0, 8)}` : "event";
}

/** Validates that an external link is strictly https:// (or safe http:// for localhost/dev). */
export function safeExternalUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:") return parsed.toString();
    return null;
  } catch {
    return null;
  }
}

export function normalizeEventRow(row: Record<string, unknown>): NewspaperEvent {
  const id = String(row["id"] ?? "");
  const title = String(row["title"] ?? "Untitled Event");
  const rawSlug = typeof row["slug"] === "string" && row["slug"].trim() ? row["slug"].trim() : "";
  const slug = rawSlug || slugifyEventTitle(title, id);

  return {
    id,
    title,
    slug,
    description: typeof row["description"] === "string" ? row["description"] : null,
    full_description:
      typeof row["full_description"] === "string" ? row["full_description"] : null,
    event_date: typeof row["event_date"] === "string" ? row["event_date"] : null,
    event_end_time: typeof row["event_end_time"] === "string" ? row["event_end_time"] : null,
    venue: typeof row["venue"] === "string" ? row["venue"] : null,
    category: typeof row["category"] === "string" ? row["category"] : null,
    accent: typeof row["accent"] === "string" ? row["accent"] : null,
    image_url: typeof row["image_url"] === "string" ? row["image_url"] : null,
    image_path: typeof row["image_path"] === "string" ? row["image_path"] : null,
    is_published: Boolean(row["is_published"] ?? true),
    created_at: typeof row["created_at"] === "string" ? row["created_at"] : null,
    registration_open:
      typeof row["registration_open"] === "boolean" ? row["registration_open"] : true,
    registration_deadline:
      typeof row["registration_deadline"] === "string" ? row["registration_deadline"] : null,
    max_seats: typeof row["max_seats"] === "number" ? row["max_seats"] : null,
    form_mode: typeof row["form_mode"] === "string" ? row["form_mode"] : null,
    external_form_url:
      typeof row["external_form_url"] === "string" ? row["external_form_url"] : null,
    google_form_url: typeof row["google_form_url"] === "string" ? row["google_form_url"] : null,
    register_button_label:
      typeof row["register_button_label"] === "string" ? row["register_button_label"] : null,
    closed_label: typeof row["closed_label"] === "string" ? row["closed_label"] : null,
    featured: typeof row["featured"] === "boolean" ? row["featured"] : false,
    highlights: Array.isArray(row["highlights"]) ? (row["highlights"] as HighlightItem[]) : null,
    schedule: Array.isArray(row["schedule"]) ? (row["schedule"] as ScheduleItem[]) : null,
    entry_fee: typeof row["entry_fee"] === "string" ? row["entry_fee"] : null,
    eligibility: typeof row["eligibility"] === "string" ? row["eligibility"] : null,
    dress_code: typeof row["dress_code"] === "string" ? row["dress_code"] : null,
    seats_note: typeof row["seats_note"] === "string" ? row["seats_note"] : null,
    speakers: Array.isArray(row["speakers"]) ? (row["speakers"] as SpeakerItem[]) : null,
    faqs: Array.isArray(row["faqs"]) ? (row["faqs"] as FaqItem[]) : null,
    tags: Array.isArray(row["tags"]) ? (row["tags"] as string[]) : null,
    contact_name: typeof row["contact_name"] === "string" ? row["contact_name"] : null,
    contact_whatsapp:
      typeof row["contact_whatsapp"] === "string" ? row["contact_whatsapp"] : null,
    whatsapp_group_url:
      typeof row["whatsapp_group_url"] === "string" ? row["whatsapp_group_url"] : null,
    brochure_url: typeof row["brochure_url"] === "string" ? row["brochure_url"] : null,
    status_badge_override:
      typeof row["status_badge_override"] === "string" ? row["status_badge_override"] : null,
    accent_color_hex:
      typeof row["accent_color_hex"] === "string" ? row["accent_color_hex"] : null,
    headline: typeof row["headline"] === "string" ? row["headline"] : null,
    kicker: typeof row["kicker"] === "string" ? row["kicker"] : null,
    deck: typeof row["deck"] === "string" ? row["deck"] : null,
    story: typeof row["story"] === "string" ? row["story"] : null,
    byline: typeof row["byline"] === "string" ? row["byline"] : null,
    dateline: typeof row["dateline"] === "string" ? row["dateline"] : null,
    pull_quote: typeof row["pull_quote"] === "string" ? row["pull_quote"] : null,
    newspaper_role:
      row["newspaper_role"] === "current" ||
      row["newspaper_role"] === "archive" ||
      row["newspaper_role"] === "auto"
        ? row["newspaper_role"]
        : "auto",
    archived_at: typeof row["archived_at"] === "string" ? row["archived_at"] : null,
    story_gallery: Array.isArray(row["story_gallery"])
      ? (row["story_gallery"] as StoryGalleryItem[])
      : null,
    cover_focal_point:
      typeof row["cover_focal_point"] === "string" ? row["cover_focal_point"] : null,
    show_in_archive:
      typeof row["show_in_archive"] === "boolean" ? row["show_in_archive"] : true,
    __isDevSample: Boolean(row["__isDevSample"]),
  };
}

/** Safely parses an ISO date string; returns null if absent or invalid (never NaN / Invalid Date). */
export function parseValidDate(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatShortDate(iso: string | null | undefined): string | null {
  const d = parseValidDate(iso);
  if (!d) return null;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export function formatEventTime(iso: string | null | undefined): string | null {
  const d = parseValidDate(iso);
  if (!d) return null;
  if (d.getHours() === 0 && d.getMinutes() === 0) return null;
  return d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
}

export function formatMastheadDate(iso?: Date): string {
  const d = iso ?? new Date();
  return d.toLocaleDateString("en-US", { month: "short", year: "numeric" }).toUpperCase();
}

/**
 * CURRENT vs PAST CLASSIFICATION RULES:
 * 1. Only published events (`is_published === true`) are ever shown publicly.
 * 2. Admin override (`newspaper_role`) always wins:
 *    - 'current' pins an event as the current right-page event (even if `event_date` is null).
 *    - 'archive' forces an event into the past archive (unless `show_in_archive === false`).
 * 3. Undated events (`event_date === null`) in 'auto' mode are NEVER auto-current.
 *    They appear on the Past page at the END of the list with NO dateline,
 *    unless hidden in admin (`show_in_archive === false`).
 * 4. Dated events in 'auto' mode:
 *    - Effective end = `event_end_time` if valid, else `event_date + 24h`, plus `graceDays * 24h` when `autoArchive` is on.
 *    - Current = nearest future event (earliest start >= now or still ongoing before effective end).
 *    - Past = all other events whose effective end has passed (or all non-selected when `autoArchive` is on),
 *      sorted newest date first, with undated events placed last.
 *    - When `autoArchive` is off, future events remain eligible and past classification relies on explicit 'archive' or past end times.
 */
export function classifyEvents(
  events: readonly NewspaperEvent[],
  options: { autoArchive?: boolean; graceDays?: number; now?: number } = {},
): { current: NewspaperEvent | null; past: NewspaperEvent[] } {
  const now = options.now ?? Date.now();
  const autoArchive = options.autoArchive ?? true;
  const graceMs = Math.max(0, options.graceDays ?? 0) * 86_400_000;

  const published = events.filter((e) => e.is_published);

  // Explicit admin pin as 'current' always wins (even if event_date is null).
  const pinnedCurrent = published
    .filter((e) => e.newspaper_role === "current")
    .sort((a, b) => {
      const ta = parseValidDate(a.event_date)?.getTime() ?? parseValidDate(a.created_at)?.getTime() ?? 0;
      const tb = parseValidDate(b.event_date)?.getTime() ?? parseValidDate(b.created_at)?.getTime() ?? 0;
      return tb - ta;
    });

  let current: NewspaperEvent | null = pinnedCurrent[0] ?? null;

  if (!current) {
    // Auto-select nearest future/ongoing DATED event only (undated events are never auto-current).
    const candidates = published
      .filter((e) => (e.newspaper_role ?? "auto") === "auto")
      .map((e) => {
        const start = parseValidDate(e.event_date);
        if (!start) return null;
        const explicitEnd = parseValidDate(e.event_end_time);
        const endMs = (explicitEnd ? explicitEnd.getTime() : start.getTime() + 86_400_000) + graceMs;
        if (endMs < now && autoArchive) return null;
        return { event: e, startMs: start.getTime() };
      })
      .filter((x): x is { event: NewspaperEvent; startMs: number } => x !== null)
      .sort((a, b) => a.startMs - b.startMs);

    current = candidates[0]?.event ?? null;
  }

  const past = published
    .filter((e) => {
      if (current && e.id === current.id) return false;
      if (e.show_in_archive === false) return false;
      if (e.newspaper_role === "archive") return true;
      const start = parseValidDate(e.event_date);
      if (!start) return true; // Undated events go to past archive (at the end, no dateline).
      if (!autoArchive) {
        const explicitEnd = parseValidDate(e.event_end_time);
        const endMs = explicitEnd ? explicitEnd.getTime() : start.getTime() + 86_400_000;
        return endMs < now;
      }
      return true;
    })
    .sort((a, b) => {
      const da = parseValidDate(a.event_date)?.getTime() ?? null;
      const db = parseValidDate(b.event_date)?.getTime() ?? null;
      // Dated events come first (newest first); undated events always sit at the end.
      if (da !== null && db !== null) return db - da;
      if (da !== null && db === null) return -1;
      if (da === null && db !== null) return 1;
      const ca = parseValidDate(a.created_at)?.getTime() ?? 0;
      const cb = parseValidDate(b.created_at)?.getTime() ?? 0;
      return cb - ca;
    });

  return { current, past };
}

export function getRegistrationState(
  event: NewspaperEvent,
  config: Pick<NewspaperConfig, "registerLabel" | "closedLabel">,
  now = Date.now(),
): {
  isClosed: boolean;
  url: string | null;
  label: string;
} {
  const url = safeExternalUrl(event.google_form_url) ?? safeExternalUrl(event.external_form_url);
  const deadline = parseValidDate(event.registration_deadline);
  const deadlinePassed = deadline !== null && deadline.getTime() < now;
  const badgeClosed = Boolean(
    event.status_badge_override && /closed|sold out|ended/i.test(event.status_badge_override),
  );
  const isClosed = event.registration_open === false || deadlinePassed || badgeClosed;
  const closedText = event.closed_label?.trim() || config.closedLabel || "REGISTRATION CLOSED";
  const openText = event.register_button_label?.trim() || config.registerLabel || "REGISTER NOW";

  return {
    isClosed: isClosed || !url,
    url: isClosed ? null : url,
    label: isClosed ? closedText : url ? openText : closedText,
  };
}

export function resolveNewspaperConfig(siteConfig: Record<string, unknown>): NewspaperConfig {
  const raw = siteConfig["events.newspaper"];
  const obj = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const str = (k: string, fb: string) =>
    typeof obj[k] === "string" && (obj[k] as string).trim() ? (obj[k] as string).trim() : fb;
  const num = (k: string, fb: number, min: number, max: number) => {
    const v = Number(obj[k]);
    return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fb;
  };
  const bool = (k: string, fb: boolean) => (typeof obj[k] === "boolean" ? (obj[k] as boolean) : fb);

  const autoDate = bool("autoDate", DEFAULT_NEWSPAPER_CONFIG.autoDate);
  const explicitDate = str("dateLine", DEFAULT_NEWSPAPER_CONFIG.dateLine);

  return {
    mastheadTitle: str("mastheadTitle", DEFAULT_NEWSPAPER_CONFIG.mastheadTitle),
    topLeftBrand: str("topLeftBrand", DEFAULT_NEWSPAPER_CONFIG.topLeftBrand),
    topLeftCampus: str("topLeftCampus", DEFAULT_NEWSPAPER_CONFIG.topLeftCampus),
    issueLabel: str("issueLabel", DEFAULT_NEWSPAPER_CONFIG.issueLabel),
    dateLine: autoDate ? formatMastheadDate() : explicitDate,
    autoDate,
    subRibbon: str("subRibbon", DEFAULT_NEWSPAPER_CONFIG.subRibbon),
    mainHeadline: str("mainHeadline", DEFAULT_NEWSPAPER_CONFIG.mainHeadline),
    pastPageLabel: str("pastPageLabel", DEFAULT_NEWSPAPER_CONFIG.pastPageLabel),
    currentPageLabel: str("currentPageLabel", DEFAULT_NEWSPAPER_CONFIG.currentPageLabel),
    emptyCurrentHeading: str("emptyCurrentHeading", DEFAULT_NEWSPAPER_CONFIG.emptyCurrentHeading),
    emptyCurrentBody: str("emptyCurrentBody", DEFAULT_NEWSPAPER_CONFIG.emptyCurrentBody),
    archiveLimitMobile: Math.round(
      num("archiveLimitMobile", DEFAULT_NEWSPAPER_CONFIG.archiveLimitMobile, 1, 12),
    ),
    registerLabel: str("registerLabel", DEFAULT_NEWSPAPER_CONFIG.registerLabel),
    closedLabel: str("closedLabel", DEFAULT_NEWSPAPER_CONFIG.closedLabel),
    autoArchive: bool("autoArchive", DEFAULT_NEWSPAPER_CONFIG.autoArchive),
    graceDays: num("graceDays", DEFAULT_NEWSPAPER_CONFIG.graceDays, 0, 14),
    pastPaperTint: str("pastPaperTint", DEFAULT_NEWSPAPER_CONFIG.pastPaperTint),
    currentPaperTint: str("currentPaperTint", DEFAULT_NEWSPAPER_CONFIG.currentPaperTint),
    grainOpacity: num("grainOpacity", DEFAULT_NEWSPAPER_CONFIG.grainOpacity, 0, 0.5),
    foldOpacity: num("foldOpacity", DEFAULT_NEWSPAPER_CONFIG.foldOpacity, 0, 0.6),
    archiveContrast: num("archiveContrast", DEFAULT_NEWSPAPER_CONFIG.archiveContrast, 1, 1.8),
    archiveBrightness: num("archiveBrightness", DEFAULT_NEWSPAPER_CONFIG.archiveBrightness, 0.7, 1.2),
    mastheadFont:
      obj["mastheadFont"] === "old-standard" || obj["mastheadFont"] === "oswald"
        ? obj["mastheadFont"]
        : "ultra",
    headlineFont:
      obj["headlineFont"] === "ultra" || obj["headlineFont"] === "old-standard"
        ? obj["headlineFont"]
        : "oswald",
    bodyFont: obj["bodyFont"] === "space-grotesk" ? "space-grotesk" : "old-standard",
  };
}

/** Splits story/description safely into plain paragraphs (zero dangerouslySetInnerHTML risk). */
export function splitStoryParagraphs(text: string | null | undefined): string[] {
  if (!text) return [];
  return text
    .split(/\n{2,}|\r\n\r\n/)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

/** Generates a downloadable RFC 5545 .ics data URI when event_date is valid. */
export function buildIcsHref(event: NewspaperEvent): string | null {
  const start = parseValidDate(event.event_date);
  if (!start) return null;
  const end = parseValidDate(event.event_end_time) ?? new Date(start.getTime() + 7_200_000);
  const stamp = parseValidDate(event.created_at) ?? start;
  const fmt = (d: Date) =>
    d
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d{3}/, "");
  const esc = (s: string) => s.replace(/([,;\\])/g, "\\$1").replace(/\n/g, "\\n");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//GenZone VIT Bhopal//The GenZone Times//EN",
    "BEGIN:VEVENT",
    `UID:${event.id}@genzone-times`,
    `DTSTAMP:${fmt(stamp)}`,
    `DTSTART:${fmt(start)}`,
    `DTEND:${fmt(end)}`,
    `SUMMARY:${esc(event.title)}`,
    event.venue ? `LOCATION:${esc(event.venue)}` : "",
    event.description ? `DESCRIPTION:${esc(event.description.slice(0, 400))}` : "",
    "END:VEVENT",
    "END:VCALENDAR",
  ]
    .filter(Boolean)
    .join("\r\n");
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(lines)}`;
}

export function fontFamilyFor(key: string): string {
  if (key === "ultra") return "'Ultra', Georgia, serif";
  if (key === "oswald") return "'Oswald', 'Arial Narrow', sans-serif";
  if (key === "space-grotesk") return "'Space Grotesk', system-ui, sans-serif";
  return "'Old Standard TT', Georgia, 'Times New Roman', serif";
}
