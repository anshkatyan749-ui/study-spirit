import { useState, type FormEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Bell,
  BellRing,
  BookOpen,
  BookOpenCheck,
  BrainCircuit,
  Check,
  ChevronDown,
  Cookie,
  Filter,
  GraduationCap,
  ShieldAlert,
  ShieldCheck,
  Target,
} from "lucide-react";
import { ColdEmailCrowdHero } from "@/components/ui/cold-email-crowd-hero";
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

const FAQ_ITEMS = [
  {
    q: "Do I need an account or password to use Study Spirit?",
    a: "No. Everything—your study logs, weekly hour targets, exam countdowns, and streaks—is saved directly in your browser's localStorage and cookies. Anyone with the link can open and use it immediately.",
  },
  {
    q: "How do the Smart Alerts know what I should revise next?",
    a: "Study Spirit continuously scans the last 7 days of your logs. If a core subject like Science hasn't been studied for 3 days, or has the lowest confidence rating, an urgent reminder surfaces on your dashboard and disappears the moment you log a new session.",
  },
  {
    q: "How does the Quiz & Mind Map Studio work with PDFs, photos, or videos?",
    a: "You can paste study notes, upload PDFs (parsed offline via PDF.js), upload photos of handwritten/printed notes (scanned with in-browser OCR via Tesseract.js), drop local video files, or link a YouTube video. Choose 5–30 questions, Easy/Medium/Hard, and an optional timer—plus an instant visual Mind Map.",
  },
  {
    q: "Can Focus Mode really block Instagram and distracting tabs?",
    a: "Inside the webpage, Focus Lockdown activates Fullscreen, Screen Wake Lock, and instant tab-switch alerts. For closing distracting tabs like Instagram, TikTok, or YouTube Shorts automatically on desktop Chrome/Edge, the repository also includes a ready-to-load Manifest V3 Chrome Extension.",
  },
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
  const [openFaq, setOpenFaq] = useState<number | null>(0);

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

  const goOnboarding = () => {
    setStep("onboarding");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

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
    <AnimatePresence mode="wait">
      {step === "landing" ? (
        <motion.div
          key="full-landing-page"
          initial={reduce ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={reduce ? undefined : { opacity: 0 }}
          transition={{ duration: 0.35 }}
          className="min-h-screen w-full bg-[#f5f9f4] text-[#37352f]"
        >
          {/* Section 1: Animated Crowd Hero */}
          <ColdEmailCrowdHero
            onGetStarted={goOnboarding}
            onExploreDemo={onSkipGuest}
          />

          {/* Section 2: How Study Spirit Works in 3 Steps */}
          <section
            id="how-it-works"
            className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6 lg:py-24"
          >
            <div className="mx-auto max-w-[680px] text-center">
              <span className="inline-flex items-center gap-2 rounded-full bg-[#e6f1eb] px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-[#256b4c]">
                3-step study workflow
              </span>
              <h2
                className="mt-4 text-[32px] font-normal leading-[1.1] tracking-[-0.025em] sm:text-[46px]"
                style={{ fontFamily: '"Source Serif 4", ui-serif, Georgia, serif' }}
              >
                From scattered study hours to{" "}
                <em className="text-[#2e7d5b]">steady weekly mastery</em>
              </h2>
              <p className="mt-3 text-[15.5px] leading-relaxed text-[#6b6a65]">
                No login walls, no bloated setup. Answer four quick questions, inspect your study balance, and let real-time alerts keep every subject moving forward.
              </p>
            </div>

            <div className="mt-12 grid gap-5 md:grid-cols-3">
              {[
                {
                  num: "01",
                  title: "Set your academic baseline",
                  desc: "Click Get Started to add your name, class or target exam (CBSE, JEE, NEET, Boards), weakest subjects, and optional study notification reminders.",
                  tag: "20-second setup",
                },
                {
                  num: "02",
                  title: "Log sessions or quiz your notes",
                  desc: "Record study minutes and 1–5 confidence ratings in seconds—or upload PDFs, photos of handwritten notes, or YouTube links to auto-generate quizzes and mind maps.",
                  tag: "F1 – F5 + AI Studio",
                },
                {
                  num: "03",
                  title: "Fix weak spots before exams",
                  desc: "See your 7-day hours vs goal, weakest subject radar, 3-day inactivity alerts, animated streak flame, and distraction-free Focus Lockdown sprints.",
                  tag: "Live alerts & focus",
                },
              ].map((item, idx) => (
                <motion.article
                  key={item.num}
                  initial={reduce ? false : { opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-60px" }}
                  transition={{ duration: 0.5, ease: EXPO, delay: idx * 0.08 }}
                  className="flex flex-col justify-between rounded-3xl border border-[#37352f]/10 bg-white p-6 shadow-[0_18px_40px_-28px_rgba(30,40,35,0.28)]"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-sm font-bold text-[#256b4c]">
                        STEP {item.num}
                      </span>
                      <span className="rounded-full bg-[#e6f1eb] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#256b4c]">
                        {item.tag}
                      </span>
                    </div>
                    <h3 className="mt-4 text-[19px] font-bold tracking-[-0.02em]">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-[14px] leading-relaxed text-[#6b6a65]">
                      {item.desc}
                    </p>
                  </div>
                </motion.article>
              ))}
            </div>
          </section>

          {/* Section 3: Complete Capability Bento (F1–F6 + Bonuses) */}
          <section
            id="features"
            className="border-y border-[#37352f]/10 bg-white/75 py-16 lg:py-24"
          >
            <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="max-w-[640px]">
                  <span className="font-cursive text-[26px] font-semibold text-[#256b4c]">
                    Built for IAIB 2026 &amp; everyday exam prep
                  </span>
                  <h2
                    className="mt-1 text-[30px] font-normal leading-[1.12] tracking-[-0.025em] sm:text-[42px]"
                    style={{ fontFamily: '"Source Serif 4", ui-serif, Georgia, serif' }}
                  >
                    Everything a student needs in one browser tab
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={goOnboarding}
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#2e7d5b] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#256b4c]"
                >
                  <span>Personalize &amp; Launch</span>
                  <ArrowRight size={16} aria-hidden="true" />
                </button>
              </div>

              <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  {
                    icon: BookOpenCheck,
                    tone: "bg-[#e6f1eb] text-[#256b4c]",
                    title: "Validated Study Logger (F1)",
                    body: "Captures Date, Subject, Topic, Minutes (1–1440), and Confidence (1–5) while rejecting blank inputs, negative numbers, future dates, or impossible calendar dates like Feb 30.",
                  },
                  {
                    icon: Filter,
                    tone: "bg-[#e3effa] text-[#1d5578]",
                    title: "Saved History & Filters (F2–F4)",
                    body: "Newest-first session history saved directly in browser localStorage. Search topics, filter by subject or date range, edit via slide-over drawer, or delete with 6-second Undo.",
                  },
                  {
                    icon: BarChart3,
                    tone: "bg-[#fbf3db] text-[#7a5a12]",
                    title: "Goal Progress & Charts (F5)",
                    body: "Set your weekly hours target, watch your progress gauge fill in real time, and inspect interactive subject bar and donut charts across desktop and mobile.",
                  },
                  {
                    icon: BellRing,
                    tone: "bg-[#f8e1da] text-[#9a341d]",
                    title: "Smart Date & Goal Alerts (F6)",
                    body: "Surfaces actionable alerts like \"You haven’t studied Science for 3 days. Time to revise it!\" and \"You’re 7 hours short of this week’s target\"—clearing as soon as you log.",
                  },
                  {
                    icon: BrainCircuit,
                    tone: "bg-[#e6f1eb] text-[#256b4c]",
                    title: "Quiz & Mind Map Studio",
                    body: "Upload PDFs, handwritten note photos (OCR), video files, or YouTube links. Generate 5–30 Easy/Medium/Hard MCQs with optional 15/30/60m timers and visual mind maps.",
                  },
                  {
                    icon: ShieldAlert,
                    tone: "bg-[#e4e4f7] text-[#3730a3]",
                    title: "Focus Lockdown + Extension",
                    body: "Fullscreen study sprints, Screen Wake Lock, tab-switch alerts, browser notifications, and an included Chrome MV3 extension that closes distracting social tabs.",
                  },
                ].map((f) => (
                  <article
                    key={f.title}
                    className="rounded-3xl border border-[#37352f]/10 bg-[#f9fcf8] p-6 transition hover:-translate-y-0.5 hover:bg-white hover:shadow-md"
                  >
                    <span className={`inline-grid h-10 w-10 place-items-center rounded-xl ${f.tone}`}>
                      <f.icon size={20} aria-hidden="true" />
                    </span>
                    <h3 className="mt-4 text-[16.5px] font-bold tracking-[-0.015em]">
                      {f.title}
                    </h3>
                    <p className="mt-2 text-[13.5px] leading-relaxed text-[#6b6a65]">
                      {f.body}
                    </p>
                  </article>
                ))}
              </div>
            </div>
          </section>

          {/* Section 4: Live Interactive Preview Inside the Page */}
          <section
            id="preview"
            className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6 lg:py-24"
          >
            <div className="grid items-center gap-8 rounded-[32px] border border-[#37352f]/10 bg-white p-6 shadow-[0_24px_50px_-30px_rgba(30,40,35,0.3)] sm:p-10 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
              <div className="grid gap-4">
                <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[#fbf3db] px-3 py-1 text-xs font-bold text-[#7a5a12]">
                  <Target size={13} aria-hidden="true" />
                  Pre-loaded interactive demo ready
                </span>
                <h2
                  className="text-[28px] font-normal leading-[1.12] tracking-[-0.025em] sm:text-[38px]"
                  style={{ fontFamily: '"Source Serif 4", ui-serif, Georgia, serif' }}
                >
                  See your weakest subjects &amp; streak{" "}
                  <em className="text-[#2e7d5b]">at a single glance</em>
                </h2>
                <p className="text-[14.5px] leading-relaxed text-[#6b6a65]">
                  When you enter Study Spirit, your dashboard comes loaded with clean sample sessions so every chart, weekly gauge, smart alert, and exam countdown can be explored right away—or cleared to zero in one click.
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={goOnboarding}
                    className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#2e7d5b] px-5 text-sm font-semibold text-white hover:bg-[#256b4c]"
                  >
                    <span>Get Started Now</span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={onSkipGuest}
                    className="inline-flex h-11 items-center rounded-xl border border-[#37352f]/15 px-4 text-sm font-semibold text-[#37352f] hover:bg-[#f5f9f4]"
                  >
                    Open Guest Demo
                  </button>
                </div>
              </div>

              {/* Preview Widget Panel */}
              <div className="grid gap-3.5 rounded-3xl bg-[#f5f9f4] p-5 ring-1 ring-[#37352f]/10">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="grid h-8 w-8 place-items-center rounded-lg bg-[#256b4c] text-xs font-bold text-white">
                      RS
                    </span>
                    <div>
                      <b className="block text-sm">Riya Sharma · Class 10</b>
                      <span className="font-cursive text-base leading-none text-[#256b4c]">
                        Study Spirit
                      </span>
                    </div>
                  </div>
                  <StreakFlame days={4} />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-white p-3.5 ring-1 ring-[#37352f]/8">
                    <span className="text-xs font-semibold text-[#6b6a65]">Studied (7 days)</span>
                    <b className="mt-1 block font-mono text-2xl font-bold text-[#14202a]">3.0 h</b>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#e6f1eb]">
                      <div className="h-full w-[30%] rounded-full bg-[#2e7d5b]" />
                    </div>
                    <span className="mt-1 block text-[11px] text-[#6b6a65]">
                      30% of 10 h weekly target
                    </span>
                  </div>

                  <div className="rounded-2xl bg-white p-3.5 ring-1 ring-[#37352f]/8">
                    <span className="text-xs font-semibold text-[#6b6a65]">Weakest subject</span>
                    <div className="mt-1 flex items-center gap-2">
                      <SubjectBadge subject="Science" size="sm" />
                      <b className="text-lg font-bold text-[#14202a]">Science</b>
                    </div>
                    <span className="mt-2 inline-block rounded-full bg-[#f8e1da] px-2 py-0.5 text-[11px] font-semibold text-[#9a341d]">
                      Avg 2.0 / 5 confidence
                    </span>
                  </div>
                </div>

                <div className="rounded-2xl bg-[#f8e1da] px-4 py-3 text-[12.5px] text-[#9a341d]">
                  <strong className="block font-bold">
                    &ldquo;You haven&rsquo;t studied Science for 3 days. Time to revise it!&rdquo;
                  </strong>
                  <span>7 hours short of your 10h weekly goal.</span>
                </div>
              </div>
            </div>
          </section>

          {/* Section 5: Student & Judge FAQ */}
          <section id="faq" className="mx-auto max-w-[900px] px-4 pb-16 sm:px-6 lg:pb-24">
            <div className="text-center">
              <h2
                className="text-[28px] font-normal tracking-[-0.025em] sm:text-[38px]"
                style={{ fontFamily: '"Source Serif 4", ui-serif, Georgia, serif' }}
              >
                Common questions
              </h2>
              <p className="mt-2 text-[14.5px] text-[#6b6a65]">
                Quick answers for students, parents, and IAIB 2026 evaluators.
              </p>
            </div>

            <div className="mt-8 grid gap-3">
              {FAQ_ITEMS.map((item, idx) => {
                const open = openFaq === idx;
                return (
                  <div
                    key={item.q}
                    className="overflow-hidden rounded-2xl border border-[#37352f]/10 bg-white"
                  >
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => setOpenFaq(open ? null : idx)}
                      className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-[15px] font-semibold hover:bg-[#f9fcf8]"
                    >
                      <span>{item.q}</span>
                      <ChevronDown
                        size={18}
                        className={`flex-none text-[#6b6a65] transition-transform ${
                          open ? "rotate-180" : ""
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                    {open && (
                      <div className="border-t border-[#37352f]/8 px-5 py-4 text-[14px] leading-relaxed text-[#6b6a65]">
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Section 6: Final Bottom CTA + Footer */}
          <footer className="border-t border-[#37352f]/10 bg-[#256b4c] px-4 py-14 text-white sm:px-6">
            <div className="mx-auto flex max-w-[1160px] flex-col items-center justify-between gap-6 text-center md:flex-row md:text-left">
              <div>
                <div className="flex items-center justify-center gap-2.5 md:justify-start">
                  <BookOpen size={22} aria-hidden="true" />
                  <span className="text-xl font-bold tracking-tight">Study Spirit</span>
                  <span className="font-cursive text-xl text-[#bfe6d6]">
                    built for IAIB 2026
                  </span>
                </div>
                <p className="mt-2 max-w-xl text-sm text-white/80">
                  Ready to turn daily study logs into clarity, confidence, and consistent weekly progress?
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={goOnboarding}
                  className="inline-flex h-12 items-center gap-2 rounded-xl bg-white px-6 text-sm font-bold text-[#14202a] shadow-md transition hover:bg-[#f5f9f4]"
                >
                  <span>Get Started</span>
                  <ArrowRight size={16} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onSkipGuest}
                  className="inline-flex h-12 items-center rounded-xl border border-white/30 px-5 text-sm font-semibold text-white hover:bg-white/10"
                >
                  Explore Demo
                </button>
              </div>
            </div>
          </footer>
        </motion.div>
      ) : (
        /* STEP 2: Guided Onboarding Form (triggered after clicking "Get Started") */
        <div className="relative mx-auto flex min-h-screen w-full max-w-[1160px] flex-col px-4 pb-24 pt-4 sm:px-6 lg:px-8">
          <header className="flex flex-wrap items-center justify-between gap-3 py-2">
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
            <button
              type="button"
              onClick={() => setStep("landing")}
              className="cb-btn cb-btn-sm"
            >
              <ArrowLeft size={15} aria-hidden="true" />
              <span>Back to Landing</span>
            </button>
          </header>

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
                    Pre-loaded with interactive demo data so every chart &amp; alert works right away
                  </span>
                </div>
              </form>
            </div>
          </motion.section>
        </div>
      )}
    </AnimatePresence>
  );
}
