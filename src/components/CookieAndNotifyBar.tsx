import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Bell, BellRing, Cookie, ShieldCheck } from "lucide-react";
import { getCookie, setCookie } from "@/lib/study-logic";

const CONSENT_COOKIE = "studyspirit_cookie_consent";

export function CookieConsentBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const existing = getCookie(CONSENT_COOKIE);
    if (!existing) {
      setVisible(true);
    }
  }, []);

  const accept = (mode: "all" | "essential") => {
    setCookie(CONSENT_COOKIE, mode, 180);
    setVisible(false);
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.aside
          role="dialog"
          aria-label="Cookie and storage preferences"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 16 }}
          className="cb-float fixed bottom-[78px] left-4 right-4 z-[85] mx-auto flex max-w-[680px] flex-wrap items-center justify-between gap-3 rounded-2xl p-4 lg:bottom-5"
        >
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <span className="grid h-9 w-9 flex-none place-items-center rounded-full bg-[var(--cb-primary-soft)] text-[var(--cb-primary-ink)]">
              <Cookie size={18} aria-hidden="true" />
            </span>
            <div className="min-w-0 text-[12.5px]">
              <b className="block text-[13.5px] font-semibold">Cookies &amp; device reminders</b>
              <p className="cb-muted">
                Study Spirit uses essential browser cookies and local storage to save your study history, streak, and reminder preferences on this device.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => accept("essential")}
              className="cb-btn cb-btn-ghost cb-btn-sm"
            >
              Essential only
            </button>
            <button
              type="button"
              onClick={() => accept("all")}
              className="cb-btn cb-btn-ink cb-btn-sm"
            >
              Accept cookies
            </button>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

export function DeviceNotificationSettings({
  streakDays,
  studiedToday,
  onToast,
}: {
  streakDays: number;
  studiedToday: boolean;
  onToast: (msg: string) => void;
}) {
  const supported = typeof window !== "undefined" && "Notification" in window;
  const [permission, setPermission] = useState<NotificationPermission>(
    supported ? Notification.permission : "denied"
  );
  const [remindersEnabled, setRemindersEnabled] = useState<boolean>(() => {
    return getCookie("studyspirit_reminders") !== "off";
  });

  // Periodic streak-at-risk reminder while page is open
  useEffect(() => {
    if (!supported || permission !== "granted" || !remindersEnabled) return;
    const id = window.setInterval(() => {
      if (!studiedToday && streakDays > 0) {
        new Notification("Keep your Study Spirit streak alive!", {
          body: `You have a ${streakDays}-day streak. Log a quick session today so you don't lose it.`,
        });
      }
    }, 30 * 60 * 1000);
    return () => window.clearInterval(id);
  }, [supported, permission, remindersEnabled, studiedToday, streakDays]);

  const requestPermission = async () => {
    if (!supported) {
      onToast("Browser notifications are not supported here.");
      return;
    }
    const res = await Notification.requestPermission();
    setPermission(res);
    setCookie("studyspirit_reminders", res === "granted" ? "on" : "off", 180);
    setRemindersEnabled(res === "granted");
    if (res === "granted") {
      new Notification("Study Spirit Notifications Enabled", {
        body:
          !studiedToday && streakDays > 0
            ? `Reminder: Log a session today to protect your ${streakDays}-day streak.`
            : "Time to study! We'll remind you about streaks and focus timers.",
      });
      onToast("Device notifications enabled");
    } else {
      onToast("Notification permission was not granted");
    }
  };

  const sendTestAlert = () => {
    if (!supported || permission !== "granted") return;
    new Notification("Study Spirit Reminder", {
      body:
        !studiedToday && streakDays > 0
          ? `You are about to lose your ${streakDays}-day streak! Study for 15 minutes today.`
          : "Time to study! Check your weakest subject and log a session.",
    });
    onToast("Test notification sent to your device");
  };

  return (
    <section className="cb-pane grid gap-4 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-[17px] font-semibold">
            <BellRing size={18} className="text-[var(--cb-primary)]" aria-hidden="true" />
            Device Notifications &amp; Cookies
          </h2>
          <p className="cb-faint text-[13px]">
            Get browser alerts when it is time to study or when your streak is at risk while Study Spirit is open.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--cb-well)] px-3 py-1 text-xs font-semibold">
          <ShieldCheck size={14} aria-hidden="true" />
          Status: {supported ? permission : "unsupported"}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 border-t border-[var(--cb-line)] pt-4">
        <button
          type="button"
          onClick={() => void requestPermission()}
          className="cb-btn cb-btn-ink cb-btn-sm"
        >
          <Bell size={14} aria-hidden="true" />
          {permission === "granted" ? "Refresh notification permission" : "Allow device notifications"}
        </button>

        {permission === "granted" && (
          <button
            type="button"
            onClick={sendTestAlert}
            className="cb-btn cb-btn-sm"
          >
            Send test reminder
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            setCookie(CONSENT_COOKIE, "all", 180);
            onToast("Cookie preference saved");
          }}
          className="cb-btn cb-btn-ghost cb-btn-sm"
        >
          Save cookie consent
        </button>
      </div>
    </section>
  );
}
