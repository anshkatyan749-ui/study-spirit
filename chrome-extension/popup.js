const toggleBtn = document.getElementById("toggleBtn");
const durationEl = document.getElementById("duration");
const studyUrlEl = document.getElementById("studyUrl");
const statusText = document.getElementById("statusText");

async function refresh() {
  const data = await chrome.storage.local.get(["focusActive", "focusEndsAt", "studyUrl"]);
  if (data.studyUrl) {
    studyUrlEl.value = data.studyUrl;
  }
  if (data.focusActive && data.focusEndsAt && Date.now() < data.focusEndsAt) {
    const minsLeft = Math.max(1, Math.ceil((data.focusEndsAt - Date.now()) / 60000));
    statusText.textContent = `Status: Active (~${minsLeft} min remaining)`;
    toggleBtn.textContent = "Disable Focus Lock";
    toggleBtn.className = "stop";
  } else {
    statusText.textContent = "Status: Inactive";
    toggleBtn.textContent = "Activate Focus Lock";
    toggleBtn.className = "";
  }
}

toggleBtn.addEventListener("click", async () => {
  const data = await chrome.storage.local.get(["focusActive"]);
  if (data.focusActive) {
    await chrome.storage.local.set({ focusActive: false, focusEndsAt: null });
    chrome.alarms.clear("studySpiritFocusEnd");
  } else {
    const mins = Number(durationEl.value) || 25;
    const endsAt = Date.now() + mins * 60 * 1000;
    await chrome.storage.local.set({
      focusActive: true,
      focusEndsAt: endsAt,
      studyUrl: studyUrlEl.value.trim()
    });
    chrome.alarms.create("studySpiritFocusEnd", { delayInMinutes: mins });

    // Close already-open distracting tabs immediately
    const tabs = await chrome.tabs.query({});
    const defaults = [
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
    for (const tab of tabs) {
      if (!tab.id || !tab.url) continue;
      try {
        const u = new URL(tab.url);
        const h = u.hostname.toLowerCase();
        const isShorts = h.includes("youtube.com") && u.pathname.toLowerCase().startsWith("/shorts");
        if (isShorts || defaults.some((d) => h === d || h.endsWith("." + d))) {
          await chrome.tabs.remove(tab.id);
        }
      } catch {
        // Ignore malformed URLs
      }
    }
  }
  refresh();
});

refresh();
