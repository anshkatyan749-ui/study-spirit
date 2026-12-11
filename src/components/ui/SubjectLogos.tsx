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
