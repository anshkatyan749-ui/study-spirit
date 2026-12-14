export const DEFAULT_SUBJECTS = [
  "Maths",
  "Science",
  "English",
  "History",
  "Computer Science",
] as const;

export const DEFAULT_GOAL_HOURS = 10;

export interface StudySession {
  id: string;
  date: string;
  subject: string;
  topic: string;
  minutes: number;
  confidence: number;
  createdAt: string;
  updatedAt: string;
}

export interface StudyExam {
  id: string;
  subject: string;
  title: string;
  date: string;
}

export interface SubjectTotal7d {
  subject: string;
  minutes: number;
  hours: number;
  avgConfidence: number;
  sessionCount: number;
}

export interface DailyTotal7d {
  date: string;
  label: string;
  minutes: number;
  hours: number;
  sessionCount: number;
}

export interface WeakestSubject {
  subject: string;
  avgConfidence: number;
  lowestConfidence: number;
  lastDate: string;
}

export interface DashboardStats {
  last7DaysMinutes: number;
  last7DaysHours: number;
  goalHours: number;
  progressPercent: number;
  remainingHours: number;
  dailyPaceHours: number;
  totalSessions7d: number;
  activeDays7d: number;
  subjectTotals7d: SubjectTotal7d[];
  dailyTotals7d: DailyTotal7d[];
  weakestSubject: WeakestSubject | null;
  streakDays: number;
}

export interface SmartAlert {
  id: string;
  severity: "warn" | "info" | "success";
  title: string;
  detail: string;
  subject?: string;
}

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;
const SHORT_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function formatNumber(value: number): string {
  return String(round2(value));
}

function parseDateParts(dateStr: unknown) {
  if (typeof dateStr !== "string") return null;
  const match = DATE_RE.exec(dateStr.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utc = new Date(Date.UTC(year, month - 1, day));
  if (
    utc.getUTCFullYear() !== year ||
    utc.getUTCMonth() !== month - 1 ||
    utc.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day, utcMs: utc.getTime(), dayOfWeek: utc.getUTCDay() };
}

function slugify(text: string): string {
  return String(text)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function makeId(prefix: string): string {
  return (
    globalThis.crypto?.randomUUID?.() ??
    `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  );
}

export function toLocalDateString(date: Date | number | string = new Date()): string {
  const d = date instanceof Date ? date : new Date(date);
  const year = String(d.getFullYear()).padStart(4, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addDays(dateStr: string, deltaDays: number): string {
  const parts = parseDateParts(dateStr);
  if (!parts || !Number.isInteger(deltaDays)) {
    throw new Error(`Invalid addDays arguments: (${dateStr}, ${deltaDays})`);
  }
  const shifted = new Date(parts.utcMs + deltaDays * MS_PER_DAY);
  const year = String(shifted.getUTCFullYear()).padStart(4, "0");
  const month = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const day = String(shifted.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function daysBetween(fromDateStr: string, toDateStr: string): number | null {
  const from = parseDateParts(fromDateStr);
  const to = parseDateParts(toDateStr);
  if (!from || !to) return null;
  return Math.round((to.utcMs - from.utcMs) / MS_PER_DAY);
}

export function isValidDateString(
  dateStr: unknown,
  todayStr = toLocalDateString(),
  { allowFuture = false } = {}
): { valid: boolean; reason?: string } {
  if (typeof dateStr !== "string" || dateStr.trim() === "") {
    return { valid: false, reason: "Enter a date." };
  }
  const trimmed = dateStr.trim();
  if (!DATE_RE.test(trimmed)) {
    return { valid: false, reason: "Use YYYY-MM-DD format." };
  }
  const parts = parseDateParts(trimmed);
  if (!parts) {
    return { valid: false, reason: "Enter a valid calendar date." };
  }
  if (parts.year < 2020 || parts.year > 2100) {
    return { valid: false, reason: "Year must be between 2020 and 2100." };
  }
  if (!allowFuture && trimmed > todayStr) {
    return { valid: false, reason: "Future dates are not allowed." };
  }
  return { valid: true };
}

export interface EntryInput {
  id?: string;
  date?: string;
  subject?: string;
  topic?: string;
  minutes?: string | number;
  confidence?: string | number;
  createdAt?: string;
}

export type EntryErrors = Partial<Record<"date" | "subject" | "topic" | "minutes" | "confidence", string>>;

export function validateEntry(
  input: EntryInput = {},
  todayStr = toLocalDateString()
): { ok: boolean; errors: EntryErrors; value?: StudySession } {
  const errors: EntryErrors = {};
  const rawDate = typeof input?.date === "string" ? input.date.trim() : "";
  const dateCheck = isValidDateString(rawDate, todayStr);
  if (!dateCheck.valid) {
    errors.date = dateCheck.reason;
  }

  const subject = typeof input?.subject === "string" ? input.subject.trim() : "";
  if (!subject) {
    errors.subject = "Enter or pick a subject.";
  } else if (subject.length > 60) {
    errors.subject = "Subject must be 60 characters or fewer.";
  }

  const topic = typeof input?.topic === "string" ? input.topic.trim() : "";
  if (topic.length > 80) {
    errors.topic = "Topic must be 80 characters or fewer.";
  }

  const rawMinutes = input?.minutes;
  const minutes =
    rawMinutes === "" || rawMinutes === null || rawMinutes === undefined
      ? NaN
      : Number(rawMinutes);
  if (!Number.isFinite(minutes)) {
    errors.minutes = "Enter minutes studied.";
  } else if (minutes <= 0) {
    errors.minutes = "Minutes must be greater than 0.";
  } else if (minutes > 1440) {
    errors.minutes = "Minutes cannot exceed 1440 in one day.";
  }

  const rawConfidence = input?.confidence;
  const confidence =
    rawConfidence === "" || rawConfidence === null || rawConfidence === undefined
      ? NaN
      : Number(rawConfidence);
  if (!Number.isInteger(confidence) || confidence < 1 || confidence > 5) {
    errors.confidence = "Select a confidence rating from 1 to 5.";
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  const now = new Date().toISOString();
  const id =
    typeof input?.id === "string" && input.id.trim()
      ? input.id.trim()
      : makeId("sess");

  return {
    ok: true,
    errors: {},
    value: {
      id,
      date: rawDate,
      subject,
      topic,
      minutes: Math.round(minutes),
      confidence,
      createdAt:
        typeof input?.createdAt === "string" && input.createdAt
          ? input.createdAt
          : now,
      updatedAt: now,
    },
  };
}

export function validateGoal(
  hours: string | number
): { ok: boolean; error?: string; value?: number } {
  const num =
    typeof hours === "number"
      ? hours
      : typeof hours === "string" && hours.trim() !== ""
        ? Number(hours)
        : NaN;

  if (!Number.isFinite(num) || num <= 0) {
    return { ok: false, error: "Weekly goal must be greater than 0 hours." };
  }
  if (num > 168) {
    return { ok: false, error: "Weekly goal cannot exceed 168 hours." };
  }
  return { ok: true, value: round2(num) };
}

export function validateExam(
  input: { id?: string; subject?: string; title?: string; date?: string } = {},
  todayStr = toLocalDateString()
): { ok: boolean; errors: Partial<Record<"subject" | "date", string>>; value?: StudyExam } {
  const errors: Partial<Record<"subject" | "date", string>> = {};
  const subject = typeof input?.subject === "string" ? input.subject.trim() : "";
  if (!subject) {
    errors.subject = "Enter the exam name.";
  }
  const title = typeof input?.title === "string" ? input.title.trim() : "";
  const rawDate = typeof input?.date === "string" ? input.date.trim() : "";
  const dateCheck = isValidDateString(rawDate, todayStr, { allowFuture: true });
  if (!dateCheck.valid) {
    errors.date = dateCheck.reason;
  } else if (rawDate < todayStr) {
    errors.date = "Exam date must be today or in the future.";
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    errors: {},
    value: {
      id:
        typeof input?.id === "string" && input.id.trim()
          ? input.id.trim()
          : makeId("exam"),
      subject,
      title: title || `${subject} exam`,
      date: rawDate,
    },
  };
}

export function getLast7DaysWindow(todayStr = toLocalDateString()): { start: string; end: string } {
  return {
    start: addDays(todayStr, -6),
    end: todayStr,
  };
}

function computeStreakDays(sessions: StudySession[], todayStr: string): number {
  const activeDates = new Set<string>();
  for (const session of sessions) {
    if (session?.date && session.date <= todayStr) {
      activeDates.add(session.date);
    }
  }
  let cursor: string | null = activeDates.has(todayStr)
    ? todayStr
    : activeDates.has(addDays(todayStr, -1))
      ? addDays(todayStr, -1)
      : null;

  let streak = 0;
  while (cursor && activeDates.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export function computeDashboardStats(
  sessions: StudySession[] = [],
  goalHours: number = DEFAULT_GOAL_HOURS,
  todayStr = toLocalDateString()
): DashboardStats {
  const list = Array.isArray(sessions) ? sessions : [];
  const goalCheck = validateGoal(goalHours);
  const safeGoalHours = goalCheck.ok && goalCheck.value ? goalCheck.value : DEFAULT_GOAL_HOURS;
  const { start, end } = getLast7DaysWindow(todayStr);

  let last7DaysMinutes = 0;
  let totalSessions7d = 0;
  const active7dDates = new Set<string>();
  const subject7dMap = new Map<
    string,
    { subject: string; minutes: number; confSum: number; sessionCount: number }
  >();
  const subjectAllMap = new Map<
    string,
    { subject: string; confSum: number; count: number; lowestConfidence: number; lastDate: string }
  >();
  const dailyMap = new Map<string, { minutes: number; sessionCount: number }>();

  for (let i = 0; i < 7; i += 1) {
    const d = addDays(start, i);
    dailyMap.set(d, { minutes: 0, sessionCount: 0 });
  }

  for (const s of list) {
    if (!s || typeof s.subject !== "string" || !s.date) continue;
    const rawSubj = s.subject.trim();
    if (!rawSubj) continue;
    const key = rawSubj.toLowerCase();
    const mins = Number(s.minutes) || 0;
    const conf = Number(s.confidence) || 0;

    let allEntry = subjectAllMap.get(key);
    if (!allEntry) {
      allEntry = {
        subject: rawSubj,
        confSum: 0,
        count: 0,
        lowestConfidence: conf,
        lastDate: s.date,
      };
      subjectAllMap.set(key, allEntry);
    } else if (s.date >= allEntry.lastDate) {
      allEntry.subject = rawSubj;
    }
    allEntry.confSum += conf;
    allEntry.count += 1;
    if (conf < allEntry.lowestConfidence) allEntry.lowestConfidence = conf;
    if (s.date > allEntry.lastDate) allEntry.lastDate = s.date;

    if (s.date >= start && s.date <= end) {
      last7DaysMinutes += mins;
      totalSessions7d += 1;
      active7dDates.add(s.date);

      const dayBucket = dailyMap.get(s.date);
      if (dayBucket) {
        dayBucket.minutes += mins;
        dayBucket.sessionCount += 1;
      }

      let entry7d = subject7dMap.get(key);
      if (!entry7d) {
        entry7d = {
          subject: rawSubj,
          minutes: 0,
          confSum: 0,
          sessionCount: 0,
        };
        subject7dMap.set(key, entry7d);
      }
      entry7d.minutes += mins;
      entry7d.confSum += conf;
      entry7d.sessionCount += 1;
    }
  }

  const subjectTotals7d: SubjectTotal7d[] = Array.from(subject7dMap.values())
    .map((item) => ({
      subject: item.subject,
      minutes: item.minutes,
      hours: round2(item.minutes / 60),
      avgConfidence: round2(item.confSum / item.sessionCount),
      sessionCount: item.sessionCount,
    }))
    .sort((a, b) => b.minutes - a.minutes || a.subject.localeCompare(b.subject));

  const dailyTotals7d: DailyTotal7d[] = Array.from(dailyMap.entries()).map(([date, info]) => {
    const parts = parseDateParts(date);
    const label = parts ? SHORT_DAYS[parts.dayOfWeek] ?? date.slice(5) : date.slice(5);
    return {
      date,
      label,
      minutes: info.minutes,
      hours: round2(info.minutes / 60),
      sessionCount: info.sessionCount,
    };
  });

  let weakestSubject: (WeakestSubject & { _exactAvg?: number }) | null = null;
  for (const item of subjectAllMap.values()) {
    const exactAvg = item.confSum / item.count;
    const candidate = {
      subject: item.subject,
      avgConfidence: round2(exactAvg),
      lowestConfidence: item.lowestConfidence,
      lastDate: item.lastDate,
      _exactAvg: exactAvg,
    };
    if (
      !weakestSubject ||
      candidate._exactAvg < (weakestSubject._exactAvg ?? 0) - 1e-9 ||
      (Math.abs(candidate._exactAvg - (weakestSubject._exactAvg ?? 0)) <= 1e-9 &&
        (candidate.lowestConfidence < weakestSubject.lowestConfidence ||
          (candidate.lowestConfidence === weakestSubject.lowestConfidence &&
            candidate.lastDate < weakestSubject.lastDate)))
    ) {
      weakestSubject = candidate;
    }
  }
  const cleanWeakest: WeakestSubject | null = weakestSubject
    ? {
        subject: weakestSubject.subject,
        avgConfidence: weakestSubject.avgConfidence,
        lowestConfidence: weakestSubject.lowestConfidence,
        lastDate: weakestSubject.lastDate,
      }
    : null;

  const last7DaysHours = round2(last7DaysMinutes / 60);
  const goalMinutes = safeGoalHours * 60;
  const progressPercent =
    goalMinutes > 0 ? Math.min(100, Math.round((last7DaysMinutes / goalMinutes) * 100)) : 0;
  const remainingHours = Math.max(0, round2((goalMinutes - last7DaysMinutes) / 60));
  const dailyPaceHours =
    remainingHours > 0 ? Math.max(0.1, round2(remainingHours / 7)) : 0;

  return {
    last7DaysMinutes,
    last7DaysHours,
    goalHours: safeGoalHours,
    progressPercent,
    remainingHours,
    dailyPaceHours,
    totalSessions7d,
    activeDays7d: active7dDates.size,
    subjectTotals7d,
    dailyTotals7d,
    weakestSubject: cleanWeakest,
    streakDays: computeStreakDays(list, todayStr),
  };
}

export function computeSmartAlerts(
  sessions: StudySession[] = [],
  goalHours: number = DEFAULT_GOAL_HOURS,
  trackedSubjects: readonly string[] = DEFAULT_SUBJECTS,
  todayStr = toLocalDateString()
): SmartAlert[] {
  const list = Array.isArray(sessions) ? sessions : [];
  const stats = computeDashboardStats(list, goalHours, todayStr);

  const trackedByKey = new Map<string, string>();
  if (Array.isArray(trackedSubjects)) {
    for (const t of trackedSubjects) {
      const clean = typeof t === "string" ? t.trim() : "";
      if (clean && !trackedByKey.has(clean.toLowerCase())) {
        trackedByKey.set(clean.toLowerCase(), clean);
      }
    }
  }
  const lastDateBySubjectKey = new Map<string, string>();

  for (const s of list) {
    if (!s?.subject || !s?.date) continue;
    const clean = s.subject.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!trackedByKey.has(key)) trackedByKey.set(key, clean);
    const prev = lastDateBySubjectKey.get(key);
    if (!prev || s.date > prev) {
      lastDateBySubjectKey.set(key, s.date);
    }
  }

  const inactivityAlerts: Array<SmartAlert & { daysAgo: number }> = [];
  for (const [key, subject] of trackedByKey.entries()) {
    const lastDate = lastDateBySubjectKey.get(key);
    if (!lastDate) continue;
    const daysAgo = daysBetween(lastDate, todayStr);
    if (daysAgo !== null && daysAgo >= 3) {
      inactivityAlerts.push({
        id: `inactivity-${slugify(subject)}`,
        severity: "warn",
        subject,
        daysAgo,
        title: `You haven\u2019t studied ${subject} for ${daysAgo} days. Time to revise it!`,
        detail: `Last session was on ${lastDate}. Add a quick review to clear this reminder.`,
      });
    }
  }

  inactivityAlerts.sort(
    (a, b) => b.daysAgo - a.daysAgo || (a.subject ?? "").localeCompare(b.subject ?? "")
  );

  const alerts: SmartAlert[] = inactivityAlerts.map(({ daysAgo: _daysAgo, ...alert }) => alert);

  if (stats.remainingHours > 0) {
    const dailyPace = Math.max(0.1, Math.round((stats.remainingHours / 7) * 10) / 10);
    alerts.push({
      id: "goal-gap",
      severity: "info",
      title: `You\u2019re ${formatNumber(stats.remainingHours)} hours short of this week\u2019s target.`,
      detail: `${formatNumber(stats.last7DaysHours)} h logged of ${formatNumber(stats.goalHours)} h in the last 7 days (~${formatNumber(dailyPace)} h/day pace).`,
    });
  } else {
    alerts.push({
      id: "goal-reached",
      severity: "success",
      title: `Weekly target reached with ${formatNumber(stats.last7DaysHours)} hours logged.`,
      detail: `Your ${formatNumber(stats.goalHours)}-hour goal for the last 7 days is complete.`,
    });
  }

  if (stats.weakestSubject && stats.weakestSubject.avgConfidence <= 2.5) {
    const { subject, avgConfidence, lowestConfidence, lastDate } = stats.weakestSubject;
    alerts.push({
      id: `low-confidence-${slugify(subject)}`,
      severity: "warn",
      subject,
      title: `${subject} has the lowest confidence (${formatNumber(avgConfidence)} / 5).`,
      detail: `Lowest rating recorded was ${lowestConfidence} / 5 on ${lastDate}. Schedule targeted revision next.`,
    });
  }

  return alerts;
}

export function computeStudyCoachNote(
  stats: DashboardStats,
  alerts: SmartAlert[] = [],
  exams: StudyExam[] = [],
  todayStr = toLocalDateString()
): string {
  if (!stats || (stats.totalSessions7d === 0 && !stats.weakestSubject)) {
    return "Log your first study session to unlock a personalized next-step recommendation.";
  }

  const upcoming = (Array.isArray(exams) ? exams : [])
    .map((exam) => ({
      ...exam,
      daysLeft: daysBetween(todayStr, exam.date),
    }))
    .filter((exam): exam is StudyExam & { daysLeft: number } => exam.daysLeft !== null && exam.daysLeft >= 0)
    .sort((a, b) => a.daysLeft - b.daysLeft);

  const inactive = alerts.find((a) => a.id.startsWith("inactivity-"));
  const parts: string[] = [];

  if (upcoming.length > 0 && upcoming[0].daysLeft <= 10) {
    const nextExam = upcoming[0];
    const whenText =
      nextExam.daysLeft === 0
        ? "today"
        : `in ${nextExam.daysLeft} ${nextExam.daysLeft === 1 ? "day" : "days"}`;
    parts.push(`${nextExam.title} is ${whenText}`);
  }

  if (inactive?.subject) {
    parts.push(`revise ${inactive.subject} next to reset your inactivity gap`);
  } else if (stats.weakestSubject) {
    parts.push(
      `spend 35–45 min on ${stats.weakestSubject.subject} to lift its ${formatNumber(stats.weakestSubject.avgConfidence)}/5 confidence`
    );
  }

  if (stats.remainingHours > 0) {
    const minsPerDay = Math.max(15, Math.round((stats.remainingHours * 60) / 7));
    parts.push(`aim for ~${minsPerDay} min daily to hit your ${formatNumber(stats.goalHours)} h weekly goal`);
  }

  if (parts.length === 0) {
    return "Weekly goal complete. Keep daily momentum with a short review session.";
  }
  const joined = parts.join("; ");
  return joined.charAt(0).toUpperCase() + joined.slice(1) + ".";
}

export function filterSessions(
  sessions: StudySession[] = [],
  { subject = "", query = "", dateFrom = "", dateTo = "" }: {
    subject?: string;
    query?: string;
    dateFrom?: string;
    dateTo?: string;
  } = {}
): StudySession[] {
  const list = Array.isArray(sessions) ? sessions : [];
  const subjNeedle = typeof subject === "string" ? subject.trim().toLowerCase() : "";
  const queryNeedle = typeof query === "string" ? query.trim().toLowerCase() : "";
  const from = typeof dateFrom === "string" ? dateFrom.trim() : "";
  const to = typeof dateTo === "string" ? dateTo.trim() : "";

  return list
    .filter((s) => {
      if (!s || typeof s.subject !== "string") return false;
      if (subjNeedle && s.subject.toLowerCase() !== subjNeedle) return false;
      if (from && s.date < from) return false;
      if (to && s.date > to) return false;
      if (queryNeedle) {
        const hay = `${s.subject} ${s.topic || ""}`.toLowerCase();
        if (!hay.includes(queryNeedle)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (a.date !== b.date) return a.date > b.date ? -1 : 1;
      const ca = a.createdAt || "";
      const cb = b.createdAt || "";
      if (ca !== cb) return ca > cb ? -1 : 1;
      return String(b.id || "").localeCompare(String(a.id || ""));
    });
}

export function createSampleData(todayStr = toLocalDateString()): StudySession[] {
  return [
    {
      id: "sample-history-today",
      date: todayStr,
      subject: "History",
      topic: "Industrial Revolution causes",
      minutes: 50,
      confidence: 4,
      createdAt: `${todayStr}T16:30:00.000Z`,
      updatedAt: `${todayStr}T16:30:00.000Z`,
    },
    {
      id: "sample-maths-1d",
      date: addDays(todayStr, -1),
      subject: "Maths",
      topic: "Algebra",
      minutes: 45,
      confidence: 3,
      createdAt: `${addDays(todayStr, -1)}T17:15:00.000Z`,
      updatedAt: `${addDays(todayStr, -1)}T17:15:00.000Z`,
    },
    {
      id: "sample-english-2d",
      date: addDays(todayStr, -2),
      subject: "English",
      topic: "Essay structure & thesis",
      minutes: 40,
      confidence: 4,
      createdAt: `${addDays(todayStr, -2)}T15:40:00.000Z`,
      updatedAt: `${addDays(todayStr, -2)}T15:40:00.000Z`,
    },
    {
      id: "sample-science-3d",
      date: addDays(todayStr, -3),
      subject: "Science",
      topic: "Chemical bonding & equations",
      minutes: 45,
      confidence: 2,
      createdAt: `${addDays(todayStr, -3)}T18:00:00.000Z`,
      updatedAt: `${addDays(todayStr, -3)}T18:00:00.000Z`,
    },
  ];
}

export function createSampleExams(todayStr = toLocalDateString()): StudyExam[] {
  return [
    {
      id: "sample-exam-science",
      subject: "Science",
      title: "Science Unit Test",
      date: addDays(todayStr, 6),
    },
  ];
}

const NAME_VALID_RE = /^[A-Za-z][A-Za-z\s'-]{0,38}[A-Za-z]?$/;
const REPEATED_CHAR_RE = /(.)\1\1\1/i;
const BANNED_NAME_WORDS = new Set([
  "test", "testing", "asdf", "qwerty", "admin", "null", "undefined",
  "none", "fake", "spam", "user", "demo", "na", "xxx",
]);

export function validateNamePart(
  raw: unknown,
  label: string
): { ok: boolean; value?: string; error?: string } {
  const value = typeof raw === "string" ? raw.trim().replace(/\s+/g, " ") : "";
  if (!value) {
    return { ok: false, error: `${label} is required.` };
  }
  if (value.length < 2) {
    return { ok: false, error: `${label} must be at least 2 letters.` };
  }
  if (value.length > 40) {
    return { ok: false, error: `${label} must be 40 characters or fewer.` };
  }
  if (/[<>/{}[\]\\;=$@0-9]/.test(value) || !NAME_VALID_RE.test(value)) {
    return {
      ok: false,
      error: `${label} may contain only letters, spaces, hyphens, or apostrophes.`,
    };
  }
  if (REPEATED_CHAR_RE.test(value) || BANNED_NAME_WORDS.has(value.toLowerCase())) {
    return {
      ok: false,
      error: `Enter a real ${label.toLowerCase()} without repeated or placeholder text.`,
    };
  }
  const formatted = value
    .split(" ")
    .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : ""))
    .join(" ");
  return { ok: true, value: formatted };
}

export function validateStudentName(firstName: unknown, lastName: unknown): {
  ok: boolean;
  errors: { firstName?: string; lastName?: string };
  fullName?: string;
  first?: string;
  last?: string;
} {
  const f = validateNamePart(firstName, "First name");
  const l = validateNamePart(lastName, "Last name");
  if (!f.ok || !l.ok) {
    return {
      ok: false,
      errors: {
        firstName: f.error,
        lastName: l.error,
      },
    };
  }
  return {
    ok: true,
    errors: {},
    first: f.value,
    last: l.value,
    fullName: `${f.value} ${l.value}`,
  };
}

export function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "SS";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}

const TRACK_VALID_RE = /^[A-Za-z0-9][A-Za-z0-9\s.&+/,'()-]{0,46}[A-Za-z0-9)]?$/;

export function validateAcademicTrack(raw: unknown): {
  ok: boolean;
  value?: string;
  error?: string;
} {
  const value = typeof raw === "string" ? raw.trim().replace(/\s+/g, " ") : "";
  if (!value) {
    return {
      ok: false,
      error: "Select or enter your class or exam (e.g., Class 10, JEE, Boards).",
    };
  }
  if (value.length < 2 || value.length > 48) {
    return {
      ok: false,
      error: "Class or exam must be between 2 and 48 characters.",
    };
  }
  if (/[<>/{}[\]\\;=$@]/.test(value) || !TRACK_VALID_RE.test(value)) {
    return {
      ok: false,
      error: "Use standard letters, numbers, or spaces for your class or exam.",
    };
  }
  if (REPEATED_CHAR_RE.test(value) || BANNED_NAME_WORDS.has(value.toLowerCase())) {
    return {
      ok: false,
      error: "Enter a real class or exam name (no placeholder or repeated text).",
    };
  }
  return { ok: true, value };
}

export function setCookie(name: string, value: string, days = 180): void {
  if (typeof document === "undefined") return;
  const expires = new Date(Date.now() + days * MS_PER_DAY).toUTCString();
  document.cookie = `${encodeURIComponent(name)}=${encodeURIComponent(value)}; expires=${expires}; path=/; SameSite=Lax`;
}

export function getCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const needle = `${encodeURIComponent(name)}=`;
  const parts = document.cookie.split("; ");
  for (const part of parts) {
    if (part.startsWith(needle)) {
      return decodeURIComponent(part.slice(needle.length));
    }
  }
  return null;
}

export function deleteCookie(name: string): void {
  if (typeof document === "undefined") return;
  document.cookie = `${encodeURIComponent(name)}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; SameSite=Lax`;
}
