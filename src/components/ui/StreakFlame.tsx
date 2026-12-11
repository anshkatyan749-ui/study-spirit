import { useId } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Odometer } from "@/components/ui/corbel-primitives";

/**
 * Custom Study Spirit fire streak counter:
 * - At 0 days: crisp, crystal-clear colourless outline flame (never invisible).
 * - At >= 1 day (any study log, timer start, or quiz activity): ignites into
 *   a vivid animated multi-layered amber/crimson flame with an ember glow.
 */
export function StreakFlame({
  days,
  compact = false,
  size = "md",
}: {
  days: number;
  compact?: boolean;
  size?: "md" | "lg";
}) {
  const uid = useId().replace(/:/g, "");
  const reduce = useReducedMotion();
  const active = days > 0;

  const iconClass =
    size === "lg"
      ? "h-11 w-9 flex-none overflow-visible"
      : compact
        ? "h-7 w-6 flex-none overflow-visible"
        : "h-9 w-8 flex-none overflow-visible";

  return (
    <motion.div
      key={active ? "ignited" : "unlit"}
      initial={reduce ? false : active ? { scale: 0.88 } : { opacity: 0.92 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className={`inline-flex items-center gap-2 rounded-full font-semibold transition-shadow ${
        size === "lg" ? "px-4 py-2" : compact ? "px-2.5 py-1" : "px-3.5 py-1.5"
      } ${
        active
          ? "bg-[#191d22] text-[#fff8f2] shadow-[0_8px_24px_-6px_rgba(255,96,36,0.55),inset_0_0_0_1px_rgba(255,174,82,0.4)]"
          : "bg-[var(--cb-glass-3)] text-[var(--cb-text)] shadow-[0_6px_18px_-10px_rgba(20,32,42,0.35),inset_0_0_0_1.5px_var(--cb-line-2)] [.cb[data-theme=dark]_&]:bg-white/10"
      }`}
      title={
        active
          ? `${days} consecutive ${days === 1 ? "day" : "days"} active streak!`
          : "0-day colourless flame — log a session, start a timer, or run a quiz to ignite it!"
      }
      data-streak-active={active ? "true" : "false"}
    >
      <motion.svg
        viewBox="0 0 36 42"
        className={iconClass}
        aria-hidden="true"
        animate={
          reduce || !active
            ? undefined
            : {
                scale: [1, 1.07, 0.97, 1.04, 1],
                rotate: [0, -2, 1.5, -1, 0],
              }
        }
        transition={{
          duration: 2.5,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      >
        <defs>
          <linearGradient id={`${uid}-outer`} x1="0.5" y1="0" x2="0.5" y2="1">
            <stop offset="0%" stopColor="#ff5b2e" />
            <stop offset="100%" stopColor="#dc2626" />
          </linearGradient>
          <linearGradient id={`${uid}-mid`} x1="0.5" y1="0" x2="0.5" y2="1">
            <stop offset="0%" stopColor="#ffd147" />
            <stop offset="100%" stopColor="#ff7324" />
          </linearGradient>
        </defs>

        {active ? (
          <>
            {/* Ignited vibrant layered fire */}
            <path
              d="M18 2C18 2 29.5 11.4 30.8 22.8C31.9 32.1 25.8 39.5 18 39.5C10.2 39.5 4.2 32.3 5.2 23.1C5.9 16.9 9.2 12.2 11.4 9.9C11.1 13.4 13 15.8 15 16.4C13.7 11.2 15.1 6.1 18 2Z"
              fill={`url(#${uid}-outer)`}
            />
            <path
              d="M18.4 12.2C18.4 12.2 25.5 18.2 26.2 25.4C26.8 31.4 23 36.6 18 36.6C13 36.6 9.3 31.6 9.9 25.6C10.4 21 12.8 17.8 14.3 16.2C14.2 18.6 15.5 20.1 16.8 20.5C15.9 17.1 16.7 14.4 18.4 12.2Z"
              fill={`url(#${uid}-mid)`}
            />
            <path
              d="M18 21.5C20.5 24.1 21.8 26.9 21.6 29.8C21.4 32.7 19.9 34.4 18 34.4C16.1 34.4 14.6 32.7 14.4 29.8C14.2 26.9 15.5 24.1 18 21.5Z"
              fill="#fff7e2"
            />
            <circle cx="18" cy="27.4" r="2.3" fill="#dc2626" />
          </>
        ) : (
          <>
            {/* Unlit colourless hollow crystal flame with high-contrast outline */}
            <path
              d="M18 2.5C18 2.5 29.2 11.6 30.5 22.8C31.5 31.9 25.6 39.2 18 39.2C10.4 39.2 4.5 32.1 5.5 23.1C6.2 17 9.4 12.4 11.5 10.2C11.2 13.6 13.1 15.9 15 16.5C13.8 11.4 15.1 6.4 18 2.5Z"
              fill="rgba(255,255,255,0.16)"
              stroke="currentColor"
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
            <path
              d="M18.3 14.5C18.3 14.5 24.2 19.6 24.8 25.6C25.3 30.6 22.1 35 18 35C13.9 35 10.8 30.8 11.3 25.8C11.7 21.9 13.7 19.2 15 17.9C14.9 19.9 16 21.2 17.1 21.5C16.3 18.6 17 16.4 18.3 14.5Z"
              fill="none"
              stroke="currentColor"
              strokeOpacity="0.55"
              strokeWidth="1.7"
              strokeLinejoin="round"
            />
            <circle cx="18" cy="27.4" r="2" fill="currentColor" fillOpacity="0.65" />
          </>
        )}
      </motion.svg>

      <div
        className={`flex items-baseline gap-1 font-mono font-bold leading-none tracking-tight ${
          size === "lg" ? "text-[18px]" : compact ? "text-[14px]" : "text-[15.5px]"
        }`}
      >
        <Odometer value={days} />
        <span className={compact ? "hidden sm:inline" : ""}>
          {days === 1 ? "Day" : "Days"}
        </span>
      </div>
    </motion.div>
  );
}
