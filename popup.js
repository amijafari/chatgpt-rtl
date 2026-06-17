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
