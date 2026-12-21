import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from "motion/react";
import {
  ArrowUpRight,
  BatteryFull,
  Camera,
  ChevronLeft,
  Image as ImageIcon,
  Mic,
  Phone,
  Plus,
  Signal,
  Smile,
  Video,
  Wifi,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useSiteConfig } from "@/lib/config-context";
import { useOptionalScroll3D } from "@/components/genzone/Scroll3D";
import {
  DEFAULT_SCENE2_CARDS,
  DEFAULT_SCENE2_PROFILE,
  DEFAULT_SCENE2_TURNS,
  PHONE_SCREEN_RECT,
  type ChatTurnKind,
  type Scene2ChatTurn,
  type Scene2InfoCard,
} from "./constants";
import "./scene2.css";

const FALLBACK_LOGO = "/favicon.png";
const FAST_TURN_THRESHOLDS = [0.0, 0.08, 0.17, 0.26, 0.35, 0.43, 0.58, 0.7];

function compactTurnThreshold(idx: number, total: number): number {
  if (total === FAST_TURN_THRESHOLDS.length) {
    return FAST_TURN_THRESHOLDS[idx] ?? 0;
  }
  if (total <= 1) return 0;
  return Number(((idx / (total - 1)) * 0.7).toFixed(3));
}

function PhoneInfoCards({
  cards,
  openIds,
  onToggle,
}: {
  cards: readonly Scene2InfoCard[];
  openIds: Set<string>;
  onToggle: (id: string) => void;
}) {
  return (
    <div className="flex w-full flex-col gap-1.5" data-scene2-cards="true">
      {cards.map((card) => {
        const isOpen = openIds.has(card.id);
        const panelId = `s2-card-panel-${card.id}`;
        return (
          <div key={card.id} className="s2-info-card rounded-2xl">
            <button
              type="button"
              aria-expanded={isOpen}
              aria-controls={panelId}
              onClick={() => onToggle(card.id)}
              className="flex w-full flex-col rounded-2xl px-3.5 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-300"
            >
              <div className="flex w-full items-center gap-2">
                <span className="shrink-0 font-mono text-[11px] font-semibold tracking-wider text-purple-200/90">
                  {card.number}
                </span>
                <span className="flex-1 text-center font-sans text-[12.5px] font-bold leading-tight text-white">
                  {card.title}
                </span>
                <Plus
                  size={15}
                  className={`shrink-0 text-purple-200 transition-transform duration-200 ${isOpen ? "rotate-45" : ""}`}
                  aria-hidden="true"
                />
              </div>

              <p className="mt-0.5 pl-0.5 font-sans text-[11px] leading-snug text-white/82">
                {card.teaser}
              </p>

              <span className="mt-0.5 inline-flex items-center gap-1 pl-0.5 font-sans text-[11px] font-semibold text-purple-200">
                {isOpen ? "Read less" : "Read more"}
                {!isOpen && (
                  <span className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-[3px] bg-sky-500 text-white">
                    <ArrowUpRight size={10} strokeWidth={2.75} aria-hidden="true" />
                  </span>
                )}
              </span>
            </button>

            <div id={panelId} className="s2-card-expand" data-open={isOpen ? "true" : "false"}>
              <div>
                <p className="border-t border-white/10 px-3.5 pb-3 pt-2 font-sans text-[11.5px] leading-relaxed text-white/90">
                  {card.body}
                </p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function ChatBubble({ turn, reduce }: { turn: Scene2ChatTurn; reduce: boolean }) {
  if (turn.kind === "separator") {
    return (
      <motion.div
        initial={reduce ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        className="my-1.5 flex items-center justify-center"
        data-scene2-turn={turn.id}
      >
        <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-white/92 drop-shadow-[0_1px_6px_rgba(0,0,0,0.45)]">
          {turn.text}
        </span>
      </motion.div>
    );
  }

  const isOut = turn.kind === "out";
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: isOut ? 22 : 10, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      className={`flex flex-col ${isOut ? "items-end" : "items-start"}`}
      data-scene2-turn={turn.id}
      data-scene2-side={turn.kind}
    >
      <div
        className={
          isOut
            ? "max-w-[88%] rounded-[18px] rounded-br-[6px] bg-gradient-to-br from-[#7c3aed] to-[#6d28d9] px-3.5 py-2 font-sans text-[12px] leading-snug text-white shadow-[0_4px_12px_rgba(76,29,149,0.34)]"
            : "max-w-[88%] rounded-[18px] rounded-bl-[6px] bg-[#2a152c]/94 px-3.5 py-2 font-sans text-[12px] leading-snug text-white shadow-[0_4px_12px_rgba(20,5,25,0.28)]"
        }
      >
        {turn.text}
      </div>
      {isOut && turn.seenLabel && (
        <span className="mt-0.5 pr-1 font-sans text-[10px] font-medium text-white/70">Seen</span>
      )}
    </motion.div>
  );
}

export function PhoneChatStage({
  className,
}: {
  className?: string;
}) {
  const reduce = Boolean(useReducedMotion());
  const scroll3d = useOptionalScroll3D();
  const trackRef = useRef<HTMLDivElement>(null);
  const chatScrollRef = useRef<HTMLDivElement>(null);
  const [localMobile, setLocalMobile] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const sync = () => setLocalMobile(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  const isMobile = scroll3d ? scroll3d.isMobile : localMobile;

  const siteConf = useSiteConfig();
  const siteId = (siteConf["site_identity"] as Record<string, unknown> | undefined) ?? {};
  const rawLogo = siteId["logo_url"];
  const logoUrl =
    (typeof rawLogo === "string" && rawLogo.trim()) ||
    (typeof siteConf["logo_url"] === "string" && (siteConf["logo_url"] as string).trim()) ||
    FALLBACK_LOGO;

  const strSetting = (key: string, fallback: string) => {
    const val = siteConf[key];
    return typeof val === "string" && val.trim().length > 0 ? val.trim() : fallback;
  };
  const profileName = strSetting("scene2_profile_name", DEFAULT_SCENE2_PROFILE.name);
  const profileStatus = strSetting("scene2_profile_status", DEFAULT_SCENE2_PROFILE.status);
  const timestampLabel = strSetting("scene2_timestamp_label", DEFAULT_SCENE2_PROFILE.timestampLabel);
  const inputPlaceholder = strSetting(
    "scene2_input_placeholder",
    DEFAULT_SCENE2_PROFILE.inputPlaceholder,
  );

  const [turns, setTurns] = useState<readonly Scene2ChatTurn[]>(DEFAULT_SCENE2_TURNS);
  const [cards, setCards] = useState<readonly Scene2InfoCard[]>(DEFAULT_SCENE2_CARDS);

  useEffect(() => {
    let mounted = true;
    async function loadPhoneContent() {
      try {
        const [turnsRes, cardsRes] = await Promise.all([
          supabase
            .from("scene2_chat_turns")
            .select("id, sort_order, kind, text, seen_label, threshold, pre_delay_ms, typing_ms, is_visible, created_at")
            .eq("is_visible", true)
            .order("sort_order", { ascending: true })
            .order("created_at", { ascending: true })
            .limit(40),
          supabase
            .from("scene2_info_cards")
            .select("id, sort_order, card_number, title, teaser, body, is_visible, created_at")
            .eq("is_visible", true)
            .order("sort_order", { ascending: true })
            .order("created_at", { ascending: true })
            .limit(12),
        ]);

        if (!mounted) return;

        if (!turnsRes.error && Array.isArray(turnsRes.data) && turnsRes.data.length > 0) {
          const total = turnsRes.data.length;
          const mappedTurns: Scene2ChatTurn[] = turnsRes.data.map((row, idx) => ({
            id: String(row.id),
            step: idx + 1,
            // Compress DB thresholds into 0.00..0.70 so messages appear quickly with little scrolling
            threshold: compactTurnThreshold(idx, total),
            kind: (row.kind as ChatTurnKind) || "in",
            ...(typeof row.text === "string" ? { text: row.text } : {}),
            seenLabel: Boolean(row.seen_label),
            preDelayMs: idx === 0 ? 0 : Math.min(140, Number(row.pre_delay_ms) || 120),
            typingMs: Math.min(360, Number(row.typing_ms) || 320),
          }));
          setTurns(mappedTurns);
        }

        if (!cardsRes.error && Array.isArray(cardsRes.data) && cardsRes.data.length > 0) {
          const mappedCards: Scene2InfoCard[] = cardsRes.data.map((row) => ({
            id: String(row.id),
            number: String(row.card_number || "01"),
            title: String(row.title || ""),
            teaser: String(row.teaser || ""),
            body: String(row.body || ""),
            draft: true,
          }));
          setCards(mappedCards);
        }
      } catch {
        // Keep built-in defaults quietly when DB tables are missing or unreachable
      }
    }
    loadPhoneContent();
    return () => {
      mounted = false;
    };
  }, []);

  const [avatarError, setAvatarError] = useState(false);
  const [openCardIds, setOpenCardIds] = useState<Set<string>>(() => new Set());
  const [shownStep, setShownStep] = useState(reduce ? turns.length : 0);
  const [targetStep, setTargetStep] = useState(reduce ? turns.length : 0);
  const [isTyping, setIsTyping] = useState(false);

  useEffect(() => {
    if (reduce) {
      setShownStep(turns.length);
      setTargetStep(turns.length);
    }
  }, [reduce, turns.length]);

  const queueBusyRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const targetStepRef = useRef(targetStep);
  const shownStepRef = useRef(shownStep);
  targetStepRef.current = targetStep;
  shownStepRef.current = shownStep;

  // Scroll-driven entrance (0→0.08) + smooth phone-to-TV exit (0.86→1.0); skip 3D rotateX on mobile
  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ["start start", "end end"],
  });

  const phoneScale = useTransform(
    scrollYProgress,
    [0, 0.08, 0.9, 1],
    isMobile ? [0.95, 1, 1, 0.95] : [0.88, 1, 1, 0.9],
  );
  const phoneRotateX = useTransform(
    scrollYProgress,
    [0, 0.08, 0.9, 1],
    isMobile ? [0, 0, 0, 0] : [6, 0, 0, 0],
  );
  const phoneY = useTransform(
    scrollYProgress,
    [0, 0.08, 0.9, 1],
    isMobile ? [24, 0, 0, -24] : [48, 0, 0, -32],
  );
  // Keep phone visible through unpin so it scrolls naturally upward into the TV with zero black void
  const phoneOpacity = useTransform(scrollYProgress, [0, 0.06, 0.92, 1], [0.95, 1, 1, 0.72]);
  const stageGlowOpacity = useTransform(scrollYProgress, [0, 0.9, 1], [1, 1, 0.55]);
  const [phoneInteractive, setPhoneInteractive] = useState(true);

  const clearQueueTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    queueBusyRef.current = false;
  }, []);

  // Process enqueued turns sequentially (snappy pacing so messages follow scroll immediately)
  useEffect(() => {
    if (reduce) return;
    if (shownStep >= targetStep || queueBusyRef.current) return;

    const nextTurn = turns[shownStep];
    if (!nextTurn) return;

    const backlog = targetStep - shownStep;
    const fastPlay = backlog > 1;
    const rawWait =
      nextTurn.kind === "in"
        ? fastPlay
          ? 80
          : Math.min(360, nextTurn.typingMs ?? 320)
        : fastPlay
          ? 60
          : Math.min(140, nextTurn.preDelayMs ?? 120);

    // Show turn 1 instantaneously with zero timer delay so the phone never opens blank
    if (rawWait <= 0 && nextTurn.kind !== "in") {
      setIsTyping(false);
      setShownStep((prev) => Math.max(prev, nextTurn.step));
      return;
    }

    queueBusyRef.current = true;
    if (nextTurn.kind === "in") {
      setIsTyping(true);
      timerRef.current = window.setTimeout(() => {
        setIsTyping(false);
        setShownStep((prev) => Math.max(prev, nextTurn.step));
        queueBusyRef.current = false;
        timerRef.current = null;
      }, rawWait);
    } else {
      setIsTyping(false);
      timerRef.current = window.setTimeout(() => {
        setShownStep((prev) => Math.max(prev, nextTurn.step));
        queueBusyRef.current = false;
        timerRef.current = null;
      }, rawWait);
    }
  }, [reduce, shownStep, targetStep, turns]);

  useEffect(() => {
    return () => clearQueueTimer();
  }, [clearQueueTimer]);

  // Show the first chat bubble as soon as the phone begins emerging behind the hero particles (heroProgress >= 0.7)
  useEffect(() => {
    if (reduce || !scroll3d) return;
    const heroP = scroll3d.heroProgress;
    const syncHeroReveal = (latest: number) => {
      if (latest >= 0.7 && targetStepRef.current < 1 && turns.length > 0) {
        setTargetStep(1);
      } else if (
        latest < 0.52 &&
        (shownStepRef.current > 0 || targetStepRef.current > 0)
      ) {
        clearQueueTimer();
        setIsTyping(false);
        setShownStep(0);
        setTargetStep(0);
        setOpenCardIds(new Set());
      }
    };
    syncHeroReveal(heroP.get());
    return heroP.on("change", syncHeroReveal);
  }, [reduce, scroll3d, turns.length, clearQueueTimer]);

  // Enqueue turns strictly upward on scroll; reset cleanly above section start
  useMotionValueEvent(scrollYProgress, "change", (latest) => {
    if (reduce) return;
    const nextInteractive = latest < 0.9;
    setPhoneInteractive((prev) => (prev === nextInteractive ? prev : nextInteractive));

    const rect = trackRef.current?.getBoundingClientRect();
    if (!scroll3d && latest <= 0.002 && rect && rect.top >= window.innerHeight * 0.45) {
      if (shownStepRef.current > 0 || targetStepRef.current > 0) {
        clearQueueTimer();
        setIsTyping(false);
        setShownStep(0);
        setTargetStep(0);
        setOpenCardIds(new Set());
      }
      return;
    }

    let nextTarget = targetStepRef.current;
    for (const turn of turns) {
      if (latest >= turn.threshold && turn.step > nextTarget) {
        nextTarget = turn.step;
      }
    }
    if (nextTarget !== targetStepRef.current) {
      setTargetStep(nextTarget);
    }
  });

  // Auto-scroll chat list instantly on mobile/active scroll (avoids nested smooth-scroll jank)
  const cardsStep = useMemo(() => turns.find((t) => t.kind === "cards")?.step ?? Infinity, [turns]);
  const cardsVisible = shownStep >= cardsStep;
  useEffect(() => {
    const el = chatScrollRef.current;
    if (!el || reduce) return;
    el.scrollTop = el.scrollHeight;
  }, [shownStep, isTyping, reduce]);

  const toggleCard = useCallback((id: string) => {
    setOpenCardIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const visibleTurns = useMemo(
    () => turns.filter((t) => t.step <= shownStep),
    [shownStep, turns],
  );

  const phoneBody = (
    <div
      className="s2-phone-shell mx-auto select-none"
      style={{
        height: reduce ? "min(calc(100dvh - 116px), 780px)" : "min(calc(100dvh - 106px), 800px)",
        maxWidth: "min(92vw, 390px)",
        aspectRatio: PHONE_SCREEN_RECT.aspectRatio,
      }}
      data-scene2-phone="true"
    >
      {/* Physical side buttons */}
      <span className="s2-phone-btn -left-[3px] top-[19%] h-[4.5%]" aria-hidden="true" />
      <span className="s2-phone-btn -left-[3px] top-[27%] h-[7.5%]" aria-hidden="true" />
      <span className="s2-phone-btn -left-[3px] top-[36%] h-[7.5%]" aria-hidden="true" />
      <span className="s2-phone-btn -right-[3px] top-[29%] h-[11%]" aria-hidden="true" />

      <div className="s2-phone-screen">
        {/* Abstract translucent 3D wallpaper shapes matching reference */}
        <span className="s2-wp-shape s2-wp-pill-1" aria-hidden="true" />
        <span className="s2-wp-shape s2-wp-ring-1" aria-hidden="true" />
        <span className="s2-wp-shape s2-wp-blob-1" aria-hidden="true" />
        <span className="s2-wp-shape s2-wp-ring-2" aria-hidden="true" />
        <span className="s2-wp-shape s2-wp-sphere-1" aria-hidden="true" />

        {/* Status bar + Dynamic Island notch */}
        <div className="relative z-20 flex h-10 shrink-0 items-center justify-between px-6 pt-1 text-[11px] font-bold text-[#1f1024]">
          <span>12:34</span>
          <span
            className="absolute left-1/2 top-2 h-[22px] w-[30%] -translate-x-1/2 rounded-full bg-black shadow-inner"
            aria-hidden="true"
          />
          <span className="flex items-center gap-1" aria-hidden="true">
            <Signal size={12} strokeWidth={2.4} />
            <Wifi size={12} strokeWidth={2.4} />
            <BatteryFull size={14} strokeWidth={2.2} />
          </span>
        </div>

        {/* DM Header (Lucide icons only — no Instagram branding) */}
        <header className="relative z-20 flex shrink-0 items-center justify-between border-b border-black/10 px-3 pb-2.5 pt-1">
          <div className="flex min-w-0 items-center gap-2">
            <ChevronLeft size={20} className="shrink-0 text-[#1f1024]" aria-hidden="true" />
            <div className="h-8 w-8 shrink-0 overflow-hidden rounded-full bg-black ring-1 ring-white/40">
              <img
                src={avatarError ? FALLBACK_LOGO : logoUrl}
                alt="GenZone avatar"
                className="h-full w-full rounded-full object-cover"
                onError={() => setAvatarError(true)}
              />
            </div>
            <div className="min-w-0">
              <p className="truncate font-sans text-[13px] font-bold leading-tight text-[#1a0d1f]">
                {profileName}
              </p>
              <p className="flex items-center gap-1 font-sans text-[10px] font-medium text-[#2d1835]/85">
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                {profileStatus}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5 pr-1 text-[#1f1024]" aria-hidden="true">
            <Phone size={18} strokeWidth={1.9} />
            <Video size={20} strokeWidth={1.9} />
          </div>
        </header>

        {/* Scrollable chat region (user-scrollable only after info cards appear; normal scroll chaining) */}
        <div
          ref={chatScrollRef}
          role="log"
          aria-live="polite"
          aria-label="About GenZone chat conversation"
          className={`s2-chat-scroll relative z-10 flex min-h-0 flex-1 flex-col gap-1.5 px-3 py-2 ${
            cardsVisible || reduce ? "overflow-y-auto overscroll-auto" : "overflow-hidden"
          }`}
        >
          {/* Full transcript always exposed to assistive tech */}
          <div className="sr-only">
            {turns.map((t) =>
              t.kind === "cards" ? (
                <div key={t.id}>
                  {cards.map((c) => (
                    <p key={c.id}>
                      {c.number} {c.title}: {c.teaser} {c.body}
                    </p>
                  ))}
                </div>
              ) : (
                <p key={t.id}>
                  {t.kind === "out" ? "Visitor: " : t.kind === "in" ? `${profileName}: ` : ""}
                  {t.text}
                </p>
              ),
            )}
          </div>

          <div className="my-0.5 text-center font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#2a1230]/75">
            {timestampLabel}
          </div>

          {visibleTurns.map((turn) =>
            turn.kind === "cards" ? (
              <motion.div
                key={turn.id}
                initial={reduce ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
              >
                <PhoneInfoCards
                  cards={cards}
                  openIds={openCardIds}
                  onToggle={toggleCard}
                />
              </motion.div>
            ) : (
              <ChatBubble key={turn.id} turn={turn} reduce={reduce} />
            ),
          )}

          {/* Typing indicator for incoming messages */}
          <AnimatePresence>
            {isTyping && (
              <motion.div
                key="typing"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 4 }}
                className="flex items-center self-start rounded-[18px] rounded-bl-[6px] bg-[#2a152c]/88 px-3.5 py-2.5 shadow-sm"
                data-scene2-typing="true"
                aria-hidden="true"
              >
                <span className="s2-typing-dot mr-1 h-1.5 w-1.5 rounded-full bg-white" />
                <span className="s2-typing-dot mr-1 h-1.5 w-1.5 rounded-full bg-white" />
                <span className="s2-typing-dot h-1.5 w-1.5 rounded-full bg-white" />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Decorative bottom input bar (Lucide icons only) */}
        <footer className="relative z-20 shrink-0 px-3 pb-3 pt-1.5" aria-hidden="true">
          <div className="flex items-center gap-2 rounded-full border border-white/25 bg-white/28 px-1.5 py-1.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#7c3aed] to-[#9333ea] text-white shadow">
              <Camera size={14} strokeWidth={2.1} />
            </span>
            <span className="flex-1 truncate font-sans text-[12px] text-[#2a1230]/75">
              {inputPlaceholder}
            </span>
            <span className="flex items-center gap-2 pr-2 text-[#1f1024]/85">
              <Mic size={16} strokeWidth={1.9} />
              <ImageIcon size={16} strokeWidth={1.9} />
              <Smile size={16} strokeWidth={1.9} />
            </span>
          </div>
          <div className="mx-auto mt-2.5 h-1 w-[34%] rounded-full bg-black/75" />
        </footer>

        {/* Subtle diagonal glass reflection above screen content */}
        <div className="s2-phone-glass" aria-hidden="true" />
      </div>
    </div>
  );

  if (reduce) {
    return (
      <div
        data-scene2-phone-stage="reduced"
        className={`s2-stage-glow relative flex min-h-[100dvh] w-full items-center justify-center px-4 pb-10 pt-[88px] ${className ?? ""}`}
      >
        {phoneBody}
      </div>
    );
  }

  return (
    <div
      ref={trackRef}
      data-scene2-phone-track="true"
      className={`relative h-[195dvh] w-full overflow-x-clip bg-[#050508] md:h-[225dvh] ${className ?? ""}`}
    >
      <div
        className="sticky top-0 flex h-[100dvh] w-full items-center justify-center overflow-clip px-4 pb-4 pt-[86px]"
        style={isMobile ? undefined : { perspective: "1200px" }}
      >
        <motion.div
          aria-hidden="true"
          className="s2-stage-glow pointer-events-none absolute inset-0"
          style={{ opacity: stageGlowOpacity }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[18%] bg-gradient-to-t from-[#050508] to-transparent"
        />
        <motion.div
          className="relative z-10"
          style={{
            scale: phoneScale,
            rotateX: phoneRotateX,
            y: phoneY,
            opacity: phoneOpacity,
            transformOrigin: "50% 50%",
            willChange: phoneInteractive ? "transform, opacity" : "auto",
            pointerEvents: phoneInteractive ? "auto" : "none",
          }}
        >
          {phoneBody}
        </motion.div>
      </div>
    </div>
  );
}
