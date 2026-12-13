// Popup: read/write the extension settings.

const autoRtl = document.getElementById("autoRtl");
const vazirFont = document.getElementById("vazirFont");

chrome.storage.sync.get({ autoRtl: false, vazirFont: false }, (cfg) => {
  autoRtl.checked = !!cfg.autoRtl;
  vazirFont.checked = !!cfg.vazirFont;
});

autoRtl.addEventListener("change", () => {
  chrome.storage.sync.set({ autoRtl: autoRtl.checked });
});

vazirFont.addEventListener("change", () => {
  chrome.storage.sync.set({ vazirFont: vazirFont.checked });
});

// Health check: ask the content script (only present on supported sites)
// whether the reply selector still finds anything. No answer = say nothing.
chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
  if (!tab) return;
  chrome.tabs.sendMessage(tab.id, { type: "rtl-health" }, (res) => {
    if (chrome.runtime.lastError || !res) return;
    if (res.hasText && res.replies === 0) {
      document.getElementById("layoutNotice").hidden = false;
    }
  });
});
