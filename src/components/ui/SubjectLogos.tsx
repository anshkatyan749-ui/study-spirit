import {
  Atom,
  BookText,
  Calculator,
  Code2,
  FlaskConical,
  Globe2,
  Landmark,
  Layers,
  type LucideIcon,
} from "lucide-react";

export function StudySpiritLogo({ size = 40 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 44 44"
      fill="none"
      aria-hidden="true"
      className="flex-none"
    >
      <rect width="44" height="44" rx="13" fill="var(--cb-pill)" />
      {/* Open notebook pages */}
      <path
        d="M11 14.5C11 13.4 11.9 12.5 13 12.5H19.5C20.9 12.5 22 13.6 22 15V31.5C22 30.4 20.9 29.5 19.5 29.5H13C11.9 29.5 11 28.6 11 27.5V14.5Z"
        fill="var(--cb-sky)"
      />
      <path
        d="M33 14.5C33 13.4 32.1 12.5 31 12.5H24.5C23.1 12.5 22 13.6 22 15V31.5C22 30.4 23.1 29.5 24.5 29.5H31C32.1 29.5 33 28.6 33 27.5V14.5Z"
        fill="var(--cb-mint)"
      />
      {/* Rising flame spark above book spine */}
      <path
        d="M22 6.5C22 6.5 25.5 9.6 25.5 12.5C25.5 14.4 23.9 16 22 16C20.1 16 18.5 14.4 18.5 12.5C18.5 9.6 22 6.5 22 6.5Z"
        fill="var(--cb-coral)"
      />
      <path d="M14.5 18H19M14.5 22H19M25 18H29.5M25 22H29.5" stroke="#14202a" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

const SUBJECT_STYLES: Record<
  string,
  { icon: LucideIcon; bg: string; fg: string }
> = {
  maths: { icon: Calculator, bg: "#d6e8f5", fg: "#1d5578" },
  mathematics: { icon: Calculator, bg: "#d6e8f5", fg: "#1d5578" },
  science: { icon: FlaskConical, bg: "#f8e1da", fg: "#9a341d" },
  physics: { icon: Atom, bg: "#f8e1da", fg: "#9a341d" },
  chemistry: { icon: FlaskConical, bg: "#f5ead2", fg: "#85580a" },
  english: { icon: BookText, bg: "#d5eee4", fg: "#1b5e4a" },
  history: { icon: Landmark, bg: "#f5ead2", fg: "#85580a" },
  geography: { icon: Globe2, bg: "#d3ecee", fg: "#1b6e78" },
  "computer science": { icon: Code2, bg: "#e4e4f7", fg: "#3730a3" },
};

export function SubjectBadge({
  subject,
  size = "sm",
}: {
  subject: string;
  size?: "sm" | "md";
}) {
  const key = subject.trim().toLowerCase();
  const cfg = SUBJECT_STYLES[key] ?? {
    icon: Layers,
    bg: "var(--cb-primary-soft)",
    fg: "var(--cb-primary-ink)",
  };
  const Icon = cfg.icon;
  const dim = size === "md" ? "h-8 w-8 rounded-xl" : "h-6 w-6 rounded-lg";
  const iconSize = size === "md" ? 16 : 13;

  return (
    <span
      className={`inline-grid flex-none place-items-center ${dim}`}
      style={{ backgroundColor: cfg.bg, color: cfg.fg }}
      aria-hidden="true"
    >
      <Icon size={iconSize} strokeWidth={2} />
    </span>
  );
}
