import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_SUBJECTS,
  DEFAULT_GOAL_HOURS,
  toLocalDateString,
  addDays,
  daysBetween,
  isValidDateString,
  validateEntry,
  validateGoal,
  validateExam,
  validateStudentName,
  validateAcademicTrack,
  getInitials,
  getLast7DaysWindow,
  computeDashboardStats,
  computeSmartAlerts,
  computeStudyCoachNote,
  filterSessions,
  createSampleData,
  createSampleExams,
} from "../src/lib/study-logic.ts";
import { extractYouTubeVideoId } from "../src/lib/material-extractor.ts";
import {
  buildMindMapFromMaterial,
  generateQuizAndMindMapLocal,
} from "../src/lib/quiz-engine.ts";

const TODAY = "2026-12-11";

test("constants and date helpers work cleanly", () => {
  assert.deepEqual(DEFAULT_SUBJECTS, [
    "Maths",
    "Science",
    "English",
    "History",
    "Computer Science",
  ]);
  assert.equal(DEFAULT_GOAL_HOURS, 10);
  assert.equal(toLocalDateString(new Date(2026, 11, 11)), "2026-12-11");
  assert.equal(addDays("2024-02-28", 1), "2024-02-29");
  assert.equal(addDays("2026-01-01", -1), "2025-12-31");
  assert.equal(daysBetween("2026-12-08", TODAY), 3);
});

test("isValidDateString rejects invalid, impossible, and future dates", () => {
  assert.equal(isValidDateString("", TODAY).valid, false);
  assert.equal(isValidDateString("2026-02-30", TODAY).valid, false);
  assert.equal(isValidDateString("2026-13-01", TODAY).valid, false);
  assert.equal(isValidDateString("2019-12-31", TODAY).valid, false);
  assert.equal(isValidDateString("2026-12-12", TODAY).valid, false);
  assert.equal(isValidDateString("2026-12-12", TODAY, { allowFuture: true }).valid, true);
  assert.equal(isValidDateString(TODAY, TODAY).valid, true);
});

test("validateEntry enforces required fields and bounds", () => {
  const bad = validateEntry(
    { date: "2026-02-30", subject: "  ", minutes: -10, confidence: 6 },
    TODAY
  );
  assert.equal(bad.ok, false);
  assert.ok(bad.errors.date);
  assert.ok(bad.errors.subject);
  assert.ok(bad.errors.minutes);
  assert.ok(bad.errors.confidence);

  const ok = validateEntry(
    { date: TODAY, subject: "Maths", topic: "Algebra", minutes: "45", confidence: "3" },
    TODAY
  );
  assert.equal(ok.ok, true);
  assert.equal(ok.value?.minutes, 45);
  assert.equal(ok.value?.confidence, 3);
});

test("validateGoal and validateExam enforce bounds", () => {
  assert.equal(validateGoal(0).ok, false);
  assert.equal(validateGoal(-5).ok, false);
  assert.equal(validateGoal(169).ok, false);
  assert.equal(validateGoal("12.5").value, 12.5);

  assert.equal(validateExam({ subject: "", date: TODAY }, TODAY).ok, false);
  assert.equal(validateExam({ subject: "Maths", date: addDays(TODAY, -1) }, TODAY).ok, false);
  const validExam = validateExam(
    { subject: "Science", title: "Midterm", date: addDays(TODAY, 4) },
    TODAY
  );
  assert.equal(validExam.ok, true);
  assert.equal(validExam.value?.title, "Midterm");
});

test("getLast7DaysWindow and computeDashboardStats compute 7-day totals and daily series", () => {
  const win = getLast7DaysWindow(TODAY);
  assert.equal(win.start, "2026-12-05");
  assert.equal(win.end, "2026-12-11");

  const sessions = createSampleData(TODAY);
  const stats = computeDashboardStats(sessions, 10, TODAY);
  assert.equal(stats.last7DaysMinutes, 180);
  assert.equal(stats.last7DaysHours, 3);
  assert.equal(stats.progressPercent, 30);
  assert.equal(stats.remainingHours, 7);
  assert.equal(stats.dailyTotals7d.length, 7);
  assert.equal(stats.activeDays7d, 4);
  assert.equal(stats.weakestSubject?.subject, "Science");
});

test("smart alerts react immediately when Science session is added or goal changes", () => {
  const sample = createSampleData(TODAY);
  const initialAlerts = computeSmartAlerts(sample, DEFAULT_GOAL_HOURS, DEFAULT_SUBJECTS, TODAY);
  assert.ok(
    initialAlerts.some((a) => a.title === "You haven\u2019t studied Science for 3 days. Time to revise it!")
  );
  assert.ok(
    initialAlerts.some((a) => a.title === "You\u2019re 7 hours short of this week\u2019s target.")
  );

  const updated = [
    ...sample,
    {
      id: "new-sci",
      date: TODAY,
      subject: "Science",
      topic: "Optics",
      minutes: 60,
      confidence: 4,
      createdAt: `${TODAY}T18:00:00.000Z`,
      updatedAt: `${TODAY}T18:00:00.000Z`,
    },
  ];
  const nextAlerts = computeSmartAlerts(updated, DEFAULT_GOAL_HOURS, DEFAULT_SUBJECTS, TODAY);
  assert.equal(nextAlerts.some((a) => a.id === "inactivity-science"), false);
  assert.ok(
    nextAlerts.some((a) => a.title === "You\u2019re 6 hours short of this week\u2019s target.")
  );
});

test("filterSessions sorts newest first and filters cleanly", () => {
  const sessions = createSampleData(TODAY);
  const sorted = filterSessions(sessions);
  assert.equal(sorted[0]?.date, TODAY);
  assert.equal(sorted[sorted.length - 1]?.subject, "Science");

  const byQuery = filterSessions(sessions, { query: "algebra" });
  assert.equal(byQuery.length, 1);
  assert.equal(byQuery[0]?.subject, "Maths");
});

test("computeStudyCoachNote uses real exam, inactivity, and goal data", () => {
  const sample = createSampleData(TODAY);
  const stats = computeDashboardStats(sample, DEFAULT_GOAL_HOURS, TODAY);
  const alerts = computeSmartAlerts(sample, DEFAULT_GOAL_HOURS, DEFAULT_SUBJECTS, TODAY);
  const exams = createSampleExams(TODAY);
  const note = computeStudyCoachNote(stats, alerts, exams, TODAY);
  assert.match(note, /Science Unit Test/);
  assert.match(note, /Science/);
});


test("validateStudentName blocks unusual inputs and normalizes valid names", () => {
  assert.equal(validateStudentName("", "Patel").ok, false);
  assert.equal(validateStudentName("Riya123", "Patel").ok, false);
  assert.equal(validateStudentName("aaaa", "Patel").ok, false);
  assert.equal(validateStudentName("<script>", "Test").ok, false);
  assert.equal(validateStudentName("test", "user").ok, false);

  const valid = validateStudentName("  riya ", " sharma ");
  assert.equal(valid.ok, true);
  assert.equal(valid.first, "Riya");
  assert.equal(valid.last, "Sharma");
  assert.equal(valid.fullName, "Riya Sharma");
  assert.equal(getInitials("Riya Sharma"), "RS");

  assert.equal(validateAcademicTrack("").ok, false);
  assert.equal(validateAcademicTrack("<script>").ok, false);
  assert.equal(validateAcademicTrack("aaaa").ok, false);
  assert.equal(validateAcademicTrack("  Class 10 CBSE  ").value, "Class 10 CBSE");
});

test("subject alerts and stats unify casing across Science and science", () => {
  const sample = createSampleData(TODAY);
  const withLowerScience = [
    ...sample,
    {
      id: "lower-sci",
      date: TODAY,
      subject: "science",
      topic: "Optics",
      minutes: 30,
      confidence: 5,
      createdAt: `${TODAY}T19:00:00.000Z`,
      updatedAt: `${TODAY}T19:00:00.000Z`,
    },
  ];
  const alerts = computeSmartAlerts(withLowerScience, DEFAULT_GOAL_HOURS, DEFAULT_SUBJECTS, TODAY);
  assert.equal(alerts.some((a) => a.id === "inactivity-science"), false);
});

test("extractYouTubeVideoId parses standard, short, and shorts URLs", () => {
  assert.equal(extractYouTubeVideoId("https://www.youtube.com/watch?v=dQw4w9WgXcQ"), "dQw4w9WgXcQ");
  assert.equal(extractYouTubeVideoId("https://youtu.be/dQw4w9WgXcQ"), "dQw4w9WgXcQ");
  assert.equal(extractYouTubeVideoId("https://www.youtube.com/shorts/abcDEF12345"), "abcDEF12345");
  assert.equal(extractYouTubeVideoId("https://example.com/not-youtube"), null);
});

test("quiz-engine builds 5-30 questions and mind map branches from study notes", () => {
  const sampleNotes =
    "Photosynthesis converts sunlight into chemical energy inside chloroplasts. Chlorophyll absorbs red and blue light wavelengths efficiently. During the Calvin cycle, carbon dioxide is fixed into glucose molecules. Mitochondria later break down glucose through cellular respiration to produce ATP.";

  const mindMap = buildMindMapFromMaterial(sampleNotes, "Science");
  assert.equal(mindMap.centralTopic, "Science");
  assert.ok(mindMap.branches.length >= 3);

  const pack5 = generateQuizAndMindMapLocal({
    rawText: sampleNotes,
    subject: "Science",
    questionCount: 5,
    difficulty: "medium",
    sourceLabel: "Biology Notes",
  });
  assert.equal(pack5.questions.length, 5);
  assert.ok(pack5.questions.every((q) => q.options.length === 4));

  const pack25 = generateQuizAndMindMapLocal({
    rawText: sampleNotes,
    subject: "Science",
    questionCount: 25,
    difficulty: "hard",
    sourceLabel: "Biology Notes",
  });
  assert.equal(pack25.questions.length, 25);
});
