import { motion, useReducedMotion } from "motion/react";
import { Odometer } from "@/components/ui/corbel-primitives";

/**
 * Custom Study Spirit layered fire streak counter:
 * multi-tone animated SVG flame with a crisp inner scholar-spark mark
 * beside tabular Odometer day count.
 */
export function StreakFlame({
  days,
  compact = false,
}: {
  days: number;
  compact?: boolean;
}) {
  const reduce = useReducedMotion();
  const active = days > 0;

  return (
    <div
      className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 font-semibold shadow-[inset_0_0_0_1px_rgba(255,255,255,0.22)] ${
        active
          ? "bg-[#1b1f24] text-[#fff8f2]"
          : "bg-[var(--cb-glass-2)] text-[var(--cb-muted)]"
      }`}
      title={
        active
          ? `${days} consecutive ${days === 1 ? "day" : "days"} studied`
          : "Log a study session today to ignite your streak"
      }
    >
      <motion.svg
        viewBox="0 0 36 42"
        className={compact ? "h-6 w-5 flex-none overflow-visible" : "h-7 w-6 flex-none overflow-visible"}
        aria-hidden="true"
        animate={
          reduce || !active
            ? undefined
            : {
                scale: [1, 1.05, 0.98, 1.03, 1],
                rotate: [0, -1.5, 1.2, -0.8, 0],
              }
        }
        transition={{
          duration: 2.8,
          repeat: Infinity,
          ease: "easeInOut",
        }}
      >
        <defs>
          <linearGradient id="ss-flame-outer" x1="0.5" y1="0" x2="0.5" y2="1">
            <stop offset="0%" stopColor={active ? "#ff4e2a" : "#8b959e"} />
            <stop offset="100%" stopColor={active ? "#e12d39" : "#646d75"} />
          </linearGradient>
          <linearGradient id="ss-flame-mid" x1="0.5" y1="0" x2="0.5" y2="1">
            <stop offset="0%" stopColor={active ? "#ffa938" : "#adb6be"} />
            <stop offset="100%" stopColor={active ? "#ff6826" : "#869099"} />
          </linearGradient>
        </defs>

        {/* Outer crimson-tangerine flame */}
        <path
          d="M18 2C18 2 29.5 11.4 30.8 22.8C31.9 32.1 25.8 39.5 18 39.5C10.2 39.5 4.2 32.3 5.2 23.1C5.9 16.9 9.2 12.2 11.4 9.9C11.1 13.4 13 15.8 15 16.4C13.7 11.2 15.1 6.1 18 2Z"
          fill="url(#ss-flame-outer)"
        />
        {/* Inner warm amber flame */}
        <path
          d="M18.4 12.2C18.4 12.2 25.5 18.2 26.2 25.4C26.8 31.4 23 36.6 18 36.6C13 36.6 9.3 31.6 9.9 25.6C10.4 21 12.8 17.8 14.3 16.2C14.2 18.6 15.5 20.1 16.8 20.5C15.9 17.1 16.7 14.4 18.4 12.2Z"
          fill="url(#ss-flame-mid)"
        />
        {/* Cream core + Study Spirit spark emblem */}
        <path
          d="M18 21.5C20.5 24.1 21.8 26.9 21.6 29.8C21.4 32.7 19.9 34.4 18 34.4C16.1 34.4 14.6 32.7 14.4 29.8C14.2 26.9 15.5 24.1 18 21.5Z"
          fill={active ? "#fff4dc" : "#e5e9ec"}
        />
        <circle cx="18" cy="27.2" r="2.2" fill={active ? "#e12d39" : "#646d75"} />
      </motion.svg>

      <div className="flex items-baseline gap-1 font-mono text-[13.5px] leading-none tracking-tight">
        <Odometer value={days} />
        <span className={compact ? "hidden sm:inline" : ""}>
          {days === 1 ? "Day" : "Days"}
        </span>
      </div>
    </div>
  );
}
