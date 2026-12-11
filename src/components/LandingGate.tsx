import { useState, type FormEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  BellRing,
  BookOpenCheck,
  BrainCircuit,
  Check,
  Cookie,
  GraduationCap,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { StreakFlame } from "@/components/ui/StreakFlame";
import { SubjectBadge } from "@/components/ui/SubjectLogos";
import { EXPO } from "@/components/ui/corbel-primitives";
import {
  DEFAULT_SUBJECTS,
  setCookie,
  validateAcademicTrack,
  validateStudentName,
} from "@/lib/study-logic";

const TRACK_PRESETS = [
  "Class 9",
  "Class 10",
  "Class 11",
  "Class 12",
  "Board Exams",
  "JEE / NEET",
  "College",
  "UPSC / Competitive",
];

const WEAK_SUBJECT_OPTIONS = [
  ...DEFAULT_SUBJECTS,
  "Physics",
  "Chemistry",
  "Biology",
];

export interface LandingProfilePayload {
  firstName: string;
  lastName: string;
  fullName: string;
  academicTrack: string;
  weakestSubjects: string[];
  notificationsEnabled: boolean;
}

export function LandingGate({
  onEnter,
  onSkipGuest,
}: {
  onEnter: (profile: LandingProfilePayload) => void;
  onSkipGuest: () => void;
}) {
  const reduce = useReducedMotion();
  const [step, setStep] = useState<"landing" | "onboarding">("landing");

  // Onboarding form state
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [academicTrack, setAcademicTrack] = useState("");
  const [weakSubjects, setWeakSubjects] = useState<string[]>(["Science"]);
  const [customSubject, setCustomSubject] = useState("");
  const [cookieChoice, setCookieChoice] = useState<"all" | "essential">("all");
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | "unsupported">(() => {
    if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
    return Notification.permission;
  });

  const [submitted, setSubmitted] = useState(false);
  const [errors, setErrors] = useState<{
    firstName?: string;
    lastName?: string;
    academicTrack?: string;
    weakSubjects?: string;
  }>({});

  const checkLive = (f: string, l: string, t: string, w: string[]) => {
    const nameRes = validateStudentName(f, l);
    const trackRes = validateAcademicTrack(t);
    const weakErr =
      w.length === 0 ? "Select at least one subject you want to strengthen." : undefined;
    setErrors({
      firstName: nameRes.errors.firstName,
      lastName: nameRes.errors.lastName,
      academicTrack: trackRes.ok ? undefined : trackRes.error,
      weakSubjects: weakErr,
    });
    return { nameRes, trackRes, weakValid: w.length > 0 };
  };

  const toggleWeakSubject = (subj: string) => {
    setWeakSubjects((prev) => {
      const exists = prev.some((s) => s.toLowerCase() === subj.toLowerCase());
      const next = exists
        ? prev.filter((s) => s.toLowerCase() !== subj.toLowerCase())
        : [...prev, subj];
      if (submitted) checkLive(firstName, lastName, academicTrack, next);
      return next;
    });
  };

  const addCustomWeakSubject = () => {
    const clean = customSubject.trim().replace(/\s+/g, " ");
    if (!clean || clean.length < 2 || /[<>/{}[\]\\;=$@0-9]/.test(clean)) return;
    const formatted = clean.charAt(0).toUpperCase() + clean.slice(1);
    if (!weakSubjects.some((s) => s.toLowerCase() === formatted.toLowerCase())) {
      const next = [...weakSubjects, formatted];
      setWeakSubjects(next);
      if (submitted) checkLive(firstName, lastName, academicTrack, next);
    }
    setCustomSubject("");
  };

  const handleRequestNotifications = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setNotifPerm("unsupported");
      return;
    }
    try {
      const result = await Notification.requestPermission();
      setNotifPerm(result);
      if (result === "granted") {
        try {
          localStorage.setItem("studyspirit_notify_enabled", "true");
        } catch {
          // ignore
        }
      }
    } catch {
      // ignore permission prompt error
    }
  };

  const handleSubmitOnboarding = (e: FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    const { nameRes, trackRes, weakValid } = checkLive(
      firstName,
      lastName,
      academicTrack,
      weakSubjects
    );
    if (
      !nameRes.ok ||
      !nameRes.first ||
      !nameRes.last ||
      !nameRes.fullName ||
      !trackRes.ok ||
      !trackRes.value ||
      !weakValid
    ) {
      return;
    }

    setCookie("studyspirit_consent", cookieChoice, 180);
    onEnter({
      firstName: nameRes.first,
      lastName: nameRes.last,
      fullName: nameRes.fullName,
      academicTrack: trackRes.value,
      weakestSubjects: weakSubjects,
      notificationsEnabled: notifPerm === "granted",
    });
  };

  return (
    <div className="relative mx-auto flex min-h-screen w-full max-w-[1160px] flex-col px-4 pb-24 pt-4 sm:px-6 lg:px-8">
      {/* Clean Typographic Header (No dark box badge) */}
      <motion.header
        initial={reduce ? false : { opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: EXPO }}
        className="flex flex-wrap items-center justify-between gap-3 py-2"
      >
        <button
          type="button"
          onClick={() => setStep("landing")}
          className="flex items-baseline gap-2.5 text-left"
        >
          <span className="text-[22px] font-bold tracking-[-0.03em] sm:text-[25px]">
            Study Spirit
          </span>
          <span className="font-cursive text-[21px] font-semibold leading-none text-[var(--cb-primary-ink)]">
            smart study planner
          </span>
        </button>

        <div className="flex items-center gap-2">
          {step === "landing" ? (
            <>
              <a
                href="#landing-features"
                className="cb-btn cb-btn-ghost cb-btn-sm hidden sm:inline-flex"
              >
                Features
              </a>
              <button
                type="button"
                onClick={onSkipGuest}
                className="cb-btn cb-btn-ghost cb-btn-sm"
              >
                Guest Demo
              </button>
              <button
                type="button"
                onClick={() => setStep("onboarding")}
                className="cb-btn cb-btn-ink cb-btn-sm"
              >
                <span>Get Started</span>
                <ArrowRight size={15} aria-hidden="true" />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setStep("landing")}
              className="cb-btn cb-btn-sm"
            >
              <ArrowLeft size={15} aria-hidden="true" />
              <span>Back to Landing</span>
            </button>
          )}
        </div>
      </motion.header>

      <AnimatePresence mode="wait">
        {step === "landing" ? (
          /* STEP 1: Pure Landing Page (shown first on every visit) */
          <motion.div
            key="landing-view"
            initial={reduce ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? undefined : { opacity: 0, y: -10 }}
            transition={{ duration: 0.4, ease: EXPO }}
            className="mt-8 grid gap-10 lg:mt-12"
          >
            <section className="grid items-center gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
              <div className="grid gap-5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--cb-primary-soft)] px-3.5 py-1 text-xs font-bold text-[var(--cb-primary-ink)]">
                    <Sparkles size={13} aria-hidden="true" />
                    IAIB 2026 · No Login Required
                  </span>
                  <StreakFlame days={4} compact />
                </div>

                <div>
                  <h1 className="text-[36px] font-semibold leading-[1.06] tracking-[-0.035em] sm:text-[50px]">
                    Turn daily study logs into{" "}
                    <span className="font-cursive block pt-1 text-[42px] font-bold text-[var(--cb-primary-ink)] sm:text-[56px]">
                      clear weekly momentum.
                    </span>
                  </h1>
                  <p className="cb-muted mt-3 max-w-[560px] text-[15.5px] leading-relaxed sm:text-[16.5px]">
                    Stop guessing which subject needs revision. Track study hours, catch weak topics early, turn PDFs, photos, or YouTube links into timed quizzes &amp; mind maps, and lock out distractions with Focus Mode.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setStep("onboarding")}
                    className="cb-btn cb-btn-ink px-7 text-[15px]"
                  >
                    <span>Get Started</span>
                    <ArrowRight size={17} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={onSkipGuest}
                    className="cb-btn"
                  >
                    Explore Demo Dashboard
                  </button>
                </div>
              </div>

              {/* Landing Live Preview Visual Showcase */}
              <div className="cb-pane grid gap-3.5 p-5 sm:p-6">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider cb-faint">
                    Live Study Snapshot
                  </span>
                  <StreakFlame days={4} />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="cb-tile cb-sky p-4">
                    <span className="cb-muted text-xs font-semibold">Last 7 days</span>
                    <b className="mt-1 block font-mono text-[24px] font-bold leading-none">
                      3.0 h
                    </b>
                    <span className="cb-faint mt-1 block text-[11.5px]">Target: 10 h/week</span>
                  </div>
                  <div className="cb-tile cb-coral p-4">
                    <span className="cb-muted text-xs font-semibold">Needs revision</span>
                    <div className="mt-1 flex items-center gap-2">
                      <SubjectBadge subject="Science" size="sm" />
                      <b className="text-[19px] font-bold leading-none">Science</b>
                    </div>
                    <span className="cb-faint mt-1 block text-[11.5px]">Confidence 2.0 / 5</span>
                  </div>
                </div>

                <div className="rounded-2xl bg-[var(--cb-down-soft)] p-3.5 text-[13px] text-[var(--cb-down)]">
                  <strong className="block font-bold">
                    &ldquo;You haven&rsquo;t studied Science for 3 days. Time to revise it!&rdquo;
                  </strong>
                  <span className="mt-0.5 block text-xs opacity-85">
                    Alerts clear automatically as soon as you log a Science session.
                  </span>
                </div>

                <div className="flex items-center justify-between rounded-2xl bg-[var(--cb-well)] px-4 py-3 text-[13px]">
                  <span className="font-semibold">Notes / PDF / Image → Quiz &amp; Mind Map</span>
                  <span className="rounded-full bg-[var(--cb-mint)] px-2.5 py-0.5 font-mono text-xs font-bold text-[#14202a]">
                    5–30 Q
                  </span>
                </div>
              </div>
            </section>

            {/* 4 Colorful Feature Cards */}
            <section
              id="landing-features"
              aria-label="Study Spirit capabilities"
              className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4"
            >
              <article className="cb-tile cb-sky grid gap-2 p-5">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/60">
                  <BookOpenCheck size={18} aria-hidden="true" />
                </span>
                <h2 className="text-[15.5px] font-bold">Smart Study Ledger</h2>
                <p className="cb-muted text-[13px] leading-relaxed">
                  Log minutes &amp; 1–5 confidence, edit or undo anytime, and inspect newest-first history across browser refreshes.
                </p>
              </article>

              <article className="cb-tile cb-lemon grid gap-2 p-5">
                <div className="flex items-center justify-between">
                  <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/60">
                    <BellRing size={18} aria-hidden="true" />
                  </span>
                  <StreakFlame days={0} compact />
                </div>
                <h2 className="text-[15.5px] font-bold">Fire Streak &amp; Alerts</h2>
                <p className="cb-muted text-[13px] leading-relaxed">
                  Starts with a crisp colourless flame and ignites live whenever you log, focus, or run a quiz.
                </p>
              </article>

              <article className="cb-tile cb-mint grid gap-2 p-5">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/60">
                  <BrainCircuit size={18} aria-hidden="true" />
                </span>
                <h2 className="text-[15.5px] font-bold">Notes → Quiz &amp; Mind Map</h2>
                <p className="cb-muted text-[13px] leading-relaxed">
                  Turn pasted notes, PDFs, image OCR, local videos, or YouTube links into 5–30 timed questions and visual mind maps.
                </p>
              </article>

              <article className="cb-tile cb-coral grid gap-2 p-5">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/60">
                  <ShieldAlert size={18} aria-hidden="true" />
                </span>
                <h2 className="text-[15.5px] font-bold">Full Focus Lockdown</h2>
                <p className="cb-muted text-[13px] leading-relaxed">
                  Fullscreen sprints, tab-switch alerts, browser notifications, and an optional Chrome Extension to close social media tabs.
                </p>
              </article>
            </section>
          </motion.div>
        ) : (
          /* STEP 2: Guided Onboarding Form (triggered after clicking "Get Started") */
          <motion.section
            key="onboarding-view"
            initial={reduce ? false : { opacity: 0, y: 18, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? undefined : { opacity: 0, y: -10 }}
            transition={{ duration: 0.45, ease: EXPO }}
            className="mx-auto mt-6 w-full max-w-[680px]"
          >
            <div className="cb-pane p-5 sm:p-8">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="font-cursive text-[22px] font-semibold text-[var(--cb-primary-ink)]">
                    Step 2 of 2 · Personalize your planner
                  </span>
                  <h1 className="mt-0.5 text-[26px] font-semibold leading-tight tracking-[-0.03em] sm:text-[32px]">
                    Tell us a bit about your studies
                  </h1>
                  <p className="cb-muted mt-1 text-[13.5px]">
                    Fill in your details and permissions below, then jump straight into your interactive dashboard.
                  </p>
                </div>
                <span className="grid h-11 w-11 flex-none place-items-center rounded-2xl bg-[var(--cb-primary-soft)] text-[var(--cb-primary-ink)]">
                  <GraduationCap size={22} aria-hidden="true" />
                </span>
              </div>

              <form onSubmit={handleSubmitOnboarding} noValidate className="mt-6 grid gap-5">
                {/* 1. First Name & Last Name */}
                <div className="grid gap-3.5 sm:grid-cols-2">
                  <label className="grid gap-1">
                    <span className="cb-muted text-[12.5px] font-semibold">
                      First name <span aria-hidden="true">*</span>
                    </span>
                    <input
                      type="text"
                      autoComplete="given-name"
                      placeholder="Riya"
                      className="cb-input"
                      value={firstName}
                      aria-invalid={Boolean(errors.firstName)}
                      onChange={(e) => {
                        const v = e.target.value;
                        setFirstName(v);
                        if (submitted) checkLive(v, lastName, academicTrack, weakSubjects);
                      }}
                    />
                    {errors.firstName && (
                      <span role="alert" className="text-[12px] font-semibold text-[var(--cb-down)]">
                        {errors.firstName}
                      </span>
                    )}
                  </label>

                  <label className="grid gap-1">
                    <span className="cb-muted text-[12.5px] font-semibold">
                      Last name <span aria-hidden="true">*</span>
                    </span>
                    <input
                      type="text"
                      autoComplete="family-name"
                      placeholder="Sharma"
                      className="cb-input"
                      value={lastName}
                      aria-invalid={Boolean(errors.lastName)}
                      onChange={(e) => {
                        const v = e.target.value;
                        setLastName(v);
                        if (submitted) checkLive(firstName, v, academicTrack, weakSubjects);
                      }}
                    />
                    {errors.lastName && (
                      <span role="alert" className="text-[12px] font-semibold text-[var(--cb-down)]">
                        {errors.lastName}
                      </span>
                    )}
                  </label>
                </div>

                {/* 2. Class or Exam Preparing For */}
                <div className="grid gap-1.5">
                  <label htmlFor="onboarding-track-input" className="cb-muted text-[12.5px] font-semibold">
                    Which class are you in, or which exam are you preparing for?{" "}
                    <span aria-hidden="true">*</span>
                  </label>
                  <input
                    id="onboarding-track-input"
                    type="text"
                    placeholder="e.g. Class 10 CBSE, JEE Main, NEET, Board Exams..."
                    className="cb-input"
                    value={academicTrack}
                    aria-invalid={Boolean(errors.academicTrack)}
                    onChange={(e) => {
                      const v = e.target.value;
                      setAcademicTrack(v);
                      if (submitted) checkLive(firstName, lastName, v, weakSubjects);
                    }}
                  />
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {TRACK_PRESETS.map((preset) => {
                      const selected = academicTrack.toLowerCase() === preset.toLowerCase();
                      return (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => {
                            setAcademicTrack(preset);
                            if (submitted) checkLive(firstName, lastName, preset, weakSubjects);
                          }}
                          className={`rounded-full px-3 py-1 text-[11.5px] font-semibold transition-colors ${
                            selected
                              ? "bg-[var(--cb-pill)] text-[var(--cb-on-pill)]"
                              : "bg-[var(--cb-well)] text-[var(--cb-muted)] hover:text-[var(--cb-text)]"
                          }`}
                        >
                          {preset}
                        </button>
                      );
                    })}
                  </div>
                  {errors.academicTrack && (
                    <span role="alert" className="text-[12px] font-semibold text-[var(--cb-down)]">
                      {errors.academicTrack}
                    </span>
                  )}
                </div>

                {/* 3. Weakest Subjects */}
                <div className="grid gap-2">
                  <span className="cb-muted text-[12.5px] font-semibold">
                    Which is your weakest subject(s)? <span aria-hidden="true">*</span>
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {Array.from(new Set([...WEAK_SUBJECT_OPTIONS, ...weakSubjects])).map((subj) => {
                      const on = weakSubjects.some((s) => s.toLowerCase() === subj.toLowerCase());
                      return (
                        <button
                          key={subj}
                          type="button"
                          aria-pressed={on}
                          onClick={() => toggleWeakSubject(subj)}
                          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12.5px] font-semibold transition-all ${
                            on
                              ? "bg-[var(--cb-pill)] text-[var(--cb-on-pill)] shadow-sm"
                              : "bg-[var(--cb-glass-2)] text-[var(--cb-muted)] shadow-[inset_0_0_0_1px_var(--cb-line)] hover:text-[var(--cb-text)]"
                          }`}
                        >
                          {on && <Check size={13} aria-hidden="true" />}
                          {subj}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      className="cb-input"
                      placeholder="Add another subject (e.g. Economics)"
                      value={customSubject}
                      onChange={(e) => setCustomSubject(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addCustomWeakSubject();
                        }
                      }}
                    />
                    <button
                      type="button"
                      onClick={addCustomWeakSubject}
                      className="cb-btn cb-btn-sm"
                    >
                      Add
                    </button>
                  </div>
                  {errors.weakSubjects && (
                    <span role="alert" className="text-[12px] font-semibold text-[var(--cb-down)]">
                      {errors.weakSubjects}
                    </span>
                  )}
                </div>

                {/* 4. Permissions (Notifications & Cookies) */}
                <div className="grid gap-3 rounded-2xl bg-[var(--cb-well)] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <b className="flex items-center gap-1.5 text-[13.5px] font-semibold">
                        <Bell size={15} className="text-[var(--cb-primary)]" aria-hidden="true" />
                        Device study &amp; streak notifications
                      </b>
                      <p className="cb-faint text-[12px]">
                        Get reminders when it&rsquo;s time to revise or protect your streak.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleRequestNotifications()}
                      className={`cb-btn cb-btn-sm ${
                        notifPerm === "granted" ? "bg-[var(--cb-up-soft)] text-[var(--cb-up)]" : ""
                      }`}
                    >
                      {notifPerm === "granted"
                        ? "Notifications Allowed"
                        : notifPerm === "denied"
                          ? "Permission Blocked"
                          : notifPerm === "unsupported"
                            ? "Not Supported Here"
                            : "Allow Notifications"}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--cb-line)] pt-3">
                    <div className="min-w-0 flex-1">
                      <b className="flex items-center gap-1.5 text-[13.5px] font-semibold">
                        <Cookie size={15} className="text-[var(--cb-primary)]" aria-hidden="true" />
                        Browser cookies &amp; local memory
                      </b>
                      <p className="cb-faint text-[12px]">
                        Keeps your name, streak, and study logs saved offline in your browser.
                      </p>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        aria-pressed={cookieChoice === "all"}
                        onClick={() => setCookieChoice("all")}
                        className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                          cookieChoice === "all"
                            ? "bg-[var(--cb-pill)] text-[var(--cb-on-pill)]"
                            : "bg-[var(--cb-glass-2)] cb-muted"
                        }`}
                      >
                        Allow all
                      </button>
                      <button
                        type="button"
                        aria-pressed={cookieChoice === "essential"}
                        onClick={() => setCookieChoice("essential")}
                        className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                          cookieChoice === "essential"
                            ? "bg-[var(--cb-pill)] text-[var(--cb-on-pill)]"
                            : "bg-[var(--cb-glass-2)] cb-muted"
                        }`}
                      >
                        Essential only
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button type="submit" className="cb-btn cb-btn-ink flex-1 text-[14.5px]">
                    <span>Enter Dashboard</span>
                    <ArrowRight size={16} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={onSkipGuest}
                    className="cb-btn cb-btn-ghost"
                  >
                    Skip as Guest
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-4 border-t border-[var(--cb-line)] pt-3 text-[11.5px] cb-faint">
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck size={14} aria-hidden="true" />
                    Loaded with interactive demo data so you can explore right away
                  </span>
                </div>
              </form>
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}
