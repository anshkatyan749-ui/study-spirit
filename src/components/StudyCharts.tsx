import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Info } from "lucide-react";
import {
  BACK,
  Count,
  EXPO,
  Segmented,
} from "@/components/ui/corbel-primitives";
import type { DashboardStats } from "@/lib/study-logic";

type ChartMode = "subjects" | "daily";

function formatHrs(hours: number) {
  const r = Math.round(hours * 10) / 10;
  return Number.isInteger(r) ? `${r}h` : `${r.toFixed(1)}h`;
}

export function SubjectLensChart({ stats }: { stats: DashboardStats }) {
  const reduce = useReducedMotion();
  const [mode, setMode] = useState<ChartMode>("subjects");
  const [pinned, setPinned] = useState(0);
  const [shown, setShown] = useState(0);
  const [capKey, setCapKey] = useState(0);
  const colsRef = useRef<HTMLDivElement>(null);
  const btns = useRef<(HTMLButtonElement | null)[]>([]);

  const items =
    mode === "subjects"
      ? stats.subjectTotals7d.map((s) => ({
          key: s.subject,
          label: s.subject.length > 9 ? `${s.subject.slice(0, 8)}…` : s.subject,
          fullLabel: s.subject,
          minutes: s.minutes,
          hours: s.hours,
          sessions: s.sessionCount,
          confidence: s.avgConfidence,
          isWeak:
            stats.weakestSubject?.subject.toLowerCase() === s.subject.toLowerCase(),
        }))
      : stats.dailyTotals7d.map((d) => ({
          key: d.date,
          label: d.label,
          fullLabel: `${d.label} (${d.date})`,
          minutes: d.minutes,
          hours: d.hours,
          sessions: d.sessionCount,
          confidence: null as number | null,
          isWeak: false,
        }));

  const count = items.length;
  useEffect(() => {
    if (pinned >= count) {
      setPinned(0);
      setShown(0);
    }
  }, [count, pinned]);

  const safeIdx = count > 0 ? Math.min(shown, count - 1) : 0;
  const active = items[safeIdx];
  const maxMins = Math.max(...items.map((x) => x.minutes), 60);
  const scaleMax = Math.ceil(maxMins / 30) * 30;
  const avgMins =
    count > 0 ? items.reduce((sum, item) => sum + item.minutes, 0) / count : 0;
  const H = 228;
  const fillY = (mins: number) => (1 - Math.min(1, mins / scaleMax)) * 100;
  const barTop = active ? (H * fillY(active.minutes)) / 100 : H;
  const tipY = Math.max(-8, barTop - 88);

  const nearest = (clientX: number) => {
    const box = colsRef.current?.getBoundingClientRect();
    if (!box || !box.width || count === 0) return safeIdx;
    return Math.max(0, Math.min(count - 1, Math.floor(((clientX - box.left) / box.width) * count)));
  };

  const onKey = (i: number) => (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (count === 0) return;
    const n =
      e.key === "ArrowRight"
        ? (i + 1) % count
        : e.key === "ArrowLeft"
          ? (i - 1 + count) % count
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? count - 1
              : -1;
    if (n < 0) return;
    e.preventDefault();
    setPinned(n);
    setShown(n);
    btns.current[n]?.focus();
  };

  const glide = { duration: 0.5, ease: EXPO };

  return (
    <>
      <header className="mb-4 flex min-h-9 flex-wrap items-center gap-x-3 gap-y-2">
        <h2 className="flex items-center gap-1.5 text-[15.5px] font-semibold">
          Study time breakdown
          <span
            className="cb-faint inline-grid place-items-center"
            title="Hover or tap any bar to inspect minutes, sessions, and confidence."
          >
            <Info size={14} aria-hidden="true" />
          </span>
        </h2>
        <span className="cb-faint text-[12.5px]">
          {stats.last7DaysMinutes} min ({formatHrs(stats.last7DaysHours)}) in last 7 days
        </span>
        <div className="ml-auto">
          <Segmented<ChartMode>
            small
            label="Chart view"
            items={[
              { id: "subjects", label: "By subject" },
              { id: "daily", label: "Daily (7d)" },
            ]}
            value={mode}
            onChange={(m) => {
              setMode(m);
              setPinned(0);
              setShown(0);
            }}
          />
        </div>
      </header>

      {count === 0 ? (
        <div className="cb-well grid min-h-[240px] place-items-center rounded-2xl p-6 text-center">
          <div className="grid gap-1.5">
            <b className="text-[15px] font-semibold">No study sessions in the last 7 days</b>
            <p className="cb-muted text-[13px]">
              Log a study session to populate your interactive subject chart.
            </p>
          </div>
        </div>
      ) : (
        <div className="relative pb-7 pt-2">
          <div className="relative h-[228px] max-sm:h-[205px]">
            {/* Horizontal grid lines */}
            <div className="absolute inset-0 flex flex-col justify-between" aria-hidden="true">
              {Array.from({ length: 5 }, (_, i) => (
                <div key={i} className="relative h-0 pl-11 max-sm:pl-9">
                  <motion.i
                    className="block origin-left border-t border-dashed border-[var(--cb-line-2)]"
                    initial={reduce ? false : { scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: 0.85, ease: EXPO, delay: 0.1 + i * 0.05 }}
                  />
                  <span className="cb-faint absolute -top-2 left-0 w-9 text-right text-[11px] max-sm:w-7">
                    <Count
                      value={scaleMax * (1 - i / 4)}
                      format={(n) => (n < 1 ? "0m" : `${Math.round(n)}m`)}
                      duration={0.7}
                    />
                  </span>
                </div>
              ))}
            </div>

            {/* Dashed average line */}
            <motion.div
              className="pointer-events-none absolute left-11 right-0 top-0 z-[2] h-0 border-t-[1.5px] border-dashed border-[var(--cb-c4)] max-sm:left-9"
              initial={false}
              animate={{ y: H * (1 - avgMins / scaleMax) }}
              transition={{ duration: 0.75, ease: EXPO }}
              aria-hidden="true"
            >
              <span className="absolute -top-[21px] right-0 rounded-md bg-[var(--cb-sea-soft)] px-2 py-px text-[11px] font-semibold text-[var(--cb-sea)]">
                avg {Math.round(avgMins)}m
              </span>
            </motion.div>

            {/* Interactive bar columns */}
            <div
              ref={colsRef}
              role="group"
              aria-label="Study time chart. Use left and right arrow keys to inspect bars."
              className="absolute inset-y-0 left-11 right-0 grid max-sm:left-9"
              style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
              onPointerMove={(e) => {
                if (e.pointerType === "mouse") {
                  const idx = nearest(e.clientX);
                  if (idx !== safeIdx) setShown(idx);
                }
              }}
              onPointerLeave={(e) => {
                if (e.pointerType === "mouse") setShown(pinned);
              }}
              onClick={(e) => {
                const idx = nearest(e.clientX);
                setPinned(idx);
                setShown(idx);
                setCapKey((k) => k + 1);
              }}
            >
              {/* Travelling lens */}
              {active && (
                <motion.div
                  className="pointer-events-none absolute inset-y-0 left-0 z-[1] flex justify-center"
                  style={{ width: `calc(100% / ${count})` }}
                  initial={false}
                  animate={{ x: `${safeIdx * 100}%`, opacity: 1 }}
                  transition={{ x: glide }}
                  aria-hidden="true"
                >
                  <span className="relative h-full w-[min(34px,68%)] overflow-hidden rounded-full">
                    <motion.span
                      className={`cb-lens absolute inset-0 rounded-full ${active.isWeak ? "is-warn" : ""}`}
                      initial={false}
                      animate={{ y: `${fillY(active.minutes)}%` }}
                      transition={glide}
                    >
                      <motion.span
                        key={capKey}
                        className="absolute left-1/2 top-[7px] -ml-[5px] h-2.5 w-2.5 rounded-full bg-white shadow-[0_0_0_4px_rgba(255,255,255,.3)]"
                        initial={{ scale: capKey ? 1.8 : 1 }}
                        animate={{ scale: 1 }}
                        transition={{ duration: 0.5, ease: BACK }}
                      />
                    </motion.span>
                  </span>
                </motion.div>
              )}

              {items.map((item, i) => (
                <button
                  key={item.key}
                  ref={(el) => {
                    btns.current[i] = el;
                  }}
                  type="button"
                  tabIndex={i === pinned ? 0 : -1}
                  aria-label={`${item.fullLabel}: ${item.minutes} minutes (${formatHrs(item.hours)})`}
                  onFocus={() => setShown(i)}
                  onBlur={() => setShown(pinned)}
                  onKeyDown={onKey(i)}
                  className="group relative flex h-full justify-center rounded-[10px] focus-visible:outline-offset-[-2px]"
                >
                  <span className="relative h-full w-[min(34px,68%)] overflow-hidden rounded-full">
                    <motion.span
                      className="cb-hatch absolute inset-0 rounded-full"
                      initial={reduce ? false : { y: "100%" }}
                      animate={{ y: `${fillY(item.minutes)}%` }}
                      transition={{ duration: 0.85, ease: EXPO, delay: i * 0.04 }}
                    />
                  </span>
                  <span
                    className={`absolute -bottom-[24px] max-w-full truncate text-[11px] transition-colors ${
                      i === safeIdx ? "font-bold text-[var(--cb-text)]" : "cb-faint"
                    }`}
                  >
                    {item.label}
                  </span>
                </button>
              ))}

              {/* Floating tooltip */}
              {active && (
                <motion.div
                  className="pointer-events-none absolute left-0 top-0 z-[3]"
                  style={{ width: `calc(100% / ${count})` }}
                  initial={false}
                  animate={{ x: `${safeIdx * 100}%`, y: tipY, opacity: 1 }}
                  transition={{ x: glide, y: glide }}
                  aria-hidden="true"
                >
                  <motion.div
                    className="cb-tip absolute left-1/2 top-0 min-w-[168px] rounded-xl px-3 py-2.5 text-xs"
                    initial={false}
                    animate={{
                      x: count > 1 ? `-${10 + (safeIdx / (count - 1)) * 80}%` : "-50%",
                    }}
                    transition={glide}
                  >
                    <p className="mb-1.5 flex items-center justify-between gap-2 font-semibold">
                      <span className="truncate">{active.fullLabel}</span>
                      {active.isWeak && (
                        <em className="rounded bg-white/20 px-1.5 py-px text-[10px] not-italic">
                          Weakest
                        </em>
                      )}
                    </p>
                    <dl className="m-0 grid gap-0.5">
                      <div className="flex justify-between gap-4">
                        <dt className="opacity-70">Studied</dt>
                        <dd className="m-0 font-semibold">
                          {active.minutes} min ({formatHrs(active.hours)})
                        </dd>
                      </div>
                      <div className="flex justify-between gap-4">
                        <dt className="opacity-70">Sessions</dt>
                        <dd className="m-0 font-semibold">{active.sessions}</dd>
                      </div>
                      {active.confidence !== null && (
                        <div className="flex justify-between gap-4">
                          <dt className="opacity-70">Confidence</dt>
                          <dd className="m-0 font-semibold">{active.confidence.toFixed(1)} / 5</dd>
                        </div>
                      )}
                    </dl>
                  </motion.div>
                </motion.div>
              )}
            </div>
          </div>
          {active && (
            <p className="sr-only" aria-live="polite">
              {active.fullLabel}: {active.minutes} minutes across {active.sessions} sessions.
            </p>
          )}
        </div>
      )}
    </>
  );
}

const GAP = 1.6;

export function SubjectDonutChart({ stats }: { stats: DashboardStats }) {
  const [focus, setFocus] = useState(-1);
  const subjects = stats.subjectTotals7d.slice(0, 5);
  const totalMins = subjects.reduce((sum, s) => sum + s.minutes, 0);

  let acc = 0;
  const segs = subjects.map((s) => {
    const len = totalMins > 0 ? (s.minutes / totalMins) * 100 : 0;
    const seg = { start: acc, len };
    acc += len;
    return seg;
  });

  const k = focus >= 0 && focus < subjects.length ? focus : 0;
  const highlighted = subjects[k];

  return (
    <>
      <header className="mb-3.5 flex min-h-8 items-center justify-between gap-2">
        <h2 className="text-[15.5px] font-semibold">Subject share</h2>
        <span className="cb-faint text-[12px]">Last 7 days</span>
      </header>

      {subjects.length === 0 || totalMins === 0 ? (
        <div className="cb-well grid min-h-[190px] place-items-center rounded-2xl p-5 text-center">
          <p className="cb-muted text-[13px]">Log study sessions to compare subject balance.</p>
        </div>
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)_164px] items-center gap-4 max-sm:grid-cols-1">
          <div className="min-w-0">
            <p className="text-[26px] font-semibold leading-[1.1] tracking-[-0.025em]">
              <Count value={totalMins} format={(n) => `${Math.round(n)} min`} duration={0.9} />
            </p>
            <p className="cb-faint mt-1 text-[12.5px]">
              across {subjects.length} {subjects.length === 1 ? "subject" : "subjects"}
            </p>
            <ul className="m-0 mt-3 grid list-none gap-0.5 p-0">
              {subjects.map((part, i) => (
                <li key={part.subject}>
                  <button
                    type="button"
                    aria-pressed={focus === i}
                    onPointerEnter={() => setFocus(i)}
                    onPointerLeave={() => setFocus(-1)}
                    onFocus={() => setFocus(i)}
                    onBlur={() => setFocus(-1)}
                    onClick={() => setFocus((f) => (f === i ? -1 : i))}
                    className={`-ml-2 flex w-full items-center gap-2 rounded-[10px] px-2 py-1.5 transition-[background-color,opacity] duration-200 hover:bg-[var(--cb-well)] ${
                      focus >= 0 && focus !== i ? "opacity-40" : ""
                    }`}
                  >
                    <i
                      className="h-2.5 w-2.5 flex-none rounded-[3px]"
                      style={{ background: `var(--cb-c${i + 1})` }}
                    />
                    <span className="cb-muted flex-1 truncate text-left text-[12.5px]">
                      {part.subject}
                    </span>
                    <b className="text-[12.5px] font-semibold">{part.minutes}m</b>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="relative aspect-square w-[164px] max-sm:row-start-1 max-sm:w-40 max-sm:justify-self-center">
            <svg
              viewBox="0 0 160 160"
              className="block h-full w-full overflow-visible"
              role="img"
              aria-label="Study time distribution by subject"
            >
              <circle cx="80" cy="80" r="62" fill="none" stroke="var(--cb-well)" strokeWidth={20} />
              {segs.map((s, i) => (
                <motion.circle
                  key={subjects[i]?.subject ?? i}
                  cx="80"
                  cy="80"
                  r="62"
                  fill="none"
                  strokeWidth={20}
                  stroke={`var(--cb-c${i + 1})`}
                  className="cursor-pointer"
                  onPointerEnter={() => setFocus(i)}
                  onPointerLeave={() => setFocus(-1)}
                  onClick={() => setFocus((f) => (f === i ? -1 : i))}
                  initial={{ pathLength: 0, rotate: -90 }}
                  animate={{
                    pathLength: Math.max(0, s.len - GAP) / 100,
                    rotate: -90 + (s.start + GAP / 2) * 3.6,
                    opacity: focus < 0 || focus === i ? 1 : 0.32,
                    scale: focus === i ? 1.06 : 1,
                  }}
                  transition={{
                    pathLength: { duration: 0.9, ease: EXPO, delay: i * 0.08 },
                    rotate: { duration: 0.9, ease: EXPO, delay: i * 0.08 },
                    default: { duration: 0.35, ease: BACK },
                  }}
                  style={{ originX: "50%", originY: "50%" }}
                />
              ))}
            </svg>
            <div className="pointer-events-none absolute inset-0 grid place-content-center px-4 text-center">
              <AnimatePresence mode="wait">
                {highlighted && (
                  <motion.div
                    key={highlighted.subject}
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    transition={{ duration: 0.2 }}
                  >
                    <b className="block text-[24px] font-semibold leading-none tracking-[-0.03em]">
                      {Math.round((highlighted.minutes / totalMins) * 100)}%
                    </b>
                    <small className="cb-faint mt-1 block truncate text-xs">
                      {highlighted.subject}
                    </small>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
