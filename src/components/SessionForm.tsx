import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { motion } from "motion/react";
import { AlertCircle, Check } from "lucide-react";
import {
  DEFAULT_SUBJECTS,
  toLocalDateString,
  validateEntry,
  type EntryErrors,
  type StudySession,
} from "@/lib/study-logic";

const CONFIDENCE_LABELS: Record<number, string> = {
  1: "Needs review",
  2: "Shaky",
  3: "Fair",
  4: "Good",
  5: "Solid",
};

export interface SessionFormValues {
  date: string;
  subject: string;
  topic: string;
  minutes: string;
  confidence: number | null;
}

export function SessionForm({
  knownSubjects,
  initialValues,
  existingSession,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  knownSubjects: string[];
  initialValues?: Partial<SessionFormValues>;
  existingSession?: StudySession | null;
  submitLabel: string;
  onSubmit: (session: StudySession) => void;
  onCancel?: () => void;
}) {
  const uid = useId();
  const datalistId = `${uid}-subjects`;
  const summaryRef = useRef<HTMLDivElement>(null);

  const [date, setDate] = useState(
    existingSession?.date ?? initialValues?.date ?? toLocalDateString()
  );
  const [subject, setSubject] = useState(
    existingSession?.subject ?? initialValues?.subject ?? ""
  );
  const [topic, setTopic] = useState(
    existingSession?.topic ?? initialValues?.topic ?? ""
  );
  const [minutes, setMinutes] = useState(
    existingSession
      ? String(existingSession.minutes)
      : initialValues?.minutes ?? ""
  );
  const [confidence, setConfidence] = useState<number | null>(
    existingSession?.confidence ?? initialValues?.confidence ?? null
  );
  const [submitted, setSubmitted] = useState(false);
  const [errors, setErrors] = useState<EntryErrors>({});

  useEffect(() => {
    if (existingSession) {
      setDate(existingSession.date);
      setSubject(existingSession.subject);
      setTopic(existingSession.topic);
      setMinutes(String(existingSession.minutes));
      setConfidence(existingSession.confidence);
      setSubmitted(false);
      setErrors({});
    } else if (initialValues) {
      if (initialValues.date !== undefined) setDate(initialValues.date);
      if (initialValues.subject !== undefined) setSubject(initialValues.subject);
      if (initialValues.topic !== undefined) setTopic(initialValues.topic);
      if (initialValues.minutes !== undefined) setMinutes(initialValues.minutes);
      if (initialValues.confidence !== undefined) setConfidence(initialValues.confidence);
    }
  }, [existingSession, initialValues]);

  const runValidation = (
    next: Partial<{
      date: string;
      subject: string;
      topic: string;
      minutes: string;
      confidence: number | null;
    }> = {}
  ) => {
    const check = validateEntry(
      {
        id: existingSession?.id,
        createdAt: existingSession?.createdAt,
        date: next.date ?? date,
        subject: next.subject ?? subject,
        topic: next.topic ?? topic,
        minutes: next.minutes ?? minutes,
        confidence: next.confidence !== undefined ? (next.confidence ?? "") : (confidence ?? ""),
      },
      toLocalDateString()
    );
    setErrors(check.errors);
    return check;
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    const check = runValidation();
    if (!check.ok || !check.value) {
      window.setTimeout(() => summaryRef.current?.focus(), 20);
      return;
    }
    onSubmit(check.value);
    if (!existingSession) {
      setDate(toLocalDateString());
      setSubject("");
      setTopic("");
      setMinutes("");
      setConfidence(null);
      setSubmitted(false);
      setErrors({});
    }
  };

  const errorEntries = Object.entries(errors).filter(([, msg]) => Boolean(msg));
  const chips = knownSubjects.length > 0 ? knownSubjects : [...DEFAULT_SUBJECTS];

  return (
    <form onSubmit={handleSubmit} noValidate className="grid gap-4">
      {errorEntries.length > 0 && (
        <div
          ref={summaryRef}
          role="alert"
          tabIndex={-1}
          className="rounded-2xl border border-[var(--cb-down)] bg-[var(--cb-down-soft)] p-3.5 text-[13px]"
        >
          <p className="flex items-center gap-1.5 font-semibold text-[var(--cb-down)]">
            <AlertCircle size={15} aria-hidden="true" />
            Please fix {errorEntries.length}{" "}
            {errorEntries.length === 1 ? "field" : "fields"} before saving:
          </p>
          <ul className="mt-1.5 list-disc space-y-0.5 pl-5">
            {errorEntries.map(([field, msg]) => (
              <li key={field}>{msg}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid gap-3.5 sm:grid-cols-2">
        <label className="grid gap-1.5">
          <span className="cb-muted text-[12.5px] font-semibold">
            Date <span aria-hidden="true">*</span>
          </span>
          <input
            type="date"
            className="cb-input"
            value={date}
            required
            aria-required="true"
            aria-invalid={Boolean(errors.date)}
            aria-describedby={`${uid}-date-err`}
            onChange={(e) => {
              const v = e.target.value;
              setDate(v);
              if (submitted) runValidation({ date: v });
            }}
          />
          <span
            id={`${uid}-date-err`}
            className="min-h-[18px] text-[12px] font-semibold text-[var(--cb-down)]"
          >
            {errors.date ?? ""}
          </span>
        </label>

        <label className="grid gap-1.5">
          <span className="cb-muted text-[12.5px] font-semibold">
            Minutes studied <span aria-hidden="true">*</span>
          </span>
          <input
            type="number"
            min={1}
            max={1440}
            step={1}
            inputMode="numeric"
            placeholder="45"
            className="cb-input"
            value={minutes}
            required
            aria-required="true"
            aria-invalid={Boolean(errors.minutes)}
            aria-describedby={`${uid}-min-err`}
            onChange={(e) => {
              const v = e.target.value;
              setMinutes(v);
              if (submitted) runValidation({ minutes: v });
            }}
          />
          <span
            id={`${uid}-min-err`}
            className="min-h-[18px] text-[12px] font-semibold text-[var(--cb-down)]"
          >
            {errors.minutes ?? ""}
          </span>
        </label>
      </div>

      <div className="grid gap-1.5">
        <label htmlFor={`${uid}-subj`} className="cb-muted text-[12.5px] font-semibold">
          Subject <span aria-hidden="true">*</span>
        </label>
        <input
          id={`${uid}-subj`}
          type="text"
          list={datalistId}
          placeholder="Maths"
          autoComplete="off"
          className="cb-input"
          value={subject}
          required
          aria-required="true"
          aria-invalid={Boolean(errors.subject)}
          aria-describedby={`${uid}-subj-err`}
          onChange={(e) => {
            const v = e.target.value;
            setSubject(v);
            if (submitted) runValidation({ subject: v });
          }}
        />
        <datalist id={datalistId}>
          {chips.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>

        <div className="mt-1 flex flex-wrap gap-1.5" role="group" aria-label="Quick select subject">
          {chips.map((s) => {
            const active = subject.trim().toLowerCase() === s.toLowerCase();
            return (
              <motion.button
                key={s}
                type="button"
                whileTap={{ scale: 0.95 }}
                aria-pressed={active}
                onClick={() => {
                  setSubject(s);
                  if (submitted) runValidation({ subject: s });
                }}
                className={`min-h-[36px] rounded-full px-3 text-[12.5px] font-semibold transition-colors ${
                  active
                    ? "bg-[var(--cb-pill)] text-[var(--cb-on-pill)]"
                    : "bg-[var(--cb-glass-2)] cb-muted shadow-[inset_0_0_0_1px_var(--cb-line-2)] hover:text-[var(--cb-text)]"
                }`}
              >
                {s}
              </motion.button>
            );
          })}
        </div>
        <span
          id={`${uid}-subj-err`}
          className="min-h-[18px] text-[12px] font-semibold text-[var(--cb-down)]"
        >
          {errors.subject ?? ""}
        </span>
      </div>

      <label className="grid gap-1.5">
        <span className="cb-muted text-[12.5px] font-semibold">
          Topic <span className="cb-faint font-normal">(optional)</span>
        </span>
        <input
          type="text"
          placeholder="Algebra"
          className="cb-input"
          value={topic}
          aria-invalid={Boolean(errors.topic)}
          onChange={(e) => {
            const v = e.target.value;
            setTopic(v);
            if (submitted) runValidation({ topic: v });
          }}
        />
      </label>

      <fieldset className="m-0 border-0 p-0" aria-describedby={`${uid}-conf-err`}>
        <legend className="cb-muted mb-1.5 text-[12.5px] font-semibold">
          Confidence rating (1 to 5) <span aria-hidden="true">*</span>
        </legend>
        <div
          className="grid grid-cols-5 gap-1.5"
          role="radiogroup"
          aria-invalid={Boolean(errors.confidence)}
        >
          {[1, 2, 3, 4, 5].map((level) => {
            const selected = confidence === level;
            return (
              <motion.button
                key={level}
                type="button"
                role="radio"
                aria-checked={selected}
                aria-label={`${level}: ${CONFIDENCE_LABELS[level]}`}
                whileTap={{ scale: 0.94 }}
                onClick={() => {
                  setConfidence(level);
                  if (submitted) runValidation({ confidence: level });
                }}
                className={`flex min-h-[44px] flex-col items-center justify-center rounded-2xl text-[13.5px] font-semibold transition-all ${
                  selected
                    ? "bg-[var(--cb-pill)] text-[var(--cb-on-pill)] shadow-sm"
                    : "bg-[var(--cb-glass-2)] shadow-[inset_0_0_0_1px_var(--cb-line-2)] hover:bg-[var(--cb-glass-3)]"
                }`}
              >
                <span>{level}</span>
              </motion.button>
            );
          })}
        </div>
        <p className="cb-faint mt-1 text-[11.5px]">
          {confidence
            ? `Selected: ${confidence} / 5 (${CONFIDENCE_LABELS[confidence]})`
            : "1 = Needs review, 5 = Solid understanding"}
        </p>
        <span
          id={`${uid}-conf-err`}
          className="block min-h-[18px] text-[12px] font-semibold text-[var(--cb-down)]"
        >
          {errors.confidence ?? ""}
        </span>
      </fieldset>

      <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
        {onCancel && (
          <button type="button" className="cb-btn cb-btn-ghost" onClick={onCancel}>
            Cancel
          </button>
        )}
        <button type="submit" className="cb-btn cb-btn-ink w-full sm:w-auto">
          <Check size={16} aria-hidden="true" />
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
