import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { AnimatePresence, MotionConfig, motion, useReducedMotion } from "motion/react";
import {
  AlertTriangle,
  Bell,
  BookOpen,
  Brain,
  Check,
  CheckCircle2,
  Database,
  Download,
  Info,
  LayoutGrid,
  ListChecks,
  Moon,
  Palette,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Sun,
  Timer,
  Trash2,
  UserCheck,
  type LucideIcon,
} from "lucide-react";
import {
  CORBEL_STYLE,
  Count,
  Equaliser,
  EXPO,
  Land,
  MiniBars,
  MiniRing,
  PalettePicker,
  PillTabs,
  RiseTitle,
  Segmented,
  Sheet,
  SparkLine,
  StudyGauge,
  type StudyPalette,
  type StudyTheme,
} from "@/components/ui/corbel-primitives";
import {
  AnimatedListItem,
  DockScale,
  SpotlightCard,
} from "@/components/ui/react-bits";
import { StreakFlame } from "@/components/ui/StreakFlame";
import { SubjectBadge } from "@/components/ui/SubjectLogos";
import { SubjectDonutChart, SubjectLensChart } from "@/components/StudyCharts";
import {
  SessionForm,
  type SessionFormValues,
} from "@/components/SessionForm";
import { LandingGate, type LandingProfilePayload } from "@/components/LandingGate";
import { QuizStudio } from "@/components/QuizStudio";
import { FocusAndExams } from "@/components/FocusAndExams";
import {
  CookieConsentBanner,
  DeviceNotificationSettings,
} from "@/components/CookieAndNotifyBar";
import {
  computeDashboardStats,
  computeSmartAlerts,
  computeStudyCoachNote,
  createSampleData,
  createSampleExams,
  DEFAULT_GOAL_HOURS,
  DEFAULT_SUBJECTS,
  filterSessions,
  getInitials,
  getLast7DaysWindow,
  setCookie,
  toLocalDateString,
  validateAcademicTrack,
  validateGoal,
  validateStudentName,
  type StudyExam,
  type StudySession,
} from "@/lib/study-logic";

type ViewId = "overview" | "sessions" | "quiz" | "focus" | "appearance";

const STORAGE_KEY = "studyspirit_v5_state";
const PROFILE_COOKIE_KEY = "studyspirit_student";

const CONFIDENCE_LABELS: Record<number, string> = {
  1: "Needs review",
  2: "Shaky",
  3: "Fair",
  4: "Good",
  5: "Solid",
};

interface StudentProfile {
  firstName: string;
  lastName: string;
  fullName: string;
  academicTrack?: string;
  weakestSubjects?: string[];
  isGuest?: boolean;
}

interface PersistedState {
  goalHours: number;
  sessions: StudySession[];
  exams: StudyExam[];
  theme: StudyTheme;
  palette: StudyPalette;
  plannerTitle: string;
  profile: StudentProfile | null;
  liveActivityDate: string | null;
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.sessions)) {
        const goalCheck = validateGoal(parsed.goalHours);
        const p = parsed.profile;
        const validProfile: StudentProfile | null =
          p && typeof p.fullName === "string" && p.fullName.trim()
            ? {
                firstName: String(p.firstName || p.fullName.split(" ")[0] || "Student"),
                lastName: String(p.lastName || ""),
                fullName: String(p.fullName),
                academicTrack:
                  typeof p.academicTrack === "string" && p.academicTrack.trim()
                    ? p.academicTrack.trim()
                    : undefined,
                weakestSubjects: Array.isArray(p.weakestSubjects)
                  ? p.weakestSubjects.filter((s: unknown): s is string => typeof s === "string")
                  : undefined,
                isGuest: Boolean(p.isGuest),
              }
            : null;

        return {
          goalHours: goalCheck.ok && goalCheck.value ? goalCheck.value : DEFAULT_GOAL_HOURS,
          sessions: parsed.sessions,
          exams: Array.isArray(parsed.exams) ? parsed.exams : [],
          theme: parsed.theme === "dark" ? "dark" : "light",
          palette: ["pastel", "ocean", "sage", "mono"].includes(parsed.palette)
            ? parsed.palette
            : "pastel",
          plannerTitle:
            typeof parsed.plannerTitle === "string" && parsed.plannerTitle.trim()
              ? parsed.plannerTitle.trim()
              : "Study Spirit",
          profile: validProfile,
          liveActivityDate:
            typeof parsed.liveActivityDate === "string" ? parsed.liveActivityDate : null,
        };
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return {
    goalHours: DEFAULT_GOAL_HOURS,
    sessions: createSampleData(),
    exams: createSampleExams(),
    theme: "light",
    palette: "pastel",
    plannerTitle: "Study Spirit",
    profile: null,
    liveActivityDate: null,
  };
}

function formatHrs(h: number): string {
  const r = Math.round(h * 10) / 10;
  return Number.isInteger(r) ? String(r) : r.toFixed(1);
}

export default function StudySpiritApp() {
  const reduce = useReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const initial = useMemo(() => loadInitialState(), []);

  const [profile, setProfile] = useState<StudentProfile | null>(initial.profile);
  const [goalHours, setGoalHours] = useState<number>(initial.goalHours);
  const [goalDraft, setGoalDraft] = useState<string>(formatHrs(initial.goalHours));
  const [goalError, setGoalError] = useState<string | null>(null);
  const [sessions, setSessions] = useState<StudySession[]>(initial.sessions);
  const [exams, setExams] = useState<StudyExam[]>(initial.exams);
  const [theme, setTheme] = useState<StudyTheme>(initial.theme);
  const [palette, setPalette] = useState<StudyPalette>(initial.palette);
  const [plannerTitle, setPlannerTitle] = useState<string>(initial.plannerTitle);
  const [liveActivityDate, setLiveActivityDate] = useState<string | null>(
    initial.liveActivityDate
  );

  // Settings profile editor draft
  const [firstDraft, setFirstDraft] = useState(initial.profile?.firstName ?? "");
  const [lastDraft, setLastDraft] = useState(initial.profile?.lastName ?? "");
  const [trackDraft, setTrackDraft] = useState(initial.profile?.academicTrack ?? "");
  const [profileErr, setProfileErr] = useState<{
    firstName?: string;
    lastName?: string;
    academicTrack?: string;
  }>({});

  const [view, setView] = useState<ViewId>("overview");
  const [bellOpen, setBellOpen] = useState(false);
  const [sheetMode, setSheetMode] = useState<"closed" | "add" | "edit">("closed");
  const [editingSession, setEditingSession] = useState<StudySession | null>(null);
  const [sheetPrefill, setSheetPrefill] = useState<Partial<SessionFormValues> | undefined>(undefined);

  // Filters (F4)
  const [filterQuery, setFilterQuery] = useState("");
  const [filterSubject, setFilterSubject] = useState("");
  const [filterFrom, setFilterFrom] = useState("");
  const [filterTo, setFilterTo] = useState("");

  // Undo & Toast state
  const [toasts, setToasts] = useState<{ id: number; text: string }[]>([]);
  const [undoItem, setUndoItem] = useState<{ session: StudySession; index: number } | null>(null);
  const undoTimerRef = useRef<number | null>(null);

  // Persist to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          goalHours,
          sessions,
          exams,
          theme,
          palette,
          plannerTitle,
          profile,
          liveActivityDate,
        })
      );
    } catch {
      // Ignore quota errors
    }
  }, [goalHours, sessions, exams, theme, palette, plannerTitle, profile, liveActivityDate]);

  // Close bell popover on Escape or outside click
  useEffect(() => {
    if (!bellOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setBellOpen(false);
    };
    const onDown = (e: PointerEvent) => {
      if (!(e.target as HTMLElement).closest("[data-ss-bell]")) setBellOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown);
    };
  }, [bellOpen]);

  const todayStr = toLocalDateString();
  const studiedToday = useMemo(
    () => sessions.some((s) => s.date === todayStr && s.minutes > 0),
    [sessions, todayStr]
  );
  const stats = useMemo(
    () => computeDashboardStats(sessions, goalHours, todayStr),
    [sessions, goalHours, todayStr]
  );
  const effectiveStreakDays = useMemo(
    () => Math.max(stats.streakDays, liveActivityDate === todayStr ? 1 : 0),
    [stats.streakDays, liveActivityDate, todayStr]
  );
  const effectiveActiveDays7d = useMemo(
    () => Math.max(stats.activeDays7d, effectiveStreakDays > 0 ? 1 : 0),
    [stats.activeDays7d, effectiveStreakDays]
  );
  const effectiveStudiedToday = studiedToday || liveActivityDate === todayStr;
  const alerts = useMemo(
    () => computeSmartAlerts(sessions, goalHours, DEFAULT_SUBJECTS, todayStr),
    [sessions, goalHours, todayStr]
  );
  const coachNote = useMemo(
    () => computeStudyCoachNote(stats, alerts, exams, todayStr),
    [stats, alerts, exams, todayStr]
  );
  const filteredSessions = useMemo(
    () =>
      filterSessions(sessions, {
        subject: filterSubject,
        query: filterQuery,
        dateFrom: filterFrom,
        dateTo: filterTo,
      }),
    [sessions, filterSubject, filterQuery, filterFrom, filterTo]
  );

  const knownSubjects = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of DEFAULT_SUBJECTS) map.set(s.toLowerCase(), s);
    for (const s of profile?.weakestSubjects ?? []) {
      if (s && !map.has(s.toLowerCase())) {
        map.set(s.toLowerCase(), s);
      }
    }
    for (const s of sessions) {
      if (s.subject && !map.has(s.subject.toLowerCase())) {
        map.set(s.subject.toLowerCase(), s.subject);
      }
    }
    return Array.from(map.values());
  }, [sessions, profile?.weakestSubjects]);

  const toast = useCallback((text: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-2), { id, text }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);

  const triggerLiveStreak = useCallback(
    (reason?: string) => {
      const wasZero = stats.streakDays === 0 && liveActivityDate !== todayStr;
      setLiveActivityDate(todayStr);
      if (wasZero) {
        toast(reason ? `Streak ignited! ${reason}` : "Streak ignited! Day 1 is alive.");
      }
    },
    [stats.streakDays, liveActivityDate, todayStr, toast]
  );

  const setThemeWithWipe = (next: StudyTheme, btn?: HTMLElement | null) => {
    if (next === theme) return;
    const flip = () => {
      if (rootRef.current) rootRef.current.dataset.theme = next;
      setTheme(next);
    };
    const doc = document as Document & {
      startViewTransition?: (cb: () => void) => { ready: Promise<void> };
    };
    if (!doc.startViewTransition || reduce || !btn) {
      flip();
      return;
    }
    const r = btn.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const end = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );
    doc
      .startViewTransition(flip)
      .ready.then(() => {
        document.documentElement.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${end}px at ${x}px ${y}px)`] },
          {
            duration: 580,
            easing: "cubic-bezier(.65,0,.35,1)",
            pseudoElement: "::view-transition-new(root)",
          }
        );
      })
      .catch(() => {});
  };

  const handleProfileEnter = (entered: LandingProfilePayload) => {
    setProfile({
      firstName: entered.firstName,
      lastName: entered.lastName,
      fullName: entered.fullName,
      academicTrack: entered.academicTrack,
      weakestSubjects: entered.weakestSubjects,
      isGuest: false,
    });
    setFirstDraft(entered.firstName);
    setLastDraft(entered.lastName);
    setTrackDraft(entered.academicTrack);
    setCookie(PROFILE_COOKIE_KEY, entered.fullName, 180);
    toast(`Welcome, ${entered.firstName}! Focus set on ${entered.weakestSubjects.join(", ")}.`);
  };

  const handleSkipGuest = () => {
    setProfile({
      firstName: "Guest",
      lastName: "Learner",
      fullName: "Guest Learner",
      academicTrack: "General Study",
      isGuest: true,
    });
    setFirstDraft("");
    setLastDraft("");
    setTrackDraft("");
    toast("Entered Study Spirit in guest mode");
  };

  const handleSaveProfileSettings = (e: FormEvent) => {
    e.preventDefault();
    const check = validateStudentName(firstDraft, lastDraft);
    const trackCheck = trackDraft.trim()
      ? validateAcademicTrack(trackDraft)
      : { ok: true, value: undefined, error: undefined };
    setProfileErr({
      firstName: check.errors.firstName,
      lastName: check.errors.lastName,
      academicTrack: trackCheck.ok ? undefined : trackCheck.error,
    });
    if (!check.ok || !check.first || !check.last || !check.fullName || !trackCheck.ok) return;

    setProfile({
      firstName: check.first,
      lastName: check.last,
      fullName: check.fullName,
      academicTrack: trackCheck.value,
      weakestSubjects: profile?.weakestSubjects,
      isGuest: false,
    });
    setFirstDraft(check.first);
    setLastDraft(check.last);
    setTrackDraft(trackCheck.value ?? "");
    setCookie(PROFILE_COOKIE_KEY, check.fullName, 180);
    toast(`Profile updated to ${check.fullName}`);
  };

  const handleGoalSubmit = (e: FormEvent) => {
    e.preventDefault();
    const res = validateGoal(goalDraft);
    if (!res.ok || !res.value) {
      setGoalError(res.error ?? "Enter a valid goal.");
      return;
    }
    setGoalError(null);
    setGoalHours(res.value);
    setGoalDraft(formatHrs(res.value));
    toast(`Weekly goal set to ${formatHrs(res.value)} hours`);
  };

  const handleAddSession = (session: StudySession) => {
    setSessions((prev) => [...prev, session]);
    setLiveActivityDate(todayStr);
    setSheetMode("closed");
    setSheetPrefill(undefined);
    toast(
      stats.streakDays === 0 && liveActivityDate !== todayStr
        ? `Saved ${session.subject} (${session.minutes}m) · Flame streak ignited!`
        : `Saved ${session.subject} (${session.minutes} min)`
    );
  };

  const handleSaveEdit = (updated: StudySession) => {
    setSessions((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
    setSheetMode("closed");
    setEditingSession(null);
    toast(`Updated ${updated.subject} (${updated.minutes} min)`);
  };

  const handleDeleteSession = (id: string) => {
    const idx = sessions.findIndex((s) => s.id === id);
    if (idx === -1) return;
    const target = sessions[idx];
    if (!target) return;

    setSessions((prev) => prev.filter((s) => s.id !== id));
    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
    setUndoItem({ session: target, index: idx });
    undoTimerRef.current = window.setTimeout(() => {
      setUndoItem(null);
    }, 6000);
  };

  const handleUndoDelete = () => {
    if (!undoItem) return;
    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
    const { session, index } = undoItem;
    setSessions((prev) => {
      const next = [...prev];
      next.splice(Math.min(index, next.length), 0, session);
      return next;
    });
    setUndoItem(null);
    toast(`Restored ${session.subject}`);
  };

  const openQuickAdd = (prefill?: Partial<SessionFormValues>) => {
    setEditingSession(null);
    setSheetPrefill(prefill);
    setSheetMode("add");
  };

  const openEditDrawer = (session: StudySession) => {
    setEditingSession(session);
    setSheetPrefill(undefined);
    setSheetMode("edit");
  };

  const handleQuizLogSession = (payload: {
    subject: string;
    topic: string;
    minutes: number;
    confidence: number;
    date: string;
  }) => {
    const nowIso = new Date().toISOString();
    const entry: StudySession = {
      id: `quiz-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      date: payload.date,
      subject: payload.subject,
      topic: payload.topic,
      minutes: payload.minutes,
      confidence: payload.confidence,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    setSessions((prev) => [...prev, entry]);
    setLiveActivityDate(todayStr);
    toast(`Logged quiz session: ${payload.subject} (${payload.confidence}/5)`);
  };

  const handleFocusLogSession = (subject: string, minutes: number) => {
    openQuickAdd({
      date: todayStr,
      subject,
      topic: "Deep Focus Sprint",
      minutes: String(Math.max(1, minutes)),
    });
    toast(`Ready to save ${minutes} min of ${subject} — choose confidence.`);
  };

  const handleAddExamObj = (exam: StudyExam) => {
    setExams((prev) => [...prev, exam]);
    toast(`Added exam: ${exam.title}`);
  };

  const handleRemoveExam = (id: string) => {
    setExams((prev) => prev.filter((x) => x.id !== id));
    toast("Exam removed");
  };

  const handleLoadSampleDemo = () => {
    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
    setUndoItem(null);
    setGoalHours(DEFAULT_GOAL_HOURS);
    setGoalDraft(formatHrs(DEFAULT_GOAL_HOURS));
    setGoalError(null);
    setSessions(createSampleData());
    setExams(createSampleExams());
    setFilterQuery("");
    setFilterSubject("");
    setFilterFrom("");
    setFilterTo("");
    toast("Loaded sample study data for preview");
  };

  const handleClearAllData = () => {
    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
    setUndoItem(null);
    setSessions([]);
    setExams([]);
    setLiveActivityDate(null);
    setFilterQuery("");
    setFilterSubject("");
    setFilterFrom("");
    setFilterTo("");
    toast("Cleared all study logs & exams back to zero");
  };

  const handleExportCsv = () => {
    const rows = [
      ["Date", "Subject", "Topic", "Minutes", "Confidence"],
      ...filterSessions(sessions).map((s) => [
        s.date,
        s.subject,
        s.topic || "",
        String(s.minutes),
        String(s.confidence),
      ]),
    ];
    const csv = rows
      .map((row) =>
        row
          .map((c) => (/[",\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c))
          .join(",")
      )
      .join("\n");
    try {
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `study-spirit-${todayStr}.csv`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      // Ignore sandboxed download blocks
    }
    toast(`Exported ${sessions.length} study sessions`);
  };

  const win7 = getLast7DaysWindow(todayStr);
  const is7dFilter = filterFrom === win7.start && filterTo === win7.end;
  const isAllFilter = !filterFrom && !filterTo;

  const dailyMinutesSeries = stats.dailyTotals7d.map((d) => d.minutes);
  const confidenceSeries = stats.subjectTotals7d.map((s) => s.avgConfidence / 5);
  const warnCount = alerts.filter((a) => a.severity === "warn").length;

  const pageTitleMap: Record<ViewId, string> = {
    overview: "Weekly Study Overview",
    sessions: "Saved Study History",
    quiz: "AI Quiz & Mind Map Studio",
    focus: "Focus Lockdown & Exams",
    appearance: "Profile, Theme & Goals",
  };

  const dockItems: {
    id: string;
    label: string;
    icon: LucideIcon;
    onClick: (el: HTMLButtonElement) => void;
    active?: boolean;
    badge?: number;
  }[] = [
    {
      id: "overview",
      label: "Overview",
      icon: LayoutGrid,
      onClick: () => setView("overview"),
      active: view === "overview",
    },
    {
      id: "sessions",
      label: "History",
      icon: ListChecks,
      onClick: () => setView("sessions"),
      active: view === "sessions",
      badge: sessions.length > 0 ? sessions.length : undefined,
    },
    {
      id: "quiz",
      label: "Quiz & Mind Map",
      icon: Brain,
      onClick: () => setView("quiz"),
      active: view === "quiz",
    },
    {
      id: "focus",
      label: "Focus & Exams",
      icon: Timer,
      onClick: () => setView("focus"),
      active: view === "focus",
    },
    {
      id: "appearance",
      label: "Profile & Settings",
      icon: Palette,
      onClick: () => setView("appearance"),
      active: view === "appearance",
    },
    {
      id: "quick-add",
      label: "Log session",
      icon: Plus,
      onClick: () => openQuickAdd({ date: todayStr }),
    },
    {
      id: "bell",
      label: "Smart alerts",
      icon: Bell,
      onClick: () => setBellOpen((b) => !b),
      active: bellOpen,
      badge: warnCount > 0 ? warnCount : undefined,
    },
    {
      id: "theme",
      label: theme === "dark" ? "Light mode" : "Dark mode",
      icon: theme === "dark" ? Sun : Moon,
      onClick: (el) => setThemeWithWipe(theme === "dark" ? "light" : "dark", el),
    },
  ];

  return (
    <MotionConfig reducedMotion="user">
      <div
        ref={rootRef}
        data-theme={theme}
        data-palette={palette}
        className="cb relative isolate min-h-screen w-full min-w-0 overflow-x-clip"
      >
        <style>{CORBEL_STYLE}</style>

        {/* Animated mesh backdrop */}
        <div className="cb-mesh pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>

        {!profile ? (
          <>
            <LandingGate onEnter={handleProfileEnter} onSkipGuest={handleSkipGuest} />
            <CookieConsentBanner />
          </>
        ) : (
          <>
            <a
              href="#ss-main"
              className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-full focus:bg-[var(--cb-pill)] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-[var(--cb-on-pill)]"
            >
              Skip to main content
            </a>

            <div className="relative mx-auto flex min-h-screen w-full max-w-[100rem] flex-col">
              {/* Floating workspace dock */}
              <div className="fixed inset-x-0 bottom-[max(12px,env(safe-area-inset-bottom))] z-40 flex justify-center lg:inset-x-auto lg:bottom-0 lg:left-5 lg:top-0 lg:items-center">
                <motion.nav
                  aria-label="Workspace navigation"
                  data-ss-bell=""
                  className="relative flex max-w-[calc(100vw-16px)] gap-0.5 rounded-full bg-[var(--cb-dock)] p-1 text-[var(--cb-on-dock)] shadow-[0_20px_40px_-18px_rgba(10,20,30,.5)] sm:gap-1 sm:p-1.5 lg:flex-col lg:p-2 [.cb[data-theme=dark]_&]:shadow-[inset_0_0_0_1px_var(--cb-line),0_20px_40px_-18px_rgba(0,0,0,.6)] [.cb[data-theme=dark]_&]:backdrop-blur-[18px]"
                  initial={reduce ? false : { opacity: 0, scale: 0.92 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.6, ease: EXPO }}
                >
                  {dockItems.map((item) => (
                    <div key={item.id} className="contents">
                      {item.id === "quick-add" && (
                        <span
                          className="mx-1 my-2.5 w-px bg-white/15 lg:mx-2.5 lg:my-1 lg:h-px lg:w-auto"
                          aria-hidden="true"
                        />
                      )}
                      <DockScale>
                        <button
                          type="button"
                          onClick={(e) => item.onClick(e.currentTarget)}
                          aria-label={item.label}
                          aria-current={item.active ? "page" : undefined}
                          className="cb-dock-btn"
                        >
                          <item.icon size={18} aria-hidden="true" />
                          {item.badge !== undefined && (
                            <span className="absolute right-px top-0.5 h-[18px] min-w-[18px] rounded-full bg-[var(--cb-coral)] px-[5px] text-center text-[11px] font-bold leading-[18px] text-[#14202a]">
                              {item.badge}
                            </span>
                          )}
                          <span className="cb-tipr">{item.label}</span>
                        </button>
                      </DockScale>
                    </div>
                  ))}

                  {/* Bell Alerts Popover */}
                  <AnimatePresence>
                    {bellOpen && (
                      <div className="absolute bottom-[calc(100%+10px)] left-1/2 w-[min(360px,calc(100vw-24px))] -translate-x-1/2 lg:bottom-auto lg:left-[calc(100%+14px)] lg:top-1/2 lg:translate-x-0 lg:-translate-y-1/2">
                        <motion.div
                          role="dialog"
                          aria-label="Smart alerts popover"
                          className="cb-float overflow-hidden rounded-[22px] text-[var(--cb-text)]"
                          initial={{ opacity: 0, scale: 0.95, y: 8 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.96, y: 4 }}
                          transition={{ duration: 0.25, ease: EXPO }}
                        >
                          <div className="flex items-center justify-between border-b border-[var(--cb-line)] px-4 py-3.5">
                            <b className="text-sm font-bold">Smart Alerts ({alerts.length})</b>
                            <button
                              type="button"
                              className="text-[12.5px] font-semibold text-[var(--cb-primary-ink)] hover:underline"
                              onClick={() => {
                                setBellOpen(false);
                                setView("overview");
                              }}
                            >
                              View dashboard
                            </button>
                          </div>
                          <ul className="m-0 max-h-[300px] list-none overflow-y-auto p-0">
                            {alerts.map((a) => (
                              <li
                                key={a.id}
                                className="flex gap-2.5 border-b border-[var(--cb-line)] px-4 py-3 last:border-b-0"
                              >
                                <span
                                  className={`grid h-8 w-8 flex-none place-items-center rounded-full ${
                                    a.severity === "warn"
                                      ? "bg-[var(--cb-down-soft)] text-[var(--cb-down)]"
                                      : a.severity === "success"
                                        ? "bg-[var(--cb-up-soft)] text-[var(--cb-up)]"
                                        : "bg-[var(--cb-primary-soft)] text-[var(--cb-primary-ink)]"
                                  }`}
                                >
                                  {a.severity === "warn" ? (
                                    <AlertTriangle size={15} aria-hidden="true" />
                                  ) : a.severity === "success" ? (
                                    <CheckCircle2 size={15} aria-hidden="true" />
                                  ) : (
                                    <Info size={15} aria-hidden="true" />
                                  )}
                                </span>
                                <div className="min-w-0">
                                  <p className="text-[13px] font-semibold">{a.title}</p>
                                  <p className="cb-faint text-[11.5px]">{a.detail}</p>
                                </div>
                              </li>
                            ))}
                          </ul>
                        </motion.div>
                      </div>
                    )}
                  </AnimatePresence>
                </motion.nav>
              </div>

              {/* Top Bar: Top-Left Student Name + Custom Logo, Center Pill Tabs, Top-Right Fire Streak + Log CTA */}
              <motion.header
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-3.5 pb-3 pt-4 sm:gap-3 sm:px-6 lg:grid-cols-[auto_1fr_auto] lg:gap-4 lg:pb-4 lg:pl-[104px] lg:pr-7 lg:pt-5"
                initial={reduce ? false : { opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, ease: EXPO }}
              >
                {/* Very Top-Left Corner: Student Profile Name + Brand Logo */}
                <div className="flex min-w-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setView("appearance")}
                    title="Edit your name, theme & study goal"
                    className="inline-flex min-w-0 items-center gap-2 rounded-2xl bg-[var(--cb-glass-2)] py-1 pl-1 pr-2.5 text-left shadow-[inset_0_0_0_1px_var(--cb-rim)] transition-colors hover:bg-[var(--cb-glass-3)] sm:gap-2.5 sm:py-1.5 sm:pl-1.5 sm:pr-3"
                  >
                    <span className="grid h-8 w-8 flex-none place-items-center rounded-xl bg-[var(--cb-pill)] text-[11px] font-extrabold text-[var(--cb-on-pill)] sm:h-9 sm:w-9 sm:text-xs">
                      {getInitials(profile.fullName)}
                    </span>
                    <span className="grid min-w-0 leading-tight">
                      <span className="flex items-center gap-1.5 min-w-0">
                        <b className="truncate text-[13.5px] font-bold tracking-[-0.015em] sm:text-[14.5px]" data-testid="student-name-topbar">
                          {profile.fullName}
                        </b>
                        {profile.academicTrack && (
                          <span className="hidden rounded-full bg-[var(--cb-primary-soft)] px-2 py-0.5 text-[10.5px] font-bold text-[var(--cb-primary-ink)] xl:inline-block">
                            {profile.academicTrack}
                          </span>
                        )}
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="font-cursive text-[15px] font-semibold leading-none text-[var(--cb-primary-ink)] sm:text-[16px]">
                          {plannerTitle}
                        </span>
                        {profile.academicTrack && (
                          <span className="cb-faint truncate text-[10.5px] font-semibold xl:hidden">
                            · {profile.academicTrack}
                          </span>
                        )}
                        <span className="cb-faint font-mono text-[10.5px] max-xl:hidden">
                          · {todayStr}
                        </span>
                      </span>
                    </span>
                  </button>
                </div>

                <div className="hidden justify-self-center lg:block">
                  <PillTabs<ViewId>
                    label="Primary navigation"
                    value={view}
                    onSelect={setView}
                    items={[
                      { id: "overview", label: "Overview" },
                      { id: "sessions", label: "History", count: sessions.length },
                      { id: "quiz", label: "Quiz & Mind Map" },
                      { id: "focus", label: "Focus & Exams", count: exams.length },
                      { id: "appearance", label: "Settings" },
                    ]}
                  />
                </div>

                <div className="flex items-center gap-1.5 justify-self-end sm:gap-2.5">
                  <span className="sm:hidden">
                    <StreakFlame days={effectiveStreakDays} compact />
                  </span>
                  <span className="hidden sm:inline-flex">
                    <StreakFlame days={effectiveStreakDays} />
                  </span>
                  <button
                    type="button"
                    className="cb-btn cb-btn-ink cb-btn-sm max-sm:px-2.5"
                    onClick={() => openQuickAdd({ date: todayStr })}
                  >
                    <Plus size={15} aria-hidden="true" />
                    <span>
                      Log <span className="max-sm:hidden">session</span>
                    </span>
                  </button>
                </div>
              </motion.header>

              {/* Main Content */}
              <main
                id="ss-main"
                className="min-w-0 flex-1 px-4 pb-[110px] sm:px-6 lg:pb-10 lg:pl-[104px] lg:pr-7"
              >
                {/* Mobile view switcher */}
                <div className="mb-3 lg:hidden">
                  <div className="cb-noscroll -mx-1 overflow-x-auto px-1 py-0.5">
                    <Segmented<ViewId>
                      small
                      tabs
                      label="Section switcher"
                      value={view}
                      onChange={setView}
                      items={[
                        { id: "overview", label: "Overview" },
                        { id: "sessions", label: "History" },
                        { id: "quiz", label: "Quiz" },
                        { id: "focus", label: "Focus" },
                        { id: "appearance", label: "Settings" },
                      ]}
                      counts={{ sessions: sessions.length, focus: exams.length }}
                    />
                  </div>
                </div>

                {/* Page Head */}
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <RiseTitle key={view} text={pageTitleMap[view]} />
                      <span className="font-cursive text-[22px] font-semibold text-[var(--cb-primary-ink)]">
                        for {profile.firstName}
                      </span>
                    </div>
                    <p className="cb-muted mt-1 text-[13.5px]">{coachNote}</p>
                    {profile.weakestSubjects && profile.weakestSubjects.length > 0 && (
                      <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[12px] cb-faint">
                        <span>Target focus subjects:</span>
                        {profile.weakestSubjects.map((s) => (
                          <span
                            key={s}
                            className="rounded-full bg-[var(--cb-down-soft)] px-2 py-0.5 font-semibold text-[var(--cb-down)]"
                          >
                            {s}
                          </span>
                        ))}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      className="cb-btn cb-btn-sm"
                      onClick={handleExportCsv}
                    >
                      <Download size={14} aria-hidden="true" />
                      Export CSV
                    </button>
                  </div>
                </div>

                <AnimatePresence mode="wait">
                  {view === "overview" && (
                    <motion.div
                      key="overview"
                      initial={reduce ? false : { opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reduce ? undefined : { opacity: 0, y: -8 }}
                      transition={{ duration: 0.3, ease: EXPO }}
                      className="grid grid-cols-12 gap-4"
                    >
                      {/* 4 Colorful Pastel KPI Tiles */}
                      <section
                        aria-label="Weekly key figures"
                        className="col-span-12 grid grid-cols-2 gap-3.5 lg:grid-cols-4"
                      >
                        <SpotlightCard className="cb-tile cb-sky rounded-[22px]">
                          <motion.article
                            whileHover={reduce ? undefined : { y: -3 }}
                            transition={{ duration: 0.25, ease: EXPO }}
                            className="relative z-[1] grid gap-2.5 p-4 sm:p-5"
                          >
                            <h2 className="cb-muted text-[12.5px] font-semibold">
                              Studied (last 7 days)
                            </h2>
                            <div className="flex items-end justify-between gap-2">
                              <div>
                                <p className="text-[26px] font-semibold leading-none tracking-[-0.03em]">
                                  <Count
                                    value={stats.last7DaysHours}
                                    format={(n) => `${formatHrs(n)} h`}
                                  />
                                </p>
                                <p className="cb-faint mt-1.5 text-[12px]">
                                  {stats.totalSessions7d}{" "}
                                  {stats.totalSessions7d === 1 ? "session" : "sessions"} logged
                                </p>
                              </div>
                              <div className="max-sm:hidden">
                                <MiniBars values={dailyMinutesSeries} />
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => setView("sessions")}
                              className="cb-muted border-t border-dashed border-[var(--cb-line-2)] pt-2 text-left text-[12px] font-semibold underline underline-offset-4"
                            >
                              View saved history
                            </button>
                          </motion.article>
                        </SpotlightCard>

                        <SpotlightCard className="cb-tile cb-mint rounded-[22px]">
                          <motion.article
                            whileHover={reduce ? undefined : { y: -3 }}
                            transition={{ duration: 0.25, ease: EXPO }}
                            className="relative z-[1] grid gap-2.5 p-4 sm:p-5"
                          >
                            <h2 className="cb-muted text-[12.5px] font-semibold">
                              Weekly target ({formatHrs(goalHours)} h)
                            </h2>
                            <div className="flex items-end justify-between gap-2">
                              <div>
                                <p className="text-[26px] font-semibold leading-none tracking-[-0.03em]">
                                  <Count
                                    value={stats.progressPercent}
                                    format={(n) => `${Math.round(n)}%`}
                                  />
                                </p>
                                <p className="cb-faint mt-1.5 text-[12px]">
                                  {stats.remainingHours > 0
                                    ? `${formatHrs(stats.remainingHours)} h remaining`
                                    : "Goal achieved"}
                                </p>
                              </div>
                              <div className="max-sm:hidden">
                                <SparkLine values={dailyMinutesSeries} />
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => setView("appearance")}
                              className="cb-muted border-t border-dashed border-[var(--cb-line-2)] pt-2 text-left text-[12px] font-semibold underline underline-offset-4"
                            >
                              Edit weekly goal
                            </button>
                          </motion.article>
                        </SpotlightCard>

                        <SpotlightCard className="cb-tile cb-coral rounded-[22px]">
                          <motion.article
                            whileHover={reduce ? undefined : { y: -3 }}
                            transition={{ duration: 0.25, ease: EXPO }}
                            className="relative z-[1] grid gap-2.5 p-4 sm:p-5"
                          >
                            <h2 className="cb-muted text-[12.5px] font-semibold">
                              Weakest subject
                            </h2>
                            <div className="flex items-end justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  {stats.weakestSubject && (
                                    <SubjectBadge subject={stats.weakestSubject.subject} size="sm" />
                                  )}
                                  <p className="truncate text-[21px] font-semibold leading-none tracking-[-0.02em] sm:text-[24px]">
                                    {stats.weakestSubject ? stats.weakestSubject.subject : "None yet"}
                                  </p>
                                </div>
                                <p className="cb-faint mt-1.5 text-[12px]">
                                  {stats.weakestSubject
                                    ? `Avg ${stats.weakestSubject.avgConfidence.toFixed(1)} / 5 confidence`
                                    : "Log a session first"}
                                </p>
                              </div>
                              <div className="max-sm:hidden">
                                <Equaliser values={confidenceSeries} />
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                openQuickAdd({
                                  date: todayStr,
                                  subject: stats.weakestSubject?.subject ?? "Science",
                                })
                              }
                              className="cb-muted border-t border-dashed border-[var(--cb-line-2)] pt-2 text-left text-[12px] font-semibold underline underline-offset-4"
                            >
                              {stats.weakestSubject
                                ? `Revise ${stats.weakestSubject.subject}`
                                : "Add session"}
                            </button>
                          </motion.article>
                        </SpotlightCard>

                        <SpotlightCard className="cb-tile cb-lemon rounded-[22px]">
                          <motion.article
                            whileHover={reduce ? undefined : { y: -3 }}
                            transition={{ duration: 0.25, ease: EXPO }}
                            className="relative z-[1] grid gap-2.5 p-4 sm:p-5"
                          >
                            <h2 className="cb-muted text-[12.5px] font-semibold">
                              Study consistency
                            </h2>
                            <div className="flex items-end justify-between gap-2">
                              <div>
                                <div className="flex items-center gap-2">
                                  <StreakFlame days={effectiveStreakDays} size="lg" />
                                </div>
                                <p className="cb-faint mt-1.5 text-[12px]">
                                  {effectiveActiveDays7d} of 7 active days
                                </p>
                              </div>
                              <div className="max-sm:hidden">
                                <MiniRing share={effectiveActiveDays7d / 7} />
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => setView("focus")}
                              className="cb-muted border-t border-dashed border-[var(--cb-line-2)] pt-2 text-left text-[12px] font-semibold underline underline-offset-4"
                            >
                              Start focus lockdown
                            </button>
                          </motion.article>
                        </SpotlightCard>
                      </section>

                      {/* Ocean Goal Gauge + Interactive Travelling-Lens Chart */}
                      <Land
                        i={1}
                        label="Weekly target gauge"
                        className="cb-ocean col-span-12 flex flex-col justify-between p-5 lg:col-span-4"
                      >
                        <div>
                          <header className="mb-2 flex items-center justify-between gap-2">
                            <h2 className="text-[15.5px] font-semibold">Weekly goal progress</h2>
                            <span className="rounded-full bg-white/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold">
                              {win7.start.slice(5)} to {win7.end.slice(5)}
                            </span>
                          </header>
                          <StudyGauge
                            percent={stats.progressPercent}
                            loggedHours={Number(formatHrs(stats.last7DaysHours))}
                            goalHours={Number(formatHrs(goalHours))}
                          />
                        </div>

                        {/* Progress Bar + Inline Goal Editor */}
                        <div className="mt-4 grid gap-3 border-t border-[var(--cb-line)] pt-4">
                          <div>
                            <div
                              role="progressbar"
                              aria-valuemin={0}
                              aria-valuemax={100}
                              aria-valuenow={Math.min(100, Math.round(stats.progressPercent))}
                              aria-label="Weekly study target progress bar"
                              className="cb-well h-2.5 w-full overflow-hidden rounded-full"
                            >
                              <motion.div
                                className="h-full rounded-full bg-[var(--cb-c1)]"
                                initial={false}
                                animate={{
                                  width: `${Math.min(100, Math.round(stats.progressPercent))}%`,
                                }}
                                transition={{ duration: 0.6, ease: EXPO }}
                              />
                            </div>
                            <p className="cb-muted mt-1.5 text-[12.5px]">
                              {stats.remainingHours > 0
                                ? `${formatHrs(stats.remainingHours)} hours short of your ${formatHrs(goalHours)}h target.`
                                : `Target complete (${formatHrs(stats.last7DaysHours)}h logged).`}
                            </p>
                          </div>

                          <form onSubmit={handleGoalSubmit} noValidate className="flex items-center gap-2">
                            <label htmlFor="inline-goal-input" className="sr-only">
                              Weekly study hours goal
                            </label>
                            <input
                              id="inline-goal-input"
                              type="number"
                              min={0.5}
                              max={168}
                              step={0.5}
                              value={goalDraft}
                              onChange={(e) => {
                                setGoalDraft(e.target.value);
                                setGoalError(null);
                              }}
                              aria-invalid={Boolean(goalError)}
                              className="h-10 w-24 rounded-full border-0 bg-white/15 px-3.5 text-center font-mono text-sm font-semibold text-white placeholder:text-white/60 focus:outline-none focus:ring-2 focus:ring-white"
                            />
                            <span className="text-xs opacity-80">h/week</span>
                            <button
                              type="submit"
                              className="ml-auto inline-flex h-10 items-center rounded-full bg-white px-4 text-xs font-semibold text-[#14202a] transition-transform active:scale-95"
                            >
                              Save goal
                            </button>
                          </form>
                          {goalError && (
                            <p role="alert" className="text-xs font-semibold text-[var(--cb-down)]">
                              {goalError}
                            </p>
                          )}
                        </div>
                      </Land>

                      <Land
                        i={2}
                        label="Study time breakdown chart"
                        className="cb-pane col-span-12 p-5 lg:col-span-8"
                      >
                        <SubjectLensChart stats={stats} />
                      </Land>

                      {/* Smart Alerts + Subject Donut */}
                      <Land
                        i={3}
                        label="Smart study alerts"
                        className="cb-pane col-span-12 p-5 lg:col-span-7"
                      >
                        <header className="mb-3.5 flex items-center justify-between gap-2">
                          <h2 className="flex items-center gap-2 text-[15.5px] font-semibold">
                            <Sparkles size={16} aria-hidden="true" className="text-[var(--cb-primary)]" />
                            Smart alerts
                          </h2>
                          <span className="font-cursive text-[17px] text-[var(--cb-primary-ink)]">
                            Live reminders
                          </span>
                        </header>

                        <div className="grid gap-2.5" aria-live="polite">
                          <AnimatePresence initial={false}>
                            {alerts.map((alert, idx) => (
                              <AnimatedListItem key={alert.id} index={idx}>
                                <article
                                  className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl p-3.5 shadow-[inset_0_0_0_1px_var(--cb-line)] ${
                                    alert.severity === "warn"
                                      ? "bg-[color-mix(in_srgb,var(--cb-down-soft)_60%,var(--cb-surface))]"
                                      : alert.severity === "success"
                                        ? "bg-[color-mix(in_srgb,var(--cb-up-soft)_60%,var(--cb-surface))]"
                                        : "bg-[color-mix(in_srgb,var(--cb-primary-soft)_55%,var(--cb-surface))]"
                                  }`}
                                >
                                  <div className="flex min-w-0 flex-1 items-start gap-3">
                                    {alert.subject ? (
                                      <div className="mt-0.5">
                                        <SubjectBadge subject={alert.subject} size="sm" />
                                      </div>
                                    ) : (
                                      <span
                                        className={`mt-0.5 grid h-8 w-8 flex-none place-items-center rounded-full ${
                                          alert.severity === "warn"
                                            ? "bg-[var(--cb-down-soft)] text-[var(--cb-down)]"
                                            : alert.severity === "success"
                                              ? "bg-[var(--cb-up-soft)] text-[var(--cb-up)]"
                                              : "bg-[var(--cb-primary-soft)] text-[var(--cb-primary-ink)]"
                                        }`}
                                      >
                                        {alert.severity === "warn" ? (
                                          <AlertTriangle size={15} aria-hidden="true" />
                                        ) : alert.severity === "success" ? (
                                          <CheckCircle2 size={15} aria-hidden="true" />
                                        ) : (
                                          <Info size={15} aria-hidden="true" />
                                        )}
                                      </span>
                                    )}
                                    <div className="min-w-0">
                                      <strong className="block text-[13.5px] font-semibold">
                                        {alert.title}
                                      </strong>
                                      <p className="cb-muted mt-0.5 text-[12.5px]">{alert.detail}</p>
                                    </div>
                                  </div>
                                  {alert.subject && (
                                    <button
                                      type="button"
                                      className="cb-btn cb-btn-sm"
                                      onClick={() =>
                                        openQuickAdd({
                                          date: todayStr,
                                          subject: alert.subject,
                                        })
                                      }
                                    >
                                      Log {alert.subject}
                                    </button>
                                  )}
                                </article>
                              </AnimatedListItem>
                            ))}
                          </AnimatePresence>
                        </div>
                      </Land>

                      <Land
                        i={4}
                        label="Subject distribution donut"
                        className="cb-pane col-span-12 p-5 lg:col-span-5"
                      >
                        <SubjectDonutChart stats={stats} />
                      </Land>

                      {/* Quick Inline Log Study Session + Recent Sessions Preview */}
                      <Land
                        i={5}
                        label="Log study session"
                        className="cb-pane col-span-12 p-5 lg:col-span-5"
                      >
                        <header className="mb-3.5 flex items-center justify-between gap-2">
                          <h2 className="flex items-center gap-2 text-[15.5px] font-semibold">
                            <BookOpen size={16} aria-hidden="true" className="text-[var(--cb-primary)]" />
                            Log study session
                          </h2>
                          <span className="cb-faint text-[12px]">Saved in browser</span>
                        </header>
                        <SessionForm
                          knownSubjects={knownSubjects}
                          submitLabel="Save study session"
                          onSubmit={handleAddSession}
                        />
                      </Land>

                      <Land
                        i={6}
                        label="Recent sessions"
                        className="cb-pane col-span-12 flex flex-col p-5 lg:col-span-7"
                      >
                        <header className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
                          <h2 className="text-[15.5px] font-semibold">
                            Recent study history ({sessions.length})
                          </h2>
                          <button
                            type="button"
                            className="cb-btn cb-btn-sm"
                            onClick={() => setView("sessions")}
                          >
                            Search &amp; filter all
                          </button>
                        </header>

                        {sessions.length === 0 ? (
                          <div className="cb-well grid flex-1 place-items-center rounded-2xl p-8 text-center">
                            <div className="grid max-w-sm gap-2">
                              <b className="text-[15px] font-semibold">
                                Clean slate — 0 sessions logged yet
                              </b>
                              <p className="cb-muted text-[13px]">
                                Use the form beside this panel to record your first real study session, or generate a quiz from your notes.
                              </p>
                              <div className="mt-1 flex flex-wrap justify-center gap-2">
                                <button
                                  type="button"
                                  className="cb-btn cb-btn-sm"
                                  onClick={() => setView("quiz")}
                                >
                                  <Brain size={14} aria-hidden="true" />
                                  Try Quiz Studio
                                </button>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="grid gap-2">
                            {filterSessions(sessions)
                              .slice(0, 5)
                              .map((s) => (
                                <div
                                  key={s.id}
                                  className="cb-row flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[var(--cb-glass-2)] px-3.5 py-2.5 shadow-[inset_0_0_0_1px_var(--cb-line)]"
                                >
                                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                                    <SubjectBadge subject={s.subject} size="sm" />
                                    <div className="min-w-0 flex-1">
                                      <div className="flex flex-wrap items-center gap-2">
                                        <span className="cb-faint whitespace-nowrap font-mono text-[11.5px] font-semibold">
                                          {s.date}
                                        </span>
                                        <b className="text-[14px] font-semibold">{s.subject}</b>
                                        {s.topic && (
                                          <span className="cb-muted truncate text-[12.5px]">
                                            · {s.topic}
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <span className="rounded-full bg-[var(--cb-well)] px-2.5 py-0.5 font-mono text-[11.5px] font-semibold">
                                      {s.minutes}m
                                    </span>
                                    <span
                                      className={`rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${
                                        s.confidence <= 2
                                          ? "bg-[var(--cb-down-soft)] text-[var(--cb-down)]"
                                          : s.confidence >= 4
                                            ? "bg-[var(--cb-up-soft)] text-[var(--cb-up)]"
                                            : "bg-[var(--cb-warn-soft)] text-[var(--cb-warn)]"
                                      }`}
                                    >
                                      {s.confidence}/5
                                    </span>
                                    <button
                                      type="button"
                                      aria-label={`Edit ${s.subject} session on ${s.date}`}
                                      onClick={() => openEditDrawer(s)}
                                      className="cb-muted grid h-9 w-9 place-items-center rounded-full hover:bg-[var(--cb-well)] hover:text-[var(--cb-text)]"
                                    >
                                      <Pencil size={15} aria-hidden="true" />
                                    </button>
                                    <button
                                      type="button"
                                      aria-label={`Delete ${s.subject} session on ${s.date}`}
                                      onClick={() => handleDeleteSession(s.id)}
                                      className="grid h-9 w-9 place-items-center rounded-full text-[var(--cb-down)] hover:bg-[var(--cb-down-soft)]"
                                    >
                                      <Trash2 size={15} aria-hidden="true" />
                                    </button>
                                  </div>
                                </div>
                              ))}
                          </div>
                        )}
                      </Land>
                    </motion.div>
                  )}

                  {view === "sessions" && (
                    <motion.div
                      key="sessions"
                      initial={reduce ? false : { opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reduce ? undefined : { opacity: 0, y: -8 }}
                      transition={{ duration: 0.3, ease: EXPO }}
                      className="grid gap-4"
                    >
                      {/* Filter & Search Bar */}
                      <section className="cb-pane grid gap-3 p-4 sm:p-5" aria-label="Filter study history">
                        <div className="grid gap-3 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)]">
                          <label className="grid gap-1">
                            <span className="cb-muted text-[12px] font-semibold">Search</span>
                            <div className="relative">
                              <Search
                                size={15}
                                className="cb-faint pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2"
                                aria-hidden="true"
                              />
                              <input
                                type="search"
                                className="cb-input cb-input--search"
                                placeholder="Search subject or topic"
                                value={filterQuery}
                                onChange={(e) => setFilterQuery(e.target.value)}
                              />
                            </div>
                          </label>

                          <label className="grid gap-1">
                            <span className="cb-muted text-[12px] font-semibold">Subject</span>
                            <select
                              className="cb-input"
                              value={filterSubject}
                              onChange={(e) => setFilterSubject(e.target.value)}
                            >
                              <option value="">All subjects</option>
                              {knownSubjects.map((s) => (
                                <option key={s} value={s}>
                                  {s}
                                </option>
                              ))}
                            </select>
                          </label>

                          <label className="grid gap-1">
                            <span className="cb-muted text-[12px] font-semibold">From</span>
                            <input
                              type="date"
                              className="cb-input"
                              value={filterFrom}
                              onChange={(e) => setFilterFrom(e.target.value)}
                            />
                          </label>

                          <label className="grid gap-1">
                            <span className="cb-muted text-[12px] font-semibold">To</span>
                            <input
                              type="date"
                              className="cb-input"
                              value={filterTo}
                              onChange={(e) => setFilterTo(e.target.value)}
                            />
                          </label>
                        </div>

                        {filterFrom && filterTo && filterFrom > filterTo && (
                          <div
                            role="alert"
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--cb-warn-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--cb-warn)]"
                          >
                            <span>
                              &ldquo;From&rdquo; date ({filterFrom}) is later than &ldquo;To&rdquo; date ({filterTo}).
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setFilterFrom(filterTo);
                                setFilterTo(filterFrom);
                              }}
                              className="underline hover:opacity-80"
                            >
                              Swap dates
                            </button>
                          </div>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--cb-line)] pt-3">
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              aria-pressed={is7dFilter}
                              onClick={() => {
                                setFilterFrom(win7.start);
                                setFilterTo(win7.end);
                              }}
                              className={`cb-btn cb-btn-sm ${
                                is7dFilter ? "cb-btn-ink" : ""
                              }`}
                            >
                              Last 7 days
                            </button>
                            <button
                              type="button"
                              aria-pressed={isAllFilter}
                              onClick={() => {
                                setFilterFrom("");
                                setFilterTo("");
                              }}
                              className={`cb-btn cb-btn-sm ${
                                isAllFilter ? "cb-btn-ink" : ""
                              }`}
                            >
                              All time
                            </button>
                            <button
                              type="button"
                              className="cb-btn cb-btn-ghost cb-btn-sm"
                              onClick={() => {
                                setFilterQuery("");
                                setFilterSubject("");
                                setFilterFrom("");
                                setFilterTo("");
                              }}
                            >
                              Clear filters
                            </button>
                          </div>
                          <span className="cb-faint text-[12.5px]">
                            Showing {filteredSessions.length} of {sessions.length}{" "}
                            {sessions.length === 1 ? "session" : "sessions"}
                          </span>
                        </div>
                      </section>

                      {/* Full History Table (desktop) & Stacked Cards (mobile) */}
                      <section className="cb-pane overflow-hidden" aria-label="Saved study sessions">
                        {sessions.length === 0 ? (
                          <div className="grid place-items-center gap-2 p-12 text-center">
                            <b className="text-[16px] font-semibold">No study sessions saved yet</b>
                            <p className="cb-muted max-w-md text-[13.5px]">
                              Your study history is empty. Log a session or load sample demo data if you want to preview the charts right away.
                            </p>
                            <div className="mt-2 flex flex-wrap justify-center gap-2">
                              <button
                                type="button"
                                className="cb-btn cb-btn-ink"
                                onClick={() => openQuickAdd({ date: todayStr })}
                              >
                                <Plus size={15} aria-hidden="true" />
                                Log first session
                              </button>
                              <button
                                type="button"
                                className="cb-btn"
                                onClick={handleLoadSampleDemo}
                              >
                                <RotateCcw size={14} aria-hidden="true" />
                                Load sample demo
                              </button>
                            </div>
                          </div>
                        ) : filteredSessions.length === 0 ? (
                          <div className="grid place-items-center gap-2 p-12 text-center">
                            <b className="text-[16px] font-semibold">No matching sessions</b>
                            <p className="cb-muted text-[13.5px]">
                              Try clearing your search or widening the date filter.
                            </p>
                            <button
                              type="button"
                              className="cb-btn cb-btn-sm mt-1"
                              onClick={() => {
                                setFilterQuery("");
                                setFilterSubject("");
                                setFilterFrom("");
                                setFilterTo("");
                              }}
                            >
                              Clear filters
                            </button>
                          </div>
                        ) : (
                          <>
                            {/* Desktop table */}
                            <div className="cb-scroll hidden overflow-x-auto sm:block">
                              <table className="w-full border-collapse text-[13.5px]">
                                <thead>
                                  <tr className="cb-muted bg-[var(--cb-surface-2)] text-left text-xs">
                                    <th className="border-b border-[var(--cb-line)] py-3 pl-5 pr-3 font-semibold">
                                      Date
                                    </th>
                                    <th className="border-b border-[var(--cb-line)] px-3 py-3 font-semibold">
                                      Subject &amp; topic
                                    </th>
                                    <th className="border-b border-[var(--cb-line)] px-3 py-3 text-right font-semibold">
                                      Minutes
                                    </th>
                                    <th className="border-b border-[var(--cb-line)] px-3 py-3 font-semibold">
                                      Confidence
                                    </th>
                                    <th className="border-b border-[var(--cb-line)] py-3 pl-3 pr-5 text-right font-semibold">
                                      Actions
                                    </th>
                                  </tr>
                                </thead>
                                <tbody>
                                  <AnimatePresence initial={false}>
                                    {filteredSessions.map((s) => (
                                      <motion.tr
                                        key={s.id}
                                        layout={!reduce}
                                        initial={reduce ? false : { opacity: 0, y: 6 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={reduce ? undefined : { opacity: 0 }}
                                        className="cb-row border-b border-[var(--cb-line)] last:border-b-0"
                                      >
                                        <td className="whitespace-nowrap py-3 pl-5 pr-3 font-mono text-[12.5px] font-semibold">
                                          {s.date}
                                        </td>
                                        <td className="px-3 py-3">
                                          <div className="flex items-center gap-2.5">
                                            <SubjectBadge subject={s.subject} size="sm" />
                                            <div>
                                              <b className="font-semibold">{s.subject}</b>
                                              {s.topic && (
                                                <span className="cb-muted ml-2 text-[12.5px]">
                                                  ({s.topic})
                                                </span>
                                              )}
                                            </div>
                                          </div>
                                        </td>
                                        <td className="whitespace-nowrap px-3 py-3 text-right font-mono font-semibold">
                                          {s.minutes} min
                                        </td>
                                        <td className="whitespace-nowrap px-3 py-3">
                                          <span
                                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${
                                              s.confidence <= 2
                                                ? "bg-[var(--cb-down-soft)] text-[var(--cb-down)]"
                                                : s.confidence >= 4
                                                  ? "bg-[var(--cb-up-soft)] text-[var(--cb-up)]"
                                                  : "bg-[var(--cb-warn-soft)] text-[var(--cb-warn)]"
                                            }`}
                                          >
                                            {s.confidence} / 5 · {CONFIDENCE_LABELS[s.confidence]}
                                          </span>
                                        </td>
                                        <td className="whitespace-nowrap py-3 pl-3 pr-5 text-right">
                                          <div className="inline-flex items-center gap-2">
                                            <button
                                              type="button"
                                              className="cb-btn cb-btn-sm"
                                              onClick={() => openEditDrawer(s)}
                                            >
                                              <Pencil size={13} aria-hidden="true" />
                                              Edit
                                            </button>
                                            <button
                                              type="button"
                                              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[var(--cb-down-soft)] px-3 text-[12.5px] font-semibold text-[var(--cb-down)] transition-colors hover:brightness-95"
                                              onClick={() => handleDeleteSession(s.id)}
                                            >
                                              <Trash2 size={13} aria-hidden="true" />
                                              Delete
                                            </button>
                                          </div>
                                        </td>
                                      </motion.tr>
                                    ))}
                                  </AnimatePresence>
                                </tbody>
                              </table>
                            </div>

                            {/* Mobile stacked cards */}
                            <div className="grid divide-y divide-[var(--cb-line)] sm:hidden">
                              {filteredSessions.map((s) => (
                                <article key={s.id} className="grid gap-2.5 p-4">
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="flex items-start gap-2.5">
                                      <SubjectBadge subject={s.subject} size="sm" />
                                      <div>
                                        <span className="cb-faint block font-mono text-xs font-semibold">
                                          {s.date}
                                        </span>
                                        <b className="text-[15px] font-semibold">{s.subject}</b>
                                        {s.topic && (
                                          <p className="cb-muted text-[12.5px]">{s.topic}</p>
                                        )}
                                      </div>
                                    </div>
                                    <span className="rounded-full bg-[var(--cb-well)] px-2.5 py-1 font-mono text-xs font-semibold">
                                      {s.minutes} min
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between gap-2 pt-1">
                                    <span
                                      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                                        s.confidence <= 2
                                          ? "bg-[var(--cb-down-soft)] text-[var(--cb-down)]"
                                          : s.confidence >= 4
                                            ? "bg-[var(--cb-up-soft)] text-[var(--cb-up)]"
                                            : "bg-[var(--cb-warn-soft)] text-[var(--cb-warn)]"
                                      }`}
                                    >
                                      {s.confidence}/5 · {CONFIDENCE_LABELS[s.confidence]}
                                    </span>
                                    <div className="flex gap-2">
                                      <button
                                        type="button"
                                        className="cb-btn cb-btn-sm"
                                        onClick={() => openEditDrawer(s)}
                                      >
                                        Edit
                                      </button>
                                      <button
                                        type="button"
                                        className="inline-flex min-h-[36px] items-center rounded-full bg-[var(--cb-down-soft)] px-3 text-xs font-semibold text-[var(--cb-down)]"
                                        onClick={() => handleDeleteSession(s.id)}
                                      >
                                        Delete
                                      </button>
                                    </div>
                                  </div>
                                </article>
                              ))}
                            </div>
                          </>
                        )}
                      </section>
                    </motion.div>
                  )}

                  {view === "quiz" && (
                    <motion.div
                      key="quiz"
                      initial={reduce ? false : { opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reduce ? undefined : { opacity: 0, y: -8 }}
                      transition={{ duration: 0.3, ease: EXPO }}
                    >
                      <QuizStudio
                        knownSubjects={knownSubjects}
                        onLogQuizSession={handleQuizLogSession}
                        onActivity={triggerLiveStreak}
                        onToast={toast}
                      />
                    </motion.div>
                  )}

                  {view === "focus" && (
                    <motion.div
                      key="focus"
                      initial={reduce ? false : { opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reduce ? undefined : { opacity: 0, y: -8 }}
                      transition={{ duration: 0.3, ease: EXPO }}
                    >
                      <FocusAndExams
                        knownSubjects={knownSubjects}
                        exams={exams}
                        onAddExam={handleAddExamObj}
                        onRemoveExam={handleRemoveExam}
                        onLogFocusSession={handleFocusLogSession}
                        onActivity={triggerLiveStreak}
                        onToast={toast}
                      />
                    </motion.div>
                  )}

                  {view === "appearance" && (
                    <motion.div
                      key="appearance"
                      initial={reduce ? false : { opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reduce ? undefined : { opacity: 0, y: -8 }}
                      transition={{ duration: 0.3, ease: EXPO }}
                      className="grid gap-4"
                    >
                      {/* Student Profile Section */}
                      <section className="cb-pane grid gap-4 p-5 sm:p-6">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h2 className="flex items-center gap-2 text-[17px] font-semibold">
                              <UserCheck size={18} className="text-[var(--cb-primary)]" aria-hidden="true" />
                              Student Profile (Top-Left Display)
                            </h2>
                            <p className="cb-faint text-[13px]">
                              Shown in your top-left workspace corner. Unusual characters, numbers, or spam words are blocked automatically.
                            </p>
                          </div>
                          <button
                            type="button"
                            className="cb-btn cb-btn-sm"
                            onClick={() => setProfile(null)}
                          >
                            Show welcome screen
                          </button>
                        </div>

                        <form onSubmit={handleSaveProfileSettings} noValidate className="grid gap-3 border-t border-[var(--cb-line)] pt-4 sm:grid-cols-2 lg:grid-cols-4 sm:items-end">
                          <label className="grid gap-1">
                            <span className="cb-muted text-xs font-semibold">First name</span>
                            <input
                              type="text"
                              className="cb-input"
                              placeholder="First name"
                              aria-invalid={Boolean(profileErr.firstName)}
                              value={firstDraft}
                              onChange={(e) => {
                                setFirstDraft(e.target.value);
                                setProfileErr({});
                              }}
                            />
                            {profileErr.firstName && (
                              <span role="alert" className="text-xs font-semibold text-[var(--cb-down)]">
                                {profileErr.firstName}
                              </span>
                            )}
                          </label>
                          <label className="grid gap-1">
                            <span className="cb-muted text-xs font-semibold">Last name</span>
                            <input
                              type="text"
                              className="cb-input"
                              placeholder="Last name"
                              aria-invalid={Boolean(profileErr.lastName)}
                              value={lastDraft}
                              onChange={(e) => {
                                setLastDraft(e.target.value);
                                setProfileErr({});
                              }}
                            />
                            {profileErr.lastName && (
                              <span role="alert" className="text-xs font-semibold text-[var(--cb-down)]">
                                {profileErr.lastName}
                              </span>
                            )}
                          </label>
                          <label className="grid gap-1">
                            <span className="cb-muted text-xs font-semibold">Class or Exam</span>
                            <input
                              type="text"
                              className="cb-input"
                              placeholder="e.g. Class 10, JEE"
                              aria-invalid={Boolean(profileErr.academicTrack)}
                              value={trackDraft}
                              onChange={(e) => {
                                setTrackDraft(e.target.value);
                                setProfileErr({});
                              }}
                            />
                            {profileErr.academicTrack && (
                              <span role="alert" className="text-xs font-semibold text-[var(--cb-down)]">
                                {profileErr.academicTrack}
                              </span>
                            )}
                          </label>
                          <button type="submit" className="cb-btn cb-btn-ink">
                            Save profile
                          </button>
                        </form>
                      </section>

                      {/* Device Notifications & Reminders */}
                      <DeviceNotificationSettings
                        streakDays={effectiveStreakDays}
                        studiedToday={effectiveStudiedToday}
                        onToast={toast}
                      />

                      {/* Appearance & Colors */}
                      <section className="cb-pane grid gap-5 p-5 sm:p-6">
                        <div>
                          <h2 className="text-[17px] font-semibold">Appearance &amp; Colors</h2>
                          <p className="cb-faint text-[13px]">
                            Switch light or dark theme and pick a vibrant color palette. Saved automatically in your browser.
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--cb-line)] pt-4">
                          <div>
                            <b className="block font-semibold">Theme</b>
                            <small className="cb-faint text-xs">
                              Smooth circular transition across the whole planner.
                            </small>
                          </div>
                          <Segmented<StudyTheme>
                            label="Theme mode"
                            value={theme}
                            onChange={(t) =>
                              setThemeWithWipe(
                                t,
                                document.activeElement instanceof HTMLElement
                                  ? document.activeElement
                                  : null
                              )
                            }
                            items={[
                              { id: "light", label: "Light" },
                              { id: "dark", label: "Dark" },
                            ]}
                          />
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--cb-line)] pt-4">
                          <div>
                            <b className="block font-semibold">Color palette</b>
                            <small className="cb-faint text-xs">
                              Pastel is colorful by default; try Ocean, Sage, or Mono anytime.
                            </small>
                          </div>
                          <PalettePicker value={palette} onChange={setPalette} />
                        </div>
                      </section>

                      {/* Weekly Goal & Planner Title */}
                      <section className="cb-pane grid gap-4 p-5 sm:p-6">
                        <div>
                          <h2 className="text-[17px] font-semibold">Weekly Study Target &amp; Planner Name</h2>
                          <p className="cb-faint text-[13px]">
                            Personalize your weekly study-hour goal and cursive header subtitle.
                          </p>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                          <label className="grid gap-1.5">
                            <span className="cb-muted text-xs font-semibold">Planner title</span>
                            <input
                              type="text"
                              className="cb-input"
                              maxLength={40}
                              value={plannerTitle}
                              onChange={(e) => setPlannerTitle(e.target.value || "Study Spirit")}
                            />
                          </label>

                          <form onSubmit={handleGoalSubmit} className="grid gap-1.5">
                            <span className="cb-muted text-xs font-semibold">Weekly hours target</span>
                            <div className="flex gap-2">
                              <input
                                type="number"
                                min={0.5}
                                max={168}
                                step={0.5}
                                className="cb-input font-mono"
                                value={goalDraft}
                                onChange={(e) => {
                                  setGoalDraft(e.target.value);
                                  setGoalError(null);
                                }}
                              />
                              <button type="submit" className="cb-btn cb-btn-ink">
                                Update
                              </button>
                            </div>
                            {goalError && (
                              <span className="text-xs font-semibold text-[var(--cb-down)]">
                                {goalError}
                              </span>
                            )}
                          </form>
                        </div>
                      </section>

                      {/* Data Management (Clean Slate vs Sample Demo) */}
                      <section className="cb-pane grid gap-3 p-5 sm:p-6">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h2 className="flex items-center gap-2 text-[17px] font-semibold">
                              <Database size={17} className="text-[var(--cb-primary)]" aria-hidden="true" />
                              Browser Storage &amp; Demo Data
                            </h2>
                            <p className="cb-faint text-[13px]">
                              Starts at 0 sessions by default. Populate sample study sessions only if you want a quick preview.
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2 border-t border-[var(--cb-line)] pt-3">
                          <button
                            type="button"
                            className="cb-btn cb-btn-sm"
                            onClick={handleLoadSampleDemo}
                          >
                            <RotateCcw size={14} aria-hidden="true" />
                            Load sample demo data
                          </button>
                          <button
                            type="button"
                            className="cb-btn cb-btn-ghost cb-btn-sm text-[var(--cb-down)]"
                            onClick={handleClearAllData}
                          >
                            <Trash2 size={14} aria-hidden="true" />
                            Clear all logs (reset to 0)
                          </button>
                        </div>
                      </section>
                    </motion.div>
                  )}
                </AnimatePresence>
              </main>
            </div>

            {/* Slide-over Sheet for Add / Edit Study Session */}
            <Sheet
              open={sheetMode !== "closed"}
              onClose={() => {
                setSheetMode("closed");
                setEditingSession(null);
              }}
              title={sheetMode === "edit" ? "Edit study session" : "Log study session"}
            >
              <SessionForm
                knownSubjects={knownSubjects}
                existingSession={sheetMode === "edit" ? editingSession : null}
                initialValues={sheetMode === "add" ? sheetPrefill : undefined}
                submitLabel={sheetMode === "edit" ? "Save changes" : "Save study session"}
                onSubmit={sheetMode === "edit" ? handleSaveEdit : handleAddSession}
                onCancel={() => {
                  setSheetMode("closed");
                  setEditingSession(null);
                }}
              />
            </Sheet>

            <CookieConsentBanner />

            {/* Floating Toasts & Undo Delete */}
            <div
              className="pointer-events-none fixed inset-x-3 bottom-[86px] z-[90] grid justify-items-center gap-2 lg:bottom-5"
              role="status"
              aria-live="polite"
            >
              <AnimatePresence>
                {undoItem && (
                  <motion.div
                    layout
                    className="pointer-events-auto flex max-w-[min(440px,calc(100vw-24px))] items-center gap-3 rounded-full bg-[var(--cb-pill)] py-2 pl-4 pr-2 text-[13px] font-semibold text-[var(--cb-on-pill)] shadow-[var(--cb-shadow-pop)]"
                    initial={{ opacity: 0, y: 16, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 8, scale: 0.96 }}
                  >
                    <span className="truncate">
                      Deleted {undoItem.session.subject} ({undoItem.session.minutes}m)
                    </span>
                    <button
                      type="button"
                      onClick={handleUndoDelete}
                      className="rounded-full bg-[var(--cb-mint)] px-3.5 py-1.5 text-xs font-bold text-[#14202a]"
                    >
                      Undo
                    </button>
                  </motion.div>
                )}

                {toasts.map((t) => (
                  <motion.div
                    key={t.id}
                    layout
                    className="pointer-events-auto flex max-w-[min(400px,calc(100vw-24px))] items-center gap-2.5 rounded-full bg-[var(--cb-pill)] py-2 pl-2.5 pr-4 text-[13px] font-semibold text-[var(--cb-on-pill)] shadow-[var(--cb-shadow-pop)]"
                    initial={{ opacity: 0, y: 14, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 8, scale: 0.97 }}
                  >
                    <span className="grid h-6 w-6 flex-none place-items-center rounded-full bg-[var(--cb-mint)] text-[#14202a]">
                      <Check size={13} strokeWidth={2.5} aria-hidden="true" />
                    </span>
                    {t.text}
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </>
        )}
      </div>
    </MotionConfig>
  );
}
