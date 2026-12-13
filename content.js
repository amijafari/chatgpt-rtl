// AI Chat RTL Toggle  (ChatGPT + Claude)
// Adds a button to each assistant response to flip its text direction RTL <-> LTR,
// plus an optional "Auto RTL" mode that flips Persian/Arabic-dominant text
// blocks (p, li, …) anywhere on the page, independent of the reply selector.

(function () {
  "use strict";

  const BTN_CLASS = "rtl-toggle-btn";
  const STATE_ATTR = "data-rtl-toggle"; // "rtl" | "ltr" set on the message container (manual)
  const AUTO_ATTR = "data-rtl-auto"; // on a block whose dir we set; value = its original dir
  // Text blocks the per-block pass (Auto RTL / Vazirmatn) works on.
  // div[dir="auto"]: ChatGPT's reply containers. Once their Persian blocks carry
  // dir="rtl", dir=auto resolves from the leftover Latin text and flips the whole
  // container (cards, tables, mixed headings) to LTR — so decide them from their
  // whole text too. data-rtl-auto="auto" finds them again to restore dir="auto".
  const BLOCK_SEL =
    'p, li, ul, ol, h1, h2, h3, h4, h5, h6, blockquote, td, th, div[dir="auto"], div[data-rtl-auto="auto"]';
  // Never touch blocks in code or in the page's input/composer.
  const SKIP_SEL =
    'pre, code, textarea, form, [contenteditable]:not([contenteditable="false"])';

  let autoEnabled = false;
  let vazirEnabled = false;
  let fontLinkAdded = false;

  const VAZIR_CLASS = "rtl-vazir-font";
  const FONT_HREF =
    "https://fonts.googleapis.com/css2?family=Vazirmatn:wght@100..900&display=swap";

  // Strong RTL characters (Arabic + Persian live in the same blocks).
  const RTL_RE = /[֐-׿؀-ۿ܀-ݏݐ-ݿࢠ-ࣿיִ-﷿ﹰ-﻿]/g;
  // Latin letters used as the LTR signal.
  const LTR_RE = /[A-Za-z]/g;

  // Per-site config: how to find assistant messages and the element that holds
  // the rendered response text. `selectors` are candidates, stable ones first;
  // the first one that matches anything on the page is used (never combined,
  // so a reply can't match twice through nested elements).
  const SITES = [
    {
      // ChatGPT
      match: () =>
        /(^|\.)chatgpt\.com$|(^|\.)chat\.openai\.com$/.test(location.hostname),
      selectors: [
        "[data-chatgpt-assistant-response]",
        '[data-message-author-role="assistant"]', // older builds
      ],
      content: (el) =>
        el.querySelector('[data-markdown-text-style="assistant-message"]') || el,
    },
    {
      // claude.ai
      match: () => /(^|\.)claude\.ai$/.test(location.hostname),
      selectors: ['[data-testid="assistant-message"]', ".font-claude-response"],
      content: (el) => el,
    },
  ];

  const SITE = SITES.find((s) => s.match()) || SITES[0];
  let MSG_SEL = null; // resolved from SITE.selectors; null while nothing matches

  function resolveSelector() {
    if (!MSG_SEL) MSG_SEL = SITE.selectors.find((s) => document.querySelector(s)) || null;
    return MSG_SEL;
  }

  // Find the element that actually holds the rendered response text.
  function getContentEl(messageEl) {
    return SITE.content(messageEl);
  }

  // The prose of a message, excluding code blocks — code is LTR by nature and
  // shouldn't drag the overall direction decision toward LTR.
  // Use textContent, not innerText: it's layout-independent and available as
  // soon as the node exists, so detection is deterministic regardless of when
  // (or whether) the element is rendered.
  function proseText(content) {
    const clone = content.cloneNode(true);
    // Drop code blocks (LTR by nature) and our own toggle button — on some
    // sites the button lives inside the content element and its Latin label
    // would otherwise skew detection.
    clone
      .querySelectorAll(
        'pre, code, .sr-only, [data-testid="message-actions"], button, .' + BTN_CLASS
      )
      .forEach((el) => el.remove());
    return clone.textContent || "";
  }

  // Decide a direction from text, or null when there's no strong signal.
  function detectDirection(text) {
    const rtl = (text.match(RTL_RE) || []).length;
    if (rtl === 0) return null; // nothing Persian/Arabic — leave native dir=auto
    const ltr = (text.match(LTR_RE) || []).length;
    return rtl >= ltr ? "rtl" : "ltr";
  }

  function updateButtonLabel(messageEl, dir) {
    const btn = messageEl.querySelector("." + BTN_CLASS);
    if (!btn) return;
    btn.textContent = dir === "rtl" ? "RTL → LTR" : "LTR → RTL";
    btn.title =
      "Current direction: " +
      dir.toUpperCase() +
      ". Click to switch to " +
      (dir === "rtl" ? "LTR" : "RTL") +
      ".";
  }

  // Code/pre blocks are almost always LTR even inside an RTL message, and the
  // manual direction would otherwise flip them. Pin each block to the
  // direction of its own content (defaulting to LTR when there's no RTL text).
  function fixCodeBlocks(content) {
    content.querySelectorAll("pre").forEach((pre) => {
      const dir = detectDirection(pre.textContent || "") || "ltr";
      pre.setAttribute("dir", dir);
      pre.style.textAlign = dir === "rtl" ? "right" : "left";
    });
  }

  // Manual direction. content.css forces it (with !important) on every
  // descendant except code and the toolbar, so it beats the sites' per-block
  // dir attributes and our per-block auto dir.
  function applyDirection(messageEl, dir) {
    fixCodeBlocks(getContentEl(messageEl));
    messageEl.setAttribute(STATE_ATTR, dir);
    updateButtonLabel(messageEl, dir);
  }

  // Effective direction: the first real text block decides (the sites set dir
  // per block, so the container's own direction says nothing).
  function currentDirection(messageEl) {
    const stored = messageEl.getAttribute(STATE_ATTR);
    if (stored) return stored;
    const content = getContentEl(messageEl);
    const block =
      [...content.querySelectorAll("p, li, h1, h2, h3, h4, h5, h6, blockquote")].find(
        (b) => !b.closest(".sr-only")
      ) || content;
    return window.getComputedStyle(block).direction === "rtl" ? "rtl" : "ltr";
  }

  // Load Vazirmatn from Google Fonts once, on first use.
  function ensureFontLink() {
    if (fontLinkAdded) return;
    fontLinkAdded = true;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = FONT_HREF;
    link.setAttribute("data-rtl-vazir", "1");
    (document.head || document.documentElement).appendChild(link);
  }

  // Apply (or remove) the Vazirmatn font on a message based on its effective
  // direction: any message shown RTL (auto-detected Persian, manually flipped,
  // or native dir="auto") gets the font; LTR messages keep the default font.
  function applyFont(messageEl) {
    const content = getContentEl(messageEl);
    const rtl = currentDirection(messageEl) === "rtl";
    if (vazirEnabled && rtl) {
      ensureFontLink();
      content.classList.add(VAZIR_CLASS);
    } else {
      content.classList.remove(VAZIR_CLASS);
    }
  }

  // Per-message upkeep: button label + Persian font.
  function refresh(messageEl) {
    updateButtonLabel(messageEl, currentDirection(messageEl));
    applyFont(messageEl);
  }

  // Per-block Auto RTL / Vazirmatn. Works on any page, reply selector or not.
  // Our marks: AUTO_ATTR (+ dir="rtl") when Auto RTL set the dir, VAZIR_CLASS
  // for the font. Both are recomputed here, so turning a setting off undoes them.
  let seenText = new WeakMap(); // block -> textContent when last processed

  function processBlock(block) {
    const text = block.textContent;
    if (seenText.get(block) === text) return; // unchanged since last pass
    seenText.set(block, text);
    const rtl =
      (autoEnabled || vazirEnabled) &&
      !block.closest(SKIP_SEL) &&
      detectDirection(proseText(block)) === "rtl";
    if (rtl && autoEnabled) {
      if (!block.hasAttribute(AUTO_ATTR)) {
        block.setAttribute(AUTO_ATTR, block.getAttribute("dir") || "");
        block.setAttribute("dir", "rtl");
      }
    } else if (block.hasAttribute(AUTO_ATTR)) {
      const orig = block.getAttribute(AUTO_ATTR);
      if (orig) block.setAttribute("dir", orig);
      else block.removeAttribute("dir");
      block.removeAttribute(AUTO_ATTR);
    }
    if (rtl && vazirEnabled) ensureFontLink();
    block.classList.toggle(VAZIR_CLASS, rtl && vazirEnabled);
  }

  // Full pass: startup and setting changes only.
  function processAllBlocks() {
    seenText = new WeakMap(); // settings changed — re-evaluate every block
    document.body.querySelectorAll(BLOCK_SEL).forEach(processBlock);
    if (resolveSelector()) scan(document.body); // adds missing buttons, refreshes the rest
  }

  function addButton(messageEl) {
    if (messageEl.querySelector("." + BTN_CLASS)) {
      refresh(messageEl);
      return;
    }

    const btn = document.createElement("button");
    btn.className = BTN_CLASS;
    btn.type = "button";
    btn.setAttribute("aria-label", "Toggle response text direction");

    btn.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      const next = currentDirection(messageEl) === "rtl" ? "ltr" : "rtl";
      applyDirection(messageEl, next);
      applyFont(messageEl); // keep the Persian font in sync with the new direction
    });

    messageEl.appendChild(btn);
    refresh(messageEl);
  }

  function assistantMessages(root) {
    if (!MSG_SEL || !(root instanceof Element)) return [];
    return [
      ...(root.matches(MSG_SEL) ? [root] : []),
      ...root.querySelectorAll(MSG_SEL),
    ];
  }

  function scan(root) {
    assistantMessages(root).forEach(addButton);
  }

  // React to the popup toggles in real time.
  function setAuto(enabled) {
    autoEnabled = !!enabled;
    processAllBlocks();
  }

  function setVazir(enabled) {
    vazirEnabled = !!enabled;
    if (vazirEnabled) ensureFontLink();
    processAllBlocks();
  }

  chrome.storage.sync.get({ autoRtl: false, vazirFont: false }, (cfg) => {
    autoEnabled = !!cfg.autoRtl;
    vazirEnabled = !!cfg.vazirFont;
    processAllBlocks();
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "sync") return;
    if (changes.autoRtl) setAuto(changes.autoRtl.newValue);
    if (changes.vazirFont) setVazir(changes.vazirFont.newValue);
  });

  // Popup health check: does the reply selector still match anything?
  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (!msg || msg.type !== "rtl-health") return;
    let textLen = 0;
    document.body.querySelectorAll("p").forEach((p) => {
      if (!p.closest(SKIP_SEL)) textLen += p.textContent.trim().length;
    });
    sendResponse({
      site: location.hostname,
      replies: assistantMessages(document.body).length,
      hasText: textLen > 200,
    });
  });

  // Initial pass.
  resolveSelector();
  scan(document.body);

  // Watch for new / streamed messages. Mutations only queue the touched nodes;
  // they're processed once per animation frame.
  const pending = new Set();
  let frame = 0;

  function flush() {
    frame = 0;
    const blocks = new Set();
    const hosts = new Set();
    const blockPass = autoEnabled || vazirEnabled;
    if (!MSG_SEL && resolveSelector()) scan(document.body); // only while unresolved
    for (const node of pending) {
      if (!node.isConnected) continue;
      if (MSG_SEL) {
        assistantMessages(node).forEach(addButton); // new replies
        const host = node.closest(MSG_SEL); // content changed in a reply
        if (host) hosts.add(host);
      }
      if (!blockPass) continue;
      node.querySelectorAll(BLOCK_SEL).forEach((b) => blocks.add(b));
      // The node and every block around it (li > p: both texts changed).
      for (let b = node.closest(BLOCK_SEL); b; b = b.parentElement && b.parentElement.closest(BLOCK_SEL))
        blocks.add(b);
    }
    pending.clear();
    blocks.forEach((b) => {
      processBlock(b);
      const host = MSG_SEL && b.closest(MSG_SEL);
      if (host) hosts.add(host);
    });
    hosts.forEach(refresh);
  }

  function queue(el) {
    if (!el || el.closest("." + BTN_CLASS)) return; // our own button
    pending.add(el);
    if (!frame) frame = requestAnimationFrame(flush);
  }

  // Our own changes are attributes/classes (not observed) and the button
  // (skipped in queue), so they don't feed back into the observer.
  const observer = new MutationObserver(function (mutations) {
    for (const m of mutations) {
      if (m.type === "characterData") {
        queue(m.target.parentElement);
        continue;
      }
      for (const node of m.addedNodes) {
        queue(node.nodeType === 1 ? node : node.parentElement);
      }
    }
  });
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
  });
})();
