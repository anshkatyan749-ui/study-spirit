import { useState, type FormEvent } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  BellRing,
  BookOpenCheck,
  BrainCircuit,
  GraduationCap,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { StudySpiritLogo } from "@/components/ui/SubjectLogos";
import { StreakFlame } from "@/components/ui/StreakFlame";
import { EXPO } from "@/components/ui/corbel-primitives";
import {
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

export interface LandingProfilePayload {
  firstName: string;
  lastName: string;
  fullName: string;
  academicTrack: string;
}

export function LandingGate({
  onEnter,
  onSkipGuest,
}: {
  onEnter: (profile: LandingProfilePayload) => void;
  onSkipGuest: () => void;
}) {
  const reduce = useReducedMotion();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [academicTrack, setAcademicTrack] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [errors, setErrors] = useState<{
    firstName?: string;
    lastName?: string;
    academicTrack?: string;
  }>({});

  const checkLive = (f: string, l: string, t: string) => {
    const nameRes = validateStudentName(f, l);
    const trackRes = validateAcademicTrack(t);
    setErrors({
      firstName: nameRes.errors.firstName,
      lastName: nameRes.errors.lastName,
      academicTrack: trackRes.ok ? undefined : trackRes.error,
    });
    return { nameRes, trackRes };
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    const { nameRes, trackRes } = checkLive(firstName, lastName, academicTrack);
    if (
      !nameRes.ok ||
      !nameRes.first ||
      !nameRes.last ||
      !nameRes.fullName ||
      !trackRes.ok ||
      !trackRes.value
    ) {
      return;
    }
    onEnter({
      firstName: nameRes.first,
      lastName: nameRes.last,
      fullName: nameRes.fullName,
      academicTrack: trackRes.value,
    });
  };

  return (
    <div className="relative mx-auto flex min-h-screen w-full max-w-[1160px] flex-col px-4 pb-24 pt-4 sm:px-6 lg:px-8">
      {/* Landing Header */}
      <motion.header
        initial={reduce ? false : { opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: EXPO }}
        className="flex flex-wrap items-center justify-between gap-3 py-2"
      >
        <div className="flex items-center gap-3">
          <StudySpiritLogo size={42} />
          <div>
            <span className="block text-[20px] font-bold leading-tight tracking-[-0.025em]">
              Study Spirit
            </span>
            <span className="font-cursive block text-[19px] leading-none text-[var(--cb-primary-ink)]">
              Smart Study Planner · IAIB 2026
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <a
            href="#landing-features"
            className="cb-btn cb-btn-ghost cb-btn-sm hidden sm:inline-flex"
          >
            Features
          </a>
          <button
            type="button"
            onClick={onSkipGuest}
            className="cb-btn cb-btn-sm"
          >
            Open as Guest
          </button>
        </div>
      </motion.header>

      {/* Hero + Opening Ask Bar */}
      <section className="mt-6 grid items-center gap-6 lg:mt-10 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] lg:gap-10">
        {/* Hero Left Copy */}
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: EXPO }}
          className="grid gap-5"
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--cb-primary-soft)] px-3.5 py-1 text-xs font-bold text-[var(--cb-primary-ink)]">
              <Sparkles size={13} aria-hidden="true" />
              Zero login · 100% browser-saved
            </span>
            <StreakFlame days={0} compact />
          </div>

          <div>
            <h1 className="text-[34px] font-semibold leading-[1.06] tracking-[-0.035em] sm:text-[46px]">
              Know where your study hours go—
              <span className="font-cursive block pt-1 text-[38px] font-bold text-[var(--cb-primary-ink)] sm:text-[50px]">
                before exam week hits.
              </span>
            </h1>
            <p className="cb-muted mt-3 max-w-[540px] text-[15px] leading-relaxed sm:text-[16px]">
              Log daily study blocks with confidence ratings, spot weak or neglected subjects automatically, turn PDFs, images, or notes into interactive quizzes and mind maps, and protect focus with deep-work sprints.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="cb-tile cb-sky p-3.5">
              <strong className="block font-mono text-[20px] font-bold">0 → Lit</strong>
              <span className="cb-muted text-xs">
                Flame ignites on your first log, timer, or quiz
              </span>
            </div>
            <div className="cb-tile cb-mint p-3.5">
              <strong className="block font-mono text-[20px] font-bold">5–30 Q</strong>
              <span className="cb-muted text-xs">
                Quizzes &amp; mind maps from PDFs, photos &amp; notes
              </span>
            </div>
            <div className="cb-tile cb-coral col-span-2 p-3.5 sm:col-span-1">
              <strong className="block font-mono text-[20px] font-bold">F1–F6</strong>
              <span className="cb-muted text-xs">
                Smart 3-day inactivity &amp; target alerts
              </span>
            </div>
          </div>
        </motion.div>

        {/* Hero Right: Opening Ask Bar Card */}
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 20, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.65, ease: EXPO, delay: 0.08 }}
          className="cb-pane p-5 sm:p-7"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[20px] font-bold tracking-[-0.02em]">
                Start your clean workspace
              </h2>
              <p className="cb-faint mt-0.5 text-[13px]">
                Tell us your name and class or target exam to personalize your top-left workspace badge.
              </p>
            </div>
            <span className="grid h-10 w-10 flex-none place-items-center rounded-2xl bg-[var(--cb-primary-soft)] text-[var(--cb-primary-ink)]">
              <GraduationCap size={20} aria-hidden="true" />
            </span>
          </div>

          <form onSubmit={handleSubmit} noValidate className="mt-5 grid gap-3.5">
            <div className="grid gap-3 sm:grid-cols-2">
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
                    if (submitted) checkLive(v, lastName, academicTrack);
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
                    if (submitted) checkLive(firstName, v, academicTrack);
                  }}
                />
                {errors.lastName && (
                  <span role="alert" className="text-[12px] font-semibold text-[var(--cb-down)]">
                    {errors.lastName}
                  </span>
                )}
              </label>
            </div>

            {/* Class or Exam Ask Field */}
            <div className="grid gap-1.5">
              <label htmlFor="landing-track-input" className="cb-muted text-[12.5px] font-semibold">
                Which class are you in, or which exam are you preparing for?{" "}
                <span aria-hidden="true">*</span>
              </label>
              <input
                id="landing-track-input"
                type="text"
                placeholder="e.g. Class 10 CBSE, JEE Main, NEET, Board Exams..."
                className="cb-input"
                value={academicTrack}
                aria-invalid={Boolean(errors.academicTrack)}
                onChange={(e) => {
                  const v = e.target.value;
                  setAcademicTrack(v);
                  if (submitted) checkLive(firstName, lastName, v);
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
                        if (submitted) checkLive(firstName, lastName, preset);
                      }}
                      className={`rounded-full px-2.5 py-1 text-[11.5px] font-semibold transition-colors ${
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

            <div className="mt-1 flex flex-col gap-2 sm:flex-row sm:items-center">
              <button type="submit" className="cb-btn cb-btn-ink flex-1">
                <span>Enter Study Spirit</span>
                <ArrowRight size={16} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onSkipGuest}
                className="cb-btn cb-btn-ghost"
              >
                Continue as Guest
              </button>
            </div>
          </form>

          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-[var(--cb-line)] pt-3.5 text-[12px] cb-faint">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck size={14} aria-hidden="true" />
              Starts clean at 0 hours (no fake data)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Sparkles size={14} aria-hidden="true" />
              Strict anti-spam input checks
            </span>
          </div>
        </motion.div>
      </section>

      {/* Feature Showcase Grid */}
      <section
        id="landing-features"
        aria-label="Study Spirit capabilities"
        className="mt-10 grid gap-3.5 sm:grid-cols-2 lg:mt-14 lg:grid-cols-4"
      >
        <article className="cb-tile cb-sky grid gap-2 p-5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/60">
            <BookOpenCheck size={18} aria-hidden="true" />
          </span>
          <h3 className="text-[15.5px] font-bold">Smart Study Ledger</h3>
          <p className="cb-muted text-[13px] leading-relaxed">
            Log minutes &amp; 1–5 confidence, edit or undo anytime, and inspect newest-first history across browser refreshes.
          </p>
        </article>

        <article className="cb-tile cb-lemon grid gap-2 p-5">
          <div className="flex items-center justify-between">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/60">
              <BellRing size={18} aria-hidden="true" />
            </span>
            <StreakFlame days={1} compact />
          </div>
          <h3 className="text-[15.5px] font-bold">Instant Fire Streak &amp; Alerts</h3>
          <p className="cb-muted text-[13px] leading-relaxed">
            Your colourless flame comes alive the second you log a session, run a focus timer, or generate a quiz.
          </p>
        </article>

        <article className="cb-tile cb-mint grid gap-2 p-5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/60">
            <BrainCircuit size={18} aria-hidden="true" />
          </span>
          <h3 className="text-[15.5px] font-bold">Notes → Quiz &amp; Mind Map</h3>
          <p className="cb-muted text-[13px] leading-relaxed">
            Turn pasted notes, PDFs, photo OCR, local videos, or YouTube links into 5–30 timed questions and visual mind maps.
          </p>
        </article>

        <article className="cb-tile cb-coral grid gap-2 p-5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/60">
            <ShieldAlert size={18} aria-hidden="true" />
          </span>
          <h3 className="text-[15.5px] font-bold">Full Focus Lockdown</h3>
          <p className="cb-muted text-[13px] leading-relaxed">
            Fullscreen sprints, tab-switch alerts, browser notifications, and an optional Chrome Extension to close social media tabs.
          </p>
        </article>
      </section>
    </div>
  );
}
