const DEFAULT_BLOCKED_DOMAINS = [
  "instagram.com",
  "tiktok.com",
  "facebook.com",
  "x.com",
  "twitter.com",
  "reddit.com",
  "snapchat.com",
  "twitch.tv",
  "netflix.com"
];

function isDistractingUrl(url, blockedDomains) {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    if (host.includes("youtube.com") && parsed.pathname.toLowerCase().startsWith("/shorts")) {
      return true;
    }
    return blockedDomains.some((domain) => host === domain || host.endsWith("." + domain));
  } catch {
    return false;
  }
}

async function enforceFocusMode() {
  const data = await chrome.storage.local.get(["focusActive", "focusEndsAt", "studyUrl", "blockedDomains"]);
  if (!data.focusActive) return;

  if (data.focusEndsAt && Date.now() >= data.focusEndsAt) {
    await chrome.storage.local.set({ focusActive: false, focusEndsAt: null });
    return;
  }

  const domains = Array.isArray(data.blockedDomains) ? data.blockedDomains : DEFAULT_BLOCKED_DOMAINS;
  const tabs = await chrome.tabs.query({});

  let closedCount = 0;
  for (const tab of tabs) {
    if (tab.id && isDistractingUrl(tab.url, domains)) {
      try {
        await chrome.tabs.remove(tab.id);
        closedCount += 1;
      } catch {
        // Ignore already-closed tab
      }
    }
  }

  if (closedCount > 0 && data.studyUrl) {
    const studyTab = tabs.find((t) => t.url && t.url.startsWith(data.studyUrl));
    if (studyTab && studyTab.id) {
      chrome.tabs.update(studyTab.id, { active: true });
    }
  }
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.set({
    focusActive: false,
    focusEndsAt: null,
    blockedDomains: DEFAULT_BLOCKED_DOMAINS,
    studyUrl: ""
  });
});

chrome.tabs.onUpdated.addListener((_tabId, changeInfo) => {
  if (changeInfo.url) {
    enforceFocusMode();
  }
});

chrome.tabs.onActivated.addListener(() => {
  enforceFocusMode();
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "studySpiritFocusEnd") {
    chrome.storage.local.set({ focusActive: false, focusEndsAt: null });
  }
});
