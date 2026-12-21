/*
 * From Uiverse.io by Praashoo7 - https://uiverse.io/Praashoo7/fat-horse-65
 * MIT License, Copyright (c) Praashoo7 (Prashant)
 *
 * Adapted to React/TypeScript with scoped `.s2tv-*` styles and a `children` screen slot
 * so Scene 2 Phase 2 can render the testimonial carousel inside the TV screen.
 */
import { ChevronLeft, ChevronRight, Pause, Play, Power } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import "./RetroTVFrame.css";

export interface RetroTVFrameProps {
  /** Custom content rendered inside the TV screen slot. Falls back to static/color-bars test screen. */
  children?: ReactNode;
  /** Optional fallback label when `children` is omitted (defaults to "NO SIGNAL"). */
  fallbackLabel?: string;
  /** Show the oversized background digits ("404" in the original Uiverse snippet). Off by default for Scene 2. */
  showBackgroundCode?: boolean;
  /** Visual finish: classic orange Praashoo7 chassis or dark obsidian neon chassis for Scene 2. */
  variant?: "classic" | "neon";
  /** Enables neon rim flicker-on animation (disabled automatically under prefers-reduced-motion). */
  poweredOn?: boolean;
  /** Interactive TV power state (neon variant). When true, screen collapses with CRT power-off effect. */
  isOff?: boolean;
  /** Interactive pause state for TV message carousel movement (neon variant). */
  isPaused?: boolean;
  /** Toggle TV power on/off. */
  onTogglePower?: () => void;
  /** Toggle carousel movement pause/resume. */
  onTogglePause?: () => void;
  /** Step backward to previous message. */
  onPrevMessage?: () => void;
  /** Step forward to next message. */
  onNextMessage?: () => void;
  /** Optional CSS class on the outer wrapper. */
  className?: string;
  /** Optional inline styles (e.g., font-size scaling so the em-based chassis scales proportionally). */
  style?: CSSProperties;
}

export function RetroTVFrame({
  children,
  fallbackLabel = "NO SIGNAL",
  showBackgroundCode = false,
  variant = "classic",
  poweredOn = false,
  isOff = false,
  isPaused = false,
  onTogglePower,
  onTogglePause,
  onPrevMessage,
  onNextMessage,
  className,
  style,
}: RetroTVFrameProps) {
  const variantClass = variant === "neon" ? "s2tv-neon" : "";
  const powerClass = poweredOn && !isOff ? "s2tv-powered" : "";
  const offClass = isOff ? "s2tv-is-off" : "";
  if (variant === "neon") {
    return (
      <div
        className={`s2tv-wrapper s2tv-neon ${powerClass} ${offClass} ${className ?? ""}`}
        style={style}
        data-s2tv-variant="neon"
        data-s2tv-off={isOff ? "true" : "false"}
        data-s2tv-paused={isPaused ? "true" : "false"}
      >
        <div className="s2tv-rgb-stage">
          {/* Draping side power/AV cables resting all the way down onto the studio floor */}
          <svg
            className="s2tv-cable s2tv-cable-left hidden sm:block"
            viewBox="0 0 150 380"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M148 14 C104 18, 92 110, 74 222 C60 308, 42 356, 2 372"
              stroke="#08080c"
              strokeWidth="7.5"
              strokeLinecap="round"
            />
            <path
              d="M148 14 C104 18, 92 110, 74 222 C60 308, 42 356, 2 372"
              stroke="url(#s2tv-cable-glow-l)"
              strokeWidth="1.7"
              strokeLinecap="round"
              transform="translate(2, 0)"
            />
            <defs>
              <linearGradient id="s2tv-cable-glow-l" x1="148" y1="14" x2="2" y2="372" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#48e5ff" stopOpacity="0.9" />
                <stop offset="48%" stopColor="#ff4aa8" stopOpacity="0.65" />
                <stop offset="100%" stopColor="#ff2e7a" stopOpacity="0.3" />
              </linearGradient>
            </defs>
          </svg>
          <svg
            className="s2tv-cable s2tv-cable-right hidden sm:block"
            viewBox="0 0 150 380"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M2 14 C46 18, 58 110, 76 222 C90 308, 108 356, 148 372"
              stroke="#08080c"
              strokeWidth="7.5"
              strokeLinecap="round"
            />
            <path
              d="M2 14 C46 18, 58 110, 76 222 C90 308, 108 356, 148 372"
              stroke="url(#s2tv-cable-glow-r)"
              strokeWidth="1.7"
              strokeLinecap="round"
              transform="translate(-2, 0)"
            />
            <defs>
              <linearGradient id="s2tv-cable-glow-r" x1="2" y1="14" x2="148" y2="372" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#ff74a8" stopOpacity="0.9" />
                <stop offset="50%" stopColor="#ffc57d" stopOpacity="0.62" />
                <stop offset="100%" stopColor="#ff5a7e" stopOpacity="0.28" />
              </linearGradient>
            </defs>
          </svg>

          {/* Left/Right jack sockets */}
          <span className="s2tv-jack s2tv-jack-left hidden sm:block" aria-hidden="true" />
          <span className="s2tv-jack s2tv-jack-right hidden sm:block" aria-hidden="true" />

          {/* Directional ambient halo matching RGB tube edges */}
          <span className="s2tv-rgb-halo" aria-hidden="true" />

          {/* Glowing continuous RGB LED tube outer frame */}
          <div className="s2tv-rgb-frame">
            <div className="s2tv-rgb-tube" aria-hidden="true" />
            <div className="s2tv-cabinet">
              {/* Sculpted recessed CRT bezel + screen aperture */}
              <div className="s2tv-crt-bezel">
                <div className="s2tv-screen-slot" data-s2tv-screen="true">
                  <div
                    className={`s2tv-crt-beam ${isOff ? "s2tv-crt-beam--off" : ""}`}
                    aria-hidden={isOff ? "true" : undefined}
                  >
                    {children ?? (
                      <div className="s2tv-screen-static">
                        <span className="s2tv-badge-text">{fallbackLabel}</span>
                      </div>
                    )}
                  </div>
                  <div className={`s2tv-crt-flash ${isOff ? "s2tv-crt-flash--off" : ""}`} aria-hidden="true" />
                </div>
              </div>

              {/* Interactive vintage right control column: Power, Pause/Play, LED status, Back/Forward, speaker grille */}
              <div className="s2tv-ctrl-panel" role="toolbar" aria-label="TV controls">
                <button
                  type="button"
                  onClick={onTogglePower}
                  aria-label={isOff ? "Turn TV on" : "Turn TV off"}
                  aria-pressed={isOff}
                  title={isOff ? "Turn TV on" : "Turn TV off"}
                  data-s2tv-btn="power"
                  className={`s2tv-hw-btn s2tv-dial-lg ${isOff ? "s2tv-hw-btn--off" : ""}`}
                >
                  <Power className="s2tv-hw-icon s2tv-hw-icon--lg" strokeWidth={2.2} aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={onTogglePause}
                  disabled={isOff}
                  aria-label={isPaused ? "Play message scroll" : "Pause message scroll"}
                  aria-pressed={isPaused}
                  title={isPaused ? "Play message scroll" : "Pause message scroll"}
                  data-s2tv-btn="pause"
                  className={`s2tv-hw-btn s2tv-dial-sm ${isPaused && !isOff ? "s2tv-hw-btn--active" : ""}`}
                >
                  {isPaused ? (
                    <Play className="s2tv-hw-icon s2tv-hw-icon--sm" strokeWidth={2.3} aria-hidden="true" />
                  ) : (
                    <Pause className="s2tv-hw-icon s2tv-hw-icon--sm" strokeWidth={2.3} aria-hidden="true" />
                  )}
                </button>

                <div
                  className={`s2tv-power-led ${isOff ? "s2tv-power-led--off" : ""}`}
                  aria-hidden="true"
                />

                <div className="s2tv-step-btns">
                  <button
                    type="button"
                    onClick={onPrevMessage}
                    disabled={isOff}
                    aria-label="Previous message"
                    title="Previous message"
                    data-s2tv-btn="prev"
                    className="s2tv-hw-btn s2tv-step-btn"
                  >
                    <ChevronLeft className="s2tv-hw-icon s2tv-hw-icon--xs" strokeWidth={2.5} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={onNextMessage}
                    disabled={isOff}
                    aria-label="Next message"
                    title="Next message"
                    data-s2tv-btn="next"
                    className="s2tv-hw-btn s2tv-step-btn"
                  >
                    <ChevronRight className="s2tv-hw-icon s2tv-hw-icon--xs" strokeWidth={2.5} aria-hidden="true" />
                  </button>
                </div>

                <div className="s2tv-grille" aria-hidden="true" />
              </div>
            </div>
          </div>

          {/* 4 splayed tapered mid-century wooden legs */}
          <div className="s2tv-legs" aria-hidden="true">
            <div className="s2tv-leg-shadow" />
            <span className="s2tv-leg s2tv-leg-bl" />
            <span className="s2tv-leg s2tv-leg-br" />
            <span className="s2tv-leg s2tv-leg-fl" />
            <span className="s2tv-leg s2tv-leg-fr" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`s2tv-wrapper ${variantClass} ${powerClass} ${className ?? ""}`}
      style={style}
      data-s2tv-variant={variant}
    >
      <div className="s2tv-main">
        <div className="s2tv-antenna" aria-hidden="true">
          <div className="s2tv-antenna-shadow" />
          <div className="s2tv-a1" />
          <div className="s2tv-a1d" />
          <div className="s2tv-a2" />
          <div className="s2tv-a2d" />
        </div>

        <div className="s2tv-tv">
          <div className="s2tv-cruve" aria-hidden="true">
            <svg
              className="s2tv-curve-svg"
              version="1.1"
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 189.929 189.929"
              xmlSpace="preserve"
            >
              <path d="M70.343,70.343c-30.554,30.553-44.806,72.7-39.102,115.635l-29.738,3.951C-5.442,137.659,11.917,86.34,49.129,49.13C86.34,11.918,137.664-5.445,189.928,1.502l-3.95,29.738C143.041,25.54,100.895,39.789,70.343,70.343z" />
            </svg>
          </div>

          <div className="s2tv-display-div">
            <div className="s2tv-screen-out">
              <div className="s2tv-screen-out1">
                <div className="s2tv-screen-slot" data-s2tv-screen="true">
                  {children ?? (
                    <>
                      <div className="s2tv-screen-static">
                        <span className="s2tv-badge-text">{fallbackLabel}</span>
                      </div>
                      <div className="s2tv-screen-bars">
                        <span className="s2tv-badge-text">{fallbackLabel}</span>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="s2tv-lines" aria-hidden="true">
            <div className="s2tv-line1" />
            <div className="s2tv-line2" />
            <div className="s2tv-line3" />
          </div>

          <div className="s2tv-buttons-div" aria-hidden="true">
            <div className="s2tv-b1">
              <div />
            </div>
            <div className="s2tv-b2" />
            <div className="s2tv-speakers">
              <div className="s2tv-g1">
                <div className="s2tv-g11" />
                <div className="s2tv-g12" />
                <div className="s2tv-g13" />
              </div>
              <div className="s2tv-g" />
              <div className="s2tv-g" />
            </div>
          </div>
        </div>

        <div className="s2tv-bottom" aria-hidden="true">
          <div className="s2tv-base1" />
          <div className="s2tv-base2" />
          <div className="s2tv-base3" />
        </div>
      </div>

      {showBackgroundCode && (
        <div className="s2tv-bg-code" aria-hidden="true">
          <div>4</div>
          <div>0</div>
          <div>4</div>
        </div>
      )}
    </div>
  );
}
