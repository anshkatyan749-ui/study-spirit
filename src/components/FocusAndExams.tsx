import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  Calendar,
  Check,
  Clock,
  EyeOff,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  ShieldAlert,
} from "lucide-react";
import { Segmented } from "@/components/ui/corbel-primitives";
import {
  addDays,
  daysBetween,
  toLocalDateString,
  validateExam,
  type StudyExam,
} from "@/lib/study-logic";

function playAlertChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 660;
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
  } catch {
    // ignore audio block
  }
}

export function FocusAndExams({
  knownSubjects,
  exams,
  onAddExam,
  onRemoveExam,
  onLogFocusSession,
  onActivity,
  onToast,
}: {
  knownSubjects: string[];
  exams: StudyExam[];
  onAddExam: (exam: StudyExam) => void;
  onRemoveExam: (id: string) => void;
  onLogFocusSession: (subject: string, minutes: number) => void;
  onActivity?: (reason: string) => void;
  onToast: (msg: string) => void;
}) {
  const todayStr = toLocalDateString();
  const focusContainerRef = useRef<HTMLDivElement>(null);

  const [timerMode, setTimerMode] = useState<"pomodoro" | "stopwatch">("pomodoro");
  const [presetMins, setPresetMins] = useState(25);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(25 * 60);
  const [elapsedFocusSec, setElapsedFocusSec] = useState(0);
  const [timerSubject, setTimerSubject] = useState<string>(knownSubjects[0] ?? "Science");

  // Full Focus Mode states
  const [askFocusModal, setAskFocusModal] = useState(false);
  const [fullFocusActive, setFullFocusActive] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [distractions, setDistractions] = useState<Array<{ time: string; note: string }>>([]);
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);

  // Exam form
  const [examTitle, setExamTitle] = useState("");
  const [examDate, setExamDate] = useState(() => addDays(todayStr, 7));
  const [examErr, setExamErr] = useState<string | null>(null);

  // Timer tick (pure state transitions; completion side-effects handled in separate effect)
  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setElapsedFocusSec((e) => e + 1);
      setTimerSeconds((prev) => {
        if (timerMode === "pomodoro") {
          return prev <= 1 ? 0 : prev - 1;
        }
        return prev + 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, timerMode]);

  // Trigger completion alert when Pomodoro sprint reaches 0 cleanly
  useEffect(() => {
    if (timerRunning && timerMode === "pomodoro" && timerSeconds === 0) {
      setTimerRunning(false);
      playAlertChime();
      if ("Notification" in window && Notification.permission === "granted") {
        new Notification("Study Spirit: Sprint Complete", {
          body: `Great focus on ${timerSubject}! Log your session now.`,
        });
      }
      onToast("Focus sprint complete!");
    }
  }, [timerRunning, timerMode, timerSeconds, timerSubject, onToast]);

  // Tab-switch / distraction detection during Full Focus Mode
  useEffect(() => {
    if (!fullFocusActive || !timerRunning) return;

    const flagDistraction = (reason: string) => {
      const now = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
      setDistractions((prev) => [{ time: now, note: reason }, ...prev.slice(0, 9)]);
      playAlertChime();
      if ("Notification" in window && Notification.permission === "granted") {
        new Notification("Focus Mode Alert — Come Back!", {
          body: `You left Study Spirit while studying ${timerSubject}. Close social media and return!`,
        });
      }
    };

    const onVis = () => {
      if (document.hidden) {
        flagDistraction("Switched away from Study Spirit tab");
      }
    };
    const onBlur = () => {
      if (!document.hidden) {
        flagDistraction("Window lost focus");
      }
    };
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };

    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("blur", onBlur);
    document.addEventListener("fullscreenchange", onFsChange);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("fullscreenchange", onFsChange);
    };
  }, [fullFocusActive, timerRunning, timerSubject]);

  const activateFullFocus = async (withLockdown: boolean) => {
    setAskFocusModal(false);
    setTimerRunning(true);
    setFullFocusActive(withLockdown);
    onActivity?.(`Started ${timerSubject} focus timer`);

    if (withLockdown) {
      if ("Notification" in window && Notification.permission === "default") {
        Notification.requestPermission().catch(() => {});
      }
      try {
        if (focusContainerRef.current?.requestFullscreen) {
          await focusContainerRef.current.requestFullscreen();
          setIsFullscreen(true);
        }
      } catch {
        // Fullscreen may be blocked if user denies
      }
      try {
        const nav = navigator as Navigator & {
          wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> };
        };
        if (nav.wakeLock) {
          wakeLockRef.current = await nav.wakeLock.request("screen");
          setWakeLockActive(true);
        }
      } catch {
        // WakeLock optional
      }
      onToast("Full Focus Mode active (Screen Wake Lock & tab detection on)");
    }
  };

  const exitFullFocus = async () => {
    setFullFocusActive(false);
    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => {});
    }
    setIsFullscreen(false);
    if (wakeLockRef.current) {
      await wakeLockRef.current.release().catch(() => {});
      wakeLockRef.current = null;
      setWakeLockActive(false);
    }
  };

  const handleStartClick = () => {
    if (timerRunning) {
      setTimerRunning(false);
      return;
    }
    if (!fullFocusActive) {
      setAskFocusModal(true);
    } else {
      setTimerRunning(true);
      onActivity?.(`Resumed ${timerSubject} focus timer`);
    }
  };

  const formatClock = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const handleAddExam = (e: FormEvent) => {
    e.preventDefault();
    const subjectGuess = examTitle.trim().split(/\s+/)[0] || "Exam";
    const check = validateExam(
      { subject: subjectGuess, title: examTitle.trim(), date: examDate },
      todayStr
    );
    if (!check.ok || !check.value) {
      setExamErr(check.errors.date || check.errors.subject || "Enter exam title and future date.");
      return;
    }
    setExamErr(null);
    onAddExam(check.value);
    setExamTitle("");
    setExamDate(addDays(todayStr, 7));
  };

  return (
    <div className="grid grid-cols-12 gap-4">
      {/* Focus Timer & Full Focus Mode Card */}
      <section
        ref={focusContainerRef}
        className={`cb-ocean col-span-12 flex flex-col justify-between gap-5 p-6 lg:col-span-6 ${
          isFullscreen ? "min-h-screen justify-center" : ""
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-[17px] font-semibold">
            <Clock size={18} aria-hidden="true" />
            Focus Timer &amp; Lockdown
          </h2>
          <Segmented<"pomodoro" | "stopwatch">
            small
            label="Timer mode"
            value={timerMode}
            onChange={(m) => {
              setTimerRunning(false);
              setTimerMode(m);
              setTimerSeconds(m === "pomodoro" ? presetMins * 60 : 0);
              setElapsedFocusSec(0);
            }}
            items={[
              { id: "pomodoro", label: "Sprint" },
              { id: "stopwatch", label: "Stopwatch" },
            ]}
          />
        </div>

        {timerMode === "pomodoro" && (
          <div className="flex flex-wrap gap-1.5">
            {[15, 25, 30, 60].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setTimerRunning(false);
                  setPresetMins(m);
                  setTimerSeconds(m * 60);
                }}
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  presetMins === m ? "bg-white text-[#14202a]" : "bg-white/15 text-white"
                }`}
              >
                {m} min
              </button>
            ))}
          </div>
        )}

        <div className="my-2 text-center">
          <p className="font-mono text-[54px] font-semibold leading-none tracking-[-0.04em] sm:text-[66px]">
            {formatClock(timerSeconds)}
          </p>
          <p className="mt-2 text-xs opacity-80">
            Studying: {timerSubject} · {Math.floor(elapsedFocusSec / 60)}m elapsed
            {fullFocusActive ? " · Focus Lock Active" : ""}
            {wakeLockActive ? " · Screen Awake" : ""}
          </p>
        </div>

        <div className="grid gap-3">
          <label className="grid gap-1">
            <span className="text-xs font-semibold opacity-80">Subject</span>
            <select
              className="h-11 rounded-2xl border-0 bg-white/15 px-3.5 text-sm font-semibold text-white focus:outline-none focus:ring-2 focus:ring-white"
              value={timerSubject}
              onChange={(e) => setTimerSubject(e.target.value)}
            >
              {knownSubjects.map((s) => (
                <option key={s} value={s} className="text-[#14202a]">
                  {s}
                </option>
              ))}
            </select>
          </label>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleStartClick}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-[#14202a]"
            >
              {timerRunning ? <Pause size={16} /> : <Play size={16} />}
              {timerRunning ? "Pause" : "Start Focus"}
            </button>

            <button
              type="button"
              onClick={() => {
                setTimerRunning(false);
                void exitFullFocus();
                const mins = Math.max(1, Math.round(elapsedFocusSec / 60) || presetMins);
                onLogFocusSession(timerSubject, mins);
              }}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-white/15 px-4 text-sm font-semibold text-white hover:bg-white/25"
            >
              <Check size={16} />
              Log session
            </button>

            {fullFocusActive && (
              <button
                type="button"
                onClick={() => void exitFullFocus()}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full bg-white/15 px-4 text-xs font-semibold text-white hover:bg-white/25"
              >
                <Minimize2 size={14} />
                Exit Lock
              </button>
            )}
          </div>
        </div>

        {/* Distraction log & honest browser note */}
        <div className="rounded-2xl bg-black/20 p-3.5 text-xs">
          <div className="flex items-center justify-between gap-2 font-semibold">
            <span className="inline-flex items-center gap-1.5">
              <EyeOff size={14} aria-hidden="true" />
              Tab-switch alerts: {distractions.length}
            </span>
            <span className="opacity-75">
              {fullFocusActive ? "Monitoring active" : "Enable via Start Focus"}
            </span>
          </div>
          {distractions.length > 0 && (
            <ul className="mt-2 grid gap-1 text-[11.5px] opacity-90">
              {distractions.slice(0, 3).map((d, i) => (
                <li key={i} className="flex items-center gap-1.5">
                  <AlertTriangle size={12} className="text-[#ffb3a1]" />
                  <span>{d.time} — {d.note}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-2 opacity-75 leading-relaxed">
            Browsers prevent websites from closing other apps or tabs directly. For automatic closing of Instagram, X, or YouTube tabs on desktop Chrome/Edge, load the included{" "}
            <code className="rounded bg-white/15 px-1 py-0.5">chrome-extension/</code> blocker from our GitHub repo.
          </p>
        </div>

        {/* Full Focus Mode Permission Dialog (Centered Overlay) */}
        {askFocusModal && (
          <div
            className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
            onClick={(e) => {
              if (e.target === e.currentTarget) setAskFocusModal(false);
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Activate Full Focus Mode"
              className="w-full max-w-[440px] rounded-3xl bg-[#0e1923] p-6 text-white shadow-2xl ring-1 ring-white/25"
            >
              <h3 className="flex items-center gap-2 text-[17px] font-bold text-white">
                <ShieldAlert size={20} className="text-[#f1e08f]" />
                Activate Full Focus Mode?
              </h3>
              <p className="mt-2 text-[13px] leading-relaxed text-white/85">
                Grant permission to lock your screen into Fullscreen, keep the display awake, and send instant alerts if you switch tabs away from Study Spirit.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void activateFullFocus(true)}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-white px-5 text-xs font-bold text-[#14202a]"
                >
                  <Maximize2 size={14} />
                  Allow Full Focus Mode
                </button>
                <button
                  type="button"
                  onClick={() => void activateFullFocus(false)}
                  className="inline-flex min-h-[42px] items-center rounded-full bg-white/15 px-4 text-xs font-semibold text-white hover:bg-white/25"
                >
                  Timer only
                </button>
                <button
                  type="button"
                  onClick={() => setAskFocusModal(false)}
                  className="inline-flex min-h-[42px] items-center rounded-full px-3 text-xs text-white/75 hover:text-white"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Upcoming Exam Countdown Card */}
      <section className="cb-pane col-span-12 flex flex-col gap-4 p-6 lg:col-span-6">
        <header className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-[17px] font-semibold">
            <Calendar size={18} aria-hidden="true" className="text-[var(--cb-primary)]" />
            Upcoming exam countdown
          </h2>
          <span className="cb-faint text-xs">{exams.length} scheduled</span>
        </header>

        <ul className="m-0 grid list-none gap-2 p-0">
          {exams.length === 0 ? (
            <li className="cb-well rounded-2xl p-6 text-center text-[13px] cb-muted">
              No exams added yet. Add an upcoming exam date below to see days remaining.
            </li>
          ) : (
            [...exams]
              .sort((a, b) => a.date.localeCompare(b.date))
              .map((exam) => {
                const left = daysBetween(todayStr, exam.date);
                const badge =
                  left === null
                    ? exam.date
                    : left < 0
                      ? "Passed"
                      : left === 0
                        ? "Today"
                        : `${left} ${left === 1 ? "day" : "days"} left`;
                return (
                  <li
                    key={exam.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[var(--cb-glass-2)] px-4 py-3 shadow-[inset_0_0_0_1px_var(--cb-line)]"
                  >
                    <div>
                      <b className="block text-[14px] font-semibold">{exam.title}</b>
                      <span className="cb-faint text-xs">{exam.date}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-[var(--cb-primary-soft)] px-3 py-1 text-xs font-semibold text-[var(--cb-primary-ink)]">
                        {badge}
                      </span>
                      <button
                        type="button"
                        aria-label={`Remove ${exam.title}`}
                        onClick={() => onRemoveExam(exam.id)}
                        className="cb-btn cb-btn-ghost cb-btn-sm"
                      >
                        Remove
                      </button>
                    </div>
                  </li>
                );
              })
          )}
        </ul>

        <form
          onSubmit={handleAddExam}
          noValidate
          className="mt-auto grid gap-3 border-t border-[var(--cb-line)] pt-4 sm:grid-cols-[1fr_170px_auto] sm:items-end"
        >
          <label className="grid gap-1">
            <span className="cb-muted text-xs font-semibold">Exam name</span>
            <input
              type="text"
              className="cb-input"
              placeholder="Science Unit Test"
              value={examTitle}
              onChange={(e) => {
                setExamTitle(e.target.value);
                setExamErr(null);
              }}
            />
          </label>
          <label className="grid gap-1">
            <span className="cb-muted text-xs font-semibold">Exam date</span>
            <input
              type="date"
              className="cb-input"
              value={examDate}
              onChange={(e) => {
                setExamDate(e.target.value);
                setExamErr(null);
              }}
            />
          </label>
          <button type="submit" className="cb-btn cb-btn-ink">
            Add exam
          </button>
        </form>
        {examErr && (
          <p role="alert" className="text-xs font-semibold text-[var(--cb-down)]">
            {examErr}
          </p>
        )}
      </section>
    </div>
  );
}
