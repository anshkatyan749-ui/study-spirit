# Study Spirit — Smart Study Planner (IAIB 2026)

- **Live App (Public, No Login):** https://studyspirit-planner.vercel.app
- **Public GitHub Repository:** https://github.com/anshkatyan749-ui/study-spirit

**Study Spirit** is a browser-based personal study tracker, quiz & mind-map generator, and focus workspace built for **IAIB 2026 (Problem Statement: StudySprint — Smart Study Planner)**.

Opening the link presents a visual landing page introducing the workflow; clicking **Get Started** guides students through personalization (First Name, Last Name, Class/Exam, Weakest Subjects, and Notification/Cookie permissions) or **Explore Demo Dashboard** for immediate access. All logs and preferences persist directly in the browser (`localStorage` + consent cookies) with zero login, sign-up, or backend server required, and only fictional/sample data is included.

---

## Core Mandatory Features (F1 – F6)

- **F1 — Add an entry with strict validation:** Log Date, Subject, optional Topic, positive Minutes (`1–1440`), and Confidence (`1–5`). Rejects blank fields, negative/zero minutes, invalid calendar dates (e.g., `2026-02-30`), and future study dates.
- **F2 — Saved history (newest first):** Persisted automatically in browser `localStorage`, surviving page refreshes and browser restarts with no sign-up required.
- **F3 — Edit & Delete with instant recalculation:** Slide-over editor sheet with full validation plus delete with 6-second Undo toast; weekly totals, charts, progress gauge, and alerts update immediately.
- **F4 — Search & Filter:** Filter history by Subject category, Date range (`From`/`To`, `Last 7 days`, `All time`), and live keyword search across subjects and topics.
- **F5 — Weekly Goal & Interactive Dashboard:** Editable weekly study-hours target (`h/week`), animated progress gauge & bar, Last-7-Days hours KPI (`today` + 6 prior days), weakest subject detector (lowest average confidence), and interactive travelling-lens bar chart + subject share donut chart.
- **F6 — Smart Date & Goal Alerts:** Real-time alerts including `"You haven’t studied Science for 3 days. Time to revise it!"` (updates/clears immediately when a recent Science session is logged) and `"You’re X hours short of this week’s target."`.

---

## Bonus & Enhanced Capabilities

- **Animated Crowd Landing Page & Guided Onboarding:** Full hero featuring animated Open Peeps crowd workflows (`ColdEmailCrowdHero`), 3-step onboarding (validating names/classes/exams against unusual inputs), top-left profile badge, and instant guest demo option.
- **Colourless → Live Flame Streak Counter (`StreakFlame`):** Starts with a crisp colourless outline flame at `0 Days` and ignites into an animated multi-layered amber/crimson flame when study activity is logged or a sprint/quiz starts.
- **Quiz & Mind Map Studio:** Upload PDFs (`pdfjs-dist`), Images with in-browser OCR (`tesseract.js`), local video files, `.txt`/`.srt`/`.vtt` notes, or YouTube URLs (metadata via `noembed.com`), choose **5–30 questions**, **Easy / Medium / Hard**, and optional **15 / 30 / 60 min** quiz timers. Generates both an interactive MCQ quiz (with score-to-confidence logging) and an interactive visual **Mind Map**. Supports optional browser-only BYOK Gemini API key in `localStorage`.
- **Full Focus Lockdown & Exam Countdown:** Custom sprint timers (`15 / 25 / 30 / 60 min` + stopwatch) with permission-based **Fullscreen**, **Screen Wake Lock**, and tab-switch distraction detection. Includes an open-source **`chrome-extension/` (Manifest V3)** companion extension for desktop Chrome/Edge to automatically close distracting social media tabs (`instagram.com`, `tiktok.com`, `x.com`, `reddit.com`, `facebook.com`, `youtube.com/shorts`) during active study sprints.
- **Cookies & Device Notifications:** Cookie consent banner + browser `Notification` API reminders for study check-ins and streak protection.

---

## Tools, Libraries & AI Builders Used (IAIB 2026 Disclosure)

- **Framework & Language:** React 19, TypeScript 7, Vite 8
- **Styling, Icons & Motion:** Tailwind CSS v4 (`@tailwindcss/vite`), `motion` (`motion/react` & `motion`), `lucide-react`
- **Typography & Open Assets:** Google Fonts (`Urbanist`, `Caveat`, `JetBrains Mono`, `Source Serif 4`), Open Peeps CC0 vector crowd illustrations, custom open-book `favicon.svg`
- **In-Browser Parsing & Media Metadata:** `pdfjs-dist` (PDF text extraction), `tesseract.js` (client-side image OCR), YouTube `noembed.com` oEmbed metadata, optional client-side Gemini API (BYOK in `localStorage`)
- **Browser Extension & Hosting:** Chrome Extension Manifest V3 (`chrome-extension/`), Vercel (static production hosting)
- **AI Coding Assistant & Skills:** Google Antigravity (UI design engineering, interactive animations, validation logic, unit testing, and verification)

---

## Run Locally

```bash
npm install
npm test
npm run build
npm run dev
```

### Load Companion Chrome Focus Extension (Optional Desktop Tab Blocker)

1. Open `chrome://extensions` in Google Chrome or Microsoft Edge.
2. Enable **Developer mode**.
3. Click **Load unpacked** and select the [`chrome-extension/`](./chrome-extension) folder in this repository.
