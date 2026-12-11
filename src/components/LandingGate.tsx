import { useState, type FormEvent } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ArrowRight, ShieldCheck, Sparkles } from "lucide-react";
import { StudySpiritLogo } from "@/components/ui/SubjectLogos";
import { EXPO } from "@/components/ui/corbel-primitives";
import { validateStudentName } from "@/lib/study-logic";

export function LandingGate({
  onEnter,
  onSkipGuest,
}: {
  onEnter: (profile: { firstName: string; lastName: string; fullName: string }) => void;
  onSkipGuest: () => void;
}) {
  const reduce = useReducedMotion();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [errors, setErrors] = useState<{ firstName?: string; lastName?: string }>({});

  const checkLive = (f: string, l: string) => {
    const res = validateStudentName(f, l);
    setErrors(res.errors);
    return res;
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    const res = checkLive(firstName, lastName);
    if (!res.ok || !res.first || !res.last || !res.fullName) return;
    onEnter({
      firstName: res.first,
      lastName: res.last,
      fullName: res.fullName,
    });
  };

  return (
    <div className="relative flex min-h-screen w-full items-center justify-center p-4 sm:p-6">
      <motion.div
        initial={reduce ? false : { opacity: 0, y: 20, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.65, ease: EXPO }}
        className="cb-pane w-full max-w-[540px] p-6 sm:p-8"
      >
        <div className="flex items-center gap-3">
          <StudySpiritLogo size={46} />
          <div>
            <span className="block text-[22px] font-bold tracking-[-0.025em]">
              Study Spirit
            </span>
            <span className="font-cursive block text-[22px] leading-none text-[var(--cb-primary-ink)]">
              Turn daily focus into steady progress
            </span>
          </div>
        </div>

        <h1 className="mt-6 text-[28px] font-semibold leading-[1.12] tracking-[-0.03em] sm:text-[34px]">
          Welcome to your personal study ledger
        </h1>
        <p className="cb-muted mt-2 text-[14.5px] leading-relaxed">
          Log study sessions, track weekly hour targets, spot low-confidence subjects, and generate quizzes &amp; mind maps from your notes—stored locally in your browser with no sign-up.
        </p>

        <form onSubmit={handleSubmit} noValidate className="mt-6 grid gap-4">
          <div className="grid gap-3.5 sm:grid-cols-2">
            <label className="grid gap-1.5">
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
                  if (submitted) checkLive(v, lastName);
                }}
              />
              <span className="min-h-[18px] text-[12px] font-semibold text-[var(--cb-down)]">
                {errors.firstName ?? ""}
              </span>
            </label>

            <label className="grid gap-1.5">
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
                  if (submitted) checkLive(firstName, v);
                }}
              />
              <span className="min-h-[18px] text-[12px] font-semibold text-[var(--cb-down)]">
                {errors.lastName ?? ""}
              </span>
            </label>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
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

        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[var(--cb-line)] pt-4 text-[12px] cb-faint">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck size={14} aria-hidden="true" />
            Starts clean at 0 hours (no fake data)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Sparkles size={14} aria-hidden="true" />
            Saved privately on this device
          </span>
        </div>
      </motion.div>
    </div>
  );
}
