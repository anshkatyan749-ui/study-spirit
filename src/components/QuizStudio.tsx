import { useEffect, useState, type ChangeEvent } from "react";
import { motion, useReducedMotion } from "motion/react";
import {
  BrainCircuit,
  CheckCircle2,
  Clock,
  FileText,
  GitBranch,
  Image as ImageIcon,
  KeyRound,
  Link2,
  Loader2,
  Sparkles,
  Upload,
  Video,
  XCircle,
} from "lucide-react";
import {
  EXPO,
  Segmented,
} from "@/components/ui/corbel-primitives";
import { SubjectBadge } from "@/components/ui/SubjectLogos";
import {
  extractTextFromFile,
  fetchYouTubeMetadata,
} from "@/lib/material-extractor";
import {
  generateQuizAndMindMapLocal,
  generateQuizWithGemini,
  type GeneratedStudyPack,
  type QuizDifficulty,
  type QuizTimerOption,
} from "@/lib/quiz-engine";
import { DEFAULT_SUBJECTS, toLocalDateString } from "@/lib/study-logic";

type SourceMode = "notes" | "file" | "youtube";
type OutputView = "quiz" | "mindmap";

const GEMINI_KEY_STORAGE = "studyspirit_byok_gemini";

export function QuizStudio({
  knownSubjects,
  onLogQuizSession,
  onActivity,
  onToast,
}: {
  knownSubjects: string[];
  onLogQuizSession: (payload: {
    subject: string;
    topic: string;
    minutes: number;
    confidence: number;
    date: string;
  }) => void;
  onActivity?: (reason: string) => void;
  onToast: (msg: string) => void;
}) {
  const reduce = useReducedMotion();
  const subjects = knownSubjects.length > 0 ? knownSubjects : [...DEFAULT_SUBJECTS];

  const [subject, setSubject] = useState<string>(subjects[0] ?? "Science");
  const [sourceMode, setSourceMode] = useState<SourceMode>("notes");
  const [notesText, setNotesText] = useState("");
  const [sourceLabel, setSourceLabel] = useState("Pasted study notes");

  // File extraction state
  const [extracting, setExtracting] = useState(false);
  const [extractProgress, setExtractProgress] = useState(0);
  const [extractStatus, setExtractStatus] = useState("");
  const [extractNote, setExtractNote] = useState<string | null>(null);
  const [imagePayload, setImagePayload] = useState<{ base64: string; mime: string } | null>(null);

  // YouTube state
  const [ytUrl, setYtUrl] = useState("");
  const [ytMeta, setYtMeta] = useState<{
    videoId: string;
    title: string;
    author: string;
    thumbnailUrl: string;
  } | null>(null);
  const [ytLoading, setYtLoading] = useState(false);

  // Quiz configuration
  const [questionCount, setQuestionCount] = useState<number>(10);
  const [timerMinutes, setTimerMinutes] = useState<QuizTimerOption>(15);
  const [difficulty, setDifficulty] = useState<QuizDifficulty>("medium");

  // Optional BYOK Gemini
  const [showByok, setShowByok] = useState(false);
  const [geminiKey, setGeminiKey] = useState(() => {
    try {
      return localStorage.getItem(GEMINI_KEY_STORAGE) ?? "";
    } catch {
      return "";
    }
  });

  // Generated pack & runner state
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [pack, setPack] = useState<GeneratedStudyPack | null>(null);
  const [outputView, setOutputView] = useState<OutputView>("quiz");
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submittedQuiz, setSubmittedQuiz] = useState(false);
  const [loggedToHistory, setLoggedToHistory] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const [startedAtMs, setStartedAtMs] = useState<number>(0);

  // Quiz countdown timer
  useEffect(() => {
    if (!pack || submittedQuiz || remainingSeconds === null || remainingSeconds <= 0) {
      return;
    }
    const id = window.setInterval(() => {
      setRemainingSeconds((prev) => (prev === null || prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [pack, submittedQuiz, remainingSeconds]);

  useEffect(() => {
    if (pack && !submittedQuiz && remainingSeconds === 0) {
      setSubmittedQuiz(true);
      onToast("Quiz time is up. Review your answers.");
    }
  }, [pack, submittedQuiz, remainingSeconds, onToast]);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setGenError(null);
    setExtractNote(null);
    setImagePayload(null);
    setExtracting(true);
    setExtractProgress(10);
    setExtractStatus("Preparing file...");

    try {
      const res = await extractTextFromFile(file, (pct, status) => {
        setExtractProgress(pct);
        setExtractStatus(status);
      });
      setSourceLabel(res.sourceLabel);
      if (res.text) {
        setNotesText(res.text);
      }
      if (res.imageBase64 && res.imageMimeType) {
        setImagePayload({ base64: res.imageBase64, mime: res.imageMimeType });
      }
      if (res.note) {
        setExtractNote(res.note);
      }
      onToast(`Loaded ${file.name}`);
    } catch (err) {
      setGenError(err instanceof Error ? err.message : "Could not read that file.");
    } finally {
      setExtracting(false);
      e.target.value = "";
    }
  };

  const handleLoadYouTube = async () => {
    setGenError(null);
    setYtLoading(true);
    try {
      const meta = await fetchYouTubeMetadata(ytUrl);
      setYtMeta(meta);
      setSourceLabel(`YouTube: ${meta.title}`);
      if (!notesText.trim()) {
        setNotesText(`Video title: ${meta.title} by ${meta.author}. `);
      }
      setExtractNote(
        "YouTube blocks direct browser caption downloads without a backend proxy. Paste key points or the video transcript below so questions come directly from the video."
      );
      onToast(`Loaded YouTube info: ${meta.title}`);
    } catch (err) {
      setGenError(err instanceof Error ? err.message : "Invalid YouTube link.");
    } finally {
      setYtLoading(false);
    }
  };

  const handleGenerate = async () => {
    setGenError(null);
    const trimmed = notesText.trim();
    if (trimmed.length < 25 && !imagePayload) {
      setGenError(
        "Paste at least a short paragraph of notes (25+ characters) or upload a PDF/image so we can build accurate questions and a mind map."
      );
      return;
    }

    setGenerating(true);
    try {
      let generated: GeneratedStudyPack;
      if (geminiKey.trim()) {
        try {
          localStorage.setItem(GEMINI_KEY_STORAGE, geminiKey.trim());
        } catch {
          // ignore
        }
        generated = await generateQuizWithGemini({
          apiKey: geminiKey,
          rawText: trimmed || `Study material from ${sourceLabel} for ${subject}`,
          subject,
          questionCount,
          difficulty,
          imageBase64: imagePayload?.base64,
          imageMimeType: imagePayload?.mime,
          sourceLabel,
        });
      } else {
        generated = generateQuizAndMindMapLocal({
          rawText: trimmed,
          subject,
          questionCount,
          difficulty,
          sourceLabel,
        });
      }

      setPack(generated);
      setAnswers({});
      setSubmittedQuiz(false);
      setLoggedToHistory(false);
      setStartedAtMs(Date.now());
      setRemainingSeconds(timerMinutes > 0 ? timerMinutes * 60 : null);
      setOutputView("quiz");
      onActivity?.(`Generated ${subject} quiz & mind map`);
      onToast(
        `Generated ${generated.questions.length} ${difficulty} questions & mind map`
      );
    } catch (err) {
      setGenError(
        err instanceof Error
          ? `${err.message}. Falling back or check your input/API key.`
          : "Could not generate quiz."
      );
    } finally {
      setGenerating(false);
    }
  };

  const scoreCount = pack
    ? pack.questions.reduce(
        (acc, q) => acc + (answers[q.id] === q.correctIndex ? 1 : 0),
        0
      )
    : 0;

  const formatClock = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  return (
    <div className="grid grid-cols-12 gap-4">
      {/* Left: Material Upload & Quiz Controls */}
      <section className="cb-pane col-span-12 flex flex-col gap-4 p-5 lg:col-span-5">
        <header className="flex items-start justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-[17px] font-semibold">
              <BrainCircuit size={19} className="text-[var(--cb-primary)]" aria-hidden="true" />
              Quiz &amp; Mind Map Generator
            </h2>
            <p className="font-cursive mt-0.5 text-[20px] leading-none text-[var(--cb-primary-ink)]">
              Turn notes, PDFs, images, or videos into practice
            </p>
          </div>
          <SubjectBadge subject={subject} size="md" />
        </header>

        {/* Subject & Source Mode */}
        <div className="grid gap-3">
          <label className="grid gap-1">
            <span className="cb-muted text-xs font-semibold">Subject</span>
            <select
              className="cb-input"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            >
              {subjects.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>

          <div>
            <span className="cb-muted mb-1.5 block text-xs font-semibold">
              Study material source
            </span>
            <Segmented<SourceMode>
              small
              label="Material source"
              value={sourceMode}
              onChange={setSourceMode}
              items={[
                { id: "notes", label: "Notes" },
                { id: "file", label: "PDF / Image / Video" },
                { id: "youtube", label: "YouTube" },
              ]}
            />
          </div>
        </div>

        {/* File Upload Box */}
        {sourceMode === "file" && (
          <div className="grid gap-2.5 rounded-2xl bg-[var(--cb-glass-2)] p-3.5 shadow-[inset_0_0_0_1px_var(--cb-line)]">
            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--cb-line-2)] p-4 text-center hover:bg-[var(--cb-well)]">
              <Upload size={20} className="text-[var(--cb-primary)]" aria-hidden="true" />
              <span className="text-[13px] font-semibold">
                Choose PDF, Image (OCR), Text, or Local Video
              </span>
              <span className="cb-faint flex flex-wrap justify-center gap-2 text-[11.5px]">
                <span className="inline-flex items-center gap-1"><FileText size={12} /> PDF / TXT / MD</span>
                <span className="inline-flex items-center gap-1"><ImageIcon size={12} /> PNG / JPG</span>
                <span className="inline-flex items-center gap-1"><Video size={12} /> MP4 / WEBM / SRT</span>
              </span>
              <input
                type="file"
                accept=".pdf,.txt,.md,.srt,.vtt,image/*,video/*"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>

            {extracting && (
              <div className="grid gap-1">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="flex items-center gap-1.5">
                    <Loader2 size={13} className="animate-spin" />
                    {extractStatus}
                  </span>
                  <span>{extractProgress}%</span>
                </div>
                <div className="cb-well h-2 overflow-hidden rounded-full">
                  <div
                    className="h-full rounded-full bg-[var(--cb-primary)] transition-all"
                    style={{ width: `${extractProgress}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* YouTube Link Box */}
        {sourceMode === "youtube" && (
          <div className="grid gap-2.5 rounded-2xl bg-[var(--cb-glass-2)] p-3.5 shadow-[inset_0_0_0_1px_var(--cb-line)]">
            <label className="grid gap-1">
              <span className="cb-muted text-xs font-semibold">YouTube video URL</span>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Link2
                    size={15}
                    className="cb-faint pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    type="url"
                    className="cb-input cb-input--search"
                    placeholder="https://www.youtube.com/watch?v=..."
                    value={ytUrl}
                    onChange={(e) => setYtUrl(e.target.value)}
                  />
                </div>
                <button
                  type="button"
                  disabled={ytLoading || !ytUrl.trim()}
                  onClick={handleLoadYouTube}
                  className="cb-btn cb-btn-ink cb-btn-sm"
                >
                  {ytLoading ? "Loading..." : "Load video"}
                </button>
              </div>
            </label>

            {ytMeta && (
              <div className="flex items-center gap-3 rounded-xl bg-[var(--cb-surface)] p-2.5 shadow-[inset_0_0_0_1px_var(--cb-line)]">
                <img
                  src={ytMeta.thumbnailUrl}
                  alt={ytMeta.title}
                  className="h-12 w-20 flex-none rounded-lg object-cover"
                />
                <div className="min-w-0">
                  <b className="block truncate text-[13px] font-semibold">{ytMeta.title}</b>
                  <small className="cb-faint block truncate text-xs">{ytMeta.author}</small>
                </div>
              </div>
            )}
          </div>
        )}

        {extractNote && (
          <p className="rounded-xl bg-[var(--cb-warn-soft)] px-3 py-2 text-[12px] font-medium text-[var(--cb-warn)]">
            {extractNote}
          </p>
        )}

        {/* Notes / Extracted Text Editor */}
        <label className="grid gap-1.5">
          <span className="flex items-center justify-between text-xs font-semibold cb-muted">
            <span>Study notes / extracted text</span>
            <span className="cb-faint font-normal">{notesText.trim().length} chars</span>
          </span>
          <textarea
            rows={5}
            className="cb-input min-h-[124px] py-2.5 leading-relaxed"
            placeholder="Paste chapter summary, definitions, formulas, or video transcript here..."
            value={notesText}
            onChange={(e) => setNotesText(e.target.value)}
          />
        </label>

        {/* Question Count, Timer & Difficulty */}
        <div className="grid gap-3 rounded-2xl bg-[var(--cb-glass-2)] p-3.5 shadow-[inset_0_0_0_1px_var(--cb-line)]">
          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs font-semibold">
              <span className="cb-muted">Number of questions</span>
              <span className="rounded-full bg-[var(--cb-primary-soft)] px-2.5 py-0.5 text-[var(--cb-primary-ink)]">
                {questionCount} questions
              </span>
            </div>
            <input
              type="range"
              min={5}
              max={30}
              step={1}
              value={questionCount}
              onChange={(e) => setQuestionCount(Number(e.target.value))}
              aria-label="Number of quiz questions"
              className="w-full accent-[var(--cb-primary)]"
            />
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {[5, 10, 15, 20, 30].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setQuestionCount(n)}
                  className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                    questionCount === n
                      ? "bg-[var(--cb-pill)] text-[var(--cb-on-pill)]"
                      : "bg-[var(--cb-well)] cb-muted"
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <span className="cb-muted mb-1 block text-xs font-semibold">
                Timer (optional)
              </span>
              <div className="flex flex-wrap gap-1.5">
                {([0, 15, 30, 60] as QuizTimerOption[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setTimerMinutes(m)}
                    className={`rounded-full px-2.5 py-1.5 text-xs font-semibold ${
                      timerMinutes === m
                        ? "bg-[var(--cb-pill)] text-[var(--cb-on-pill)]"
                        : "bg-[var(--cb-well)] cb-muted"
                    }`}
                  >
                    {m === 0 ? "No timer" : `${m}m`}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="cb-muted mb-1 block text-xs font-semibold">Difficulty</span>
              <Segmented<QuizDifficulty>
                small
                label="Difficulty"
                value={difficulty}
                onChange={setDifficulty}
                items={[
                  { id: "easy", label: "Easy" },
                  { id: "medium", label: "Medium" },
                  { id: "hard", label: "Hard" },
                ]}
              />
            </div>
          </div>
        </div>

        {/* Optional BYOK Gemini Enhancement */}
        <div className="text-xs">
          <button
            type="button"
            onClick={() => setShowByok((s) => !s)}
            className="inline-flex items-center gap-1.5 font-semibold text-[var(--cb-primary-ink)] hover:underline"
          >
            <KeyRound size={13} aria-hidden="true" />
            {showByok ? "Hide optional Gemini AI key" : "Optional: Use your own Gemini key for image/AI quizzes"}
          </button>
          {showByok && (
            <div className="mt-2 grid gap-1.5 rounded-xl bg-[var(--cb-glass-2)] p-3 shadow-[inset_0_0_0_1px_var(--cb-line)]">
              <input
                type="password"
                placeholder="Paste your Gemini API key (stored only in your browser)"
                className="cb-input h-9 text-xs"
                value={geminiKey}
                onChange={(e) => {
                  setGeminiKey(e.target.value);
                  try {
                    if (e.target.value) localStorage.setItem(GEMINI_KEY_STORAGE, e.target.value);
                    else localStorage.removeItem(GEMINI_KEY_STORAGE);
                  } catch {
                    // ignore
                  }
                }}
              />
              <span className="cb-faint text-[11px]">
                Leave blank to use Study Spirit’s built-in offline quiz &amp; mind-map engine. Never commit keys to GitHub.
              </span>
            </div>
          )}
        </div>

        {genError && (
          <p role="alert" className="rounded-xl bg-[var(--cb-down-soft)] px-3 py-2 text-xs font-semibold text-[var(--cb-down)]">
            {genError}
          </p>
        )}

        <button
          type="button"
          disabled={generating || extracting}
          onClick={handleGenerate}
          className="cb-btn cb-btn-ink w-full"
        >
          <Sparkles size={16} aria-hidden="true" />
          <span>{generating ? "Generating quiz & mind map..." : "Generate Quiz & Mind Map"}</span>
        </button>
      </section>

      {/* Right: Interactive Quiz & Mind Map Output */}
      <section className="cb-pane col-span-12 flex flex-col gap-4 p-5 lg:col-span-7">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--cb-line)] pb-3">
          <Segmented<OutputView>
            small
            tabs
            label="Output view"
            value={outputView}
            onChange={setOutputView}
            items={[
              { id: "quiz", label: pack ? `Quiz (${pack.questions.length})` : "Quiz" },
              { id: "mindmap", label: "Mind Map" },
            ]}
          />

          {pack && remainingSeconds !== null && (
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                remainingSeconds <= 60
                  ? "bg-[var(--cb-down-soft)] text-[var(--cb-down)]"
                  : "bg-[var(--cb-primary-soft)] text-[var(--cb-primary-ink)]"
              }`}
            >
              <Clock size={13} aria-hidden="true" />
              {formatClock(remainingSeconds)}
            </span>
          )}
        </header>

        {!pack ? (
          <div className="cb-well grid min-h-[360px] flex-1 place-items-center rounded-2xl p-6 text-center">
            <div className="max-w-sm space-y-2">
              <GitBranch size={28} className="mx-auto text-[var(--cb-primary)]" aria-hidden="true" />
              <h3 className="text-[16px] font-semibold">Ready to build your quiz &amp; mind map</h3>
              <p className="cb-muted text-[13px]">
                Paste notes or upload a PDF, image, or video on the left, pick 5–30 questions and difficulty, then hit Generate.
              </p>
            </div>
          </div>
        ) : outputView === "quiz" ? (
          <div className="grid gap-4">
            {submittedQuiz && (
              <motion.div
                initial={reduce ? false : { opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                className="cb-tile cb-mint flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4"
              >
                <div>
                  <b className="block text-[18px] font-bold">
                    Score: {scoreCount} / {pack.questions.length} (
                    {Math.round((scoreCount / pack.questions.length) * 100)}%)
                  </b>
                  <span className="text-xs opacity-80">
                    Source: {pack.sourceLabel} · Difficulty: {difficulty}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={loggedToHistory}
                  className="cb-btn cb-btn-ink cb-btn-sm disabled:opacity-60"
                  onClick={() => {
                    if (loggedToHistory) return;
                    const elapsedMins = Math.max(
                      5,
                      Math.round((Date.now() - startedAtMs) / 60000) || 10
                    );
                    const pct = scoreCount / pack.questions.length;
                    const conf = pct >= 0.85 ? 5 : pct >= 0.7 ? 4 : pct >= 0.5 ? 3 : pct >= 0.3 ? 2 : 1;
                    onLogQuizSession({
                      date: toLocalDateString(),
                      subject,
                      topic: `Quiz (${scoreCount}/${pack.questions.length})`,
                      minutes: elapsedMins,
                      confidence: conf,
                    });
                    setLoggedToHistory(true);
                  }}
                >
                  {loggedToHistory ? "Logged to history ✓" : "Log quiz to history"}
                </button>
              </motion.div>
            )}

            <div className="cb-scroll grid max-h-[540px] gap-3.5 overflow-y-auto pr-1">
              {pack.questions.map((q, idx) => {
                const chosen = answers[q.id];
                return (
                  <article
                    key={q.id}
                    className="grid gap-2.5 rounded-2xl bg-[var(--cb-glass-2)] p-4 shadow-[inset_0_0_0_1px_var(--cb-line)]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="rounded-full bg-[var(--cb-well)] px-2.5 py-0.5 text-[11px] font-bold">
                        Q{idx + 1} · {q.concept}
                      </span>
                      {submittedQuiz && (
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-semibold ${
                            chosen === q.correctIndex
                              ? "text-[var(--cb-up)]"
                              : "text-[var(--cb-down)]"
                          }`}
                        >
                          {chosen === q.correctIndex ? (
                            <CheckCircle2 size={14} />
                          ) : (
                            <XCircle size={14} />
                          )}
                          {chosen === q.correctIndex ? "Correct" : "Review"}
                        </span>
                      )}
                    </div>
                    <p className="text-[14px] font-semibold leading-snug">{q.prompt}</p>
                    <div className="grid gap-1.5 sm:grid-cols-2">
                      {q.options.map((opt, oi) => {
                        const isPicked = chosen === oi;
                        const isCorrect = q.correctIndex === oi;
                        let styleCls =
                          "bg-[var(--cb-surface)] shadow-[inset_0_0_0_1px_var(--cb-line-2)] hover:bg-[var(--cb-well)]";
                        if (submittedQuiz) {
                          if (isCorrect) {
                            styleCls = "bg-[var(--cb-up-soft)] text-[var(--cb-up)] shadow-[inset_0_0_0_1.5px_var(--cb-up)]";
                          } else if (isPicked && !isCorrect) {
                            styleCls = "bg-[var(--cb-down-soft)] text-[var(--cb-down)] shadow-[inset_0_0_0_1.5px_var(--cb-down)]";
                          }
                        } else if (isPicked) {
                          styleCls = "bg-[var(--cb-pill)] text-[var(--cb-on-pill)]";
                        }

                        return (
                          <button
                            key={oi}
                            type="button"
                            disabled={submittedQuiz}
                            onClick={() =>
                              setAnswers((prev) => ({ ...prev, [q.id]: oi }))
                            }
                            className={`min-h-[42px] rounded-xl px-3 py-2 text-left text-[13px] font-medium transition-colors ${styleCls}`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    {submittedQuiz && (
                      <p className="cb-muted border-t border-[var(--cb-line)] pt-2 text-[12px]">
                        <b>Explanation:</b> {q.explanation}
                      </p>
                    )}
                  </article>
                );
              })}
            </div>

            {!submittedQuiz && (
              <div className="flex items-center justify-between gap-3 border-t border-[var(--cb-line)] pt-3">
                <span className="cb-faint text-xs">
                  Answered {Object.keys(answers).length} of {pack.questions.length}
                </span>
                <button
                  type="button"
                  onClick={() => setSubmittedQuiz(true)}
                  className="cb-btn cb-btn-ink"
                >
                  Submit quiz
                </button>
              </div>
            )}
          </div>
        ) : (
          /* Interactive Visual Mind Map */
          <div className="grid gap-4">
            <div className="rounded-2xl bg-[var(--cb-ocean)] p-5 text-white">
              <div className="flex flex-col items-center text-center">
                <span className="rounded-full bg-white/15 px-3 py-0.5 text-[11px] font-semibold">
                  Central concept
                </span>
                <h3 className="mt-1.5 text-[22px] font-bold">{pack.mindMap.centralTopic}</h3>
                <p className="font-cursive text-[20px] text-[var(--cb-oc-2)]">
                  Visual concept map from {pack.sourceLabel}
                </p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {pack.mindMap.branches.map((branch, idx) => {
                const tones = ["cb-sky", "cb-mint", "cb-lemon", "cb-coral"];
                const tone = tones[idx % tones.length];
                return (
                  <motion.article
                    key={branch.id}
                    initial={reduce ? false : { opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.45, ease: EXPO, delay: idx * 0.06 }}
                    className={`cb-tile ${tone} grid content-start gap-2 rounded-2xl p-4`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="grid h-6 w-6 place-items-center rounded-full bg-black/10 text-xs font-bold">
                        {idx + 1}
                      </span>
                      <h4 className="text-[15px] font-bold">{branch.title}</h4>
                    </div>
                    <ul className="m-0 grid list-disc gap-1 pl-5 text-[12.5px] leading-snug">
                      {branch.details.map((d, di) => (
                        <li key={di}>{d}</li>
                      ))}
                    </ul>
                  </motion.article>
                );
              })}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
