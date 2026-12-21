/**
 * DEV-ONLY SAMPLE EVENTS FOR PHASE 1 PREVIEW.
 * Imported dynamically ONLY inside `if (import.meta.env.DEV)` so production builds
 * tree-shake this entire module out of `dist` / `.output`.
 * Delete this file before final production deployment if desired.
 */
import type { NewspaperEvent } from "./types";

const futureDay = new Date(Date.now() + 18 * 86_400_000);
futureDay.setHours(18, 0, 0, 0);
const futureDate = futureDay.toISOString();
const futureEnd = new Date(futureDay.getTime() + 3.5 * 3_600_000).toISOString();
const past1 = new Date(Date.now() - 32 * 86_400_000).toISOString();
const past2 = new Date(Date.now() - 78 * 86_400_000).toISOString();
const past3 = new Date(Date.now() - 124 * 86_400_000).toISOString();

export const DEV_SAMPLE_EVENTS: NewspaperEvent[] = [
  {
    id: "dev-sample-current",
    title: "[TEST] Flex The Beat",
    slug: "test-flex-the-beat",
    headline: "[TEST] FLEX THE BEAT IGNITES VIT BHOPAL!",
    kicker: "[TEST] GENZONE PRESENTS",
    deck: "Get ready to groove, move and feel the beat! A campus music and dance showcase bringing students together for one loud evening.",
    description:
      "A high-energy campus showcase bringing dancers, musicians, and creators onto one stage at VIT Bhopal.",
    full_description:
      "From solo freestyles to crew choreography and live sets, Flex The Beat turns the campus courtyard into an open creative stage.\n\nBring your crew, cheer from the front row, or register to perform in front of the whole campus community.",
    event_date: futureDate,
    event_end_time: futureEnd,
    venue: "VIT Bhopal Auditorium",
    category: "Showcase",
    accent: "pink",
    image_url: "/scene2/tv-fluid-bg.jpg",
    is_published: true,
    registration_open: true,
    registration_deadline: new Date(Date.now() + 14 * 86_400_000).toISOString(),
    google_form_url: "https://forms.google.com/",
    register_button_label: "REGISTER NOW",
    closed_label: "REGISTRATION CLOSED",
    eligibility: "All VIT Bhopal students",
    entry_fee: "Free",
    highlights: [
      { title: "Live Crew Battles", text: "Open-floor showcase rounds across styles." },
      { title: "DJ & Acoustic Sets", text: "Back-to-back campus sound sets." },
      { title: "Creator Pit", text: "Reels, stills, and backstage coverage." },
      { title: "Crowd Picks", text: "Audience voting for standout moments." },
    ],
    schedule: [
      { time: "5:00 PM", title: "Doors & Check-in", text: "Wristbands and soundcheck." },
      { time: "6:00 PM", title: "Opening Sets", text: "Live vocal and acoustic openers." },
      { time: "7:15 PM", title: "Crew Showcase", text: "Main-stage dance & freestyle rounds." },
      { time: "8:30 PM", title: "Finale & Jam", text: "Closing set with full crowd." },
    ],
    speakers: [
      { name: "GenZone Stage Crew", role: "Production & Sound" },
      { name: "Campus Dance Collective", role: "Guest Performers" },
    ],
    faqs: [
      { question: "Can anyone attend?", answer: "Yes, all VIT Bhopal students can register free." },
      { question: "Do teams register together?", answer: "One registration per team via the form." },
    ],
    contact_name: "GenZone Desk",
    newspaper_role: "auto",
    show_in_archive: true,
    __isDevSample: true,
  },
  {
    id: "dev-sample-past-1",
    title: "[TEST] Midnight Design Jam",
    slug: "test-midnight-design-jam",
    headline: "[TEST] MIDNIGHT DESIGN JAM PACKS THE STUDIO",
    kicker: "[TEST] ARCHIVE EDITION",
    deck: "Six hours of posters, type experiments, and rapid zine printing by student designers and filmmakers.",
    description:
      "Student designers teamed up with coders and filmmakers to ship original posters, motion loops, and zines in one evening.",
    story:
      "When the tables cleared at 7 PM, teams received a single three-word prompt and a stack of newsprint sheets. Within minutes, sketchbooks spilled across the studio floor as illustrators traded markers with front-end builders.\n\nBy midnight, fourteen complete poster series and animated teasers were pinned across the corridor wall for an open critique. Every piece stayed rooted in tactile craft: bold silhouettes, tight grids, and honest campus stories.\n\nOrganizers noted it was the first sprint where freshmen outnumbered seniors two-to-one, proving the club's open studio format keeps pulling new makers through the door.",
    byline: "By GenZone Editorial Desk",
    pull_quote: "Fourteen poster series pinned wall-to-wall before the last train home.",
    event_date: past1,
    venue: "Academic Block Studio 204",
    category: "Workshop",
    accent: "cyan",
    image_url: "/scene2/tv-studio-bg.jpg",
    is_published: true,
    registration_open: false,
    newspaper_role: "archive",
    show_in_archive: true,
    __isDevSample: true,
  },
  {
    id: "dev-sample-past-2",
    title: "[TEST] Code & Chaos Sprint",
    slug: "test-code-and-chaos-sprint",
    headline: "[TEST] CODE & CHAOS SPRINT SHIPS NINE DEMOS",
    kicker: "[TEST] ARCHIVE EDITION",
    deck: "A fast-paced weekend buildathon turning scribbled whiteboard pitches into live browser demos.",
    description:
      "Nine student squads pitched, built, and demoed playable web toys and campus tools in under eight hours.",
    story:
      "No slide decks allowed — only working URLs on the big screen. Teams rotated through quick mentor huddles before locking their repositories and stepping up for three-minute live demos.\n\nProjects spanned campus mess-menu visualizers, audio-reactive shaders, and collaborative whiteboard notebooks built strictly with open web tools.",
    byline: "By Tech Beat Reporter",
    event_date: past2,
    venue: "Innovation Lab",
    category: "Hackathon",
    accent: "yellow",
    image_url: "/scene2/tv-fluid-bg.jpg",
    is_published: true,
    registration_open: false,
    newspaper_role: "archive",
    show_in_archive: true,
    __isDevSample: true,
  },
  {
    id: "dev-sample-past-3",
    title: "[TEST] Frame By Frame Showcase",
    slug: "test-frame-by-frame-showcase",
    headline: "[TEST] CAMPUS SHORT FILM NIGHT DRAWS A FULL HOUSE",
    kicker: "[TEST] ARCHIVE EDITION",
    deck: "Student filmmakers screened seven micro-shorts shot entirely around campus hostels and rooftops.",
    description:
      "An evening screening of seven micro-shorts followed by an unscripted director Q&A under the lights.",
    story:
      "Armed with phones, borrowed lenses, and improvised bounce cards, seven teams proved that tight pacing beats expensive rigs every time. The crowd stayed past closing for an open talk on sound design and editing rhythm.",
    byline: "By Culture Desk",
    event_date: past3,
    venue: "Open Air Theatre",
    category: "Showcase",
    accent: "pink",
    image_url: "/scene2/tv-studio-bg.jpg",
    is_published: true,
    registration_open: false,
    newspaper_role: "archive",
    show_in_archive: true,
    __isDevSample: true,
  },
];
