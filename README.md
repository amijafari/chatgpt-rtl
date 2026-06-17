# AI Chat RTL Toggle

A Chrome extension that adds a small button to every **ChatGPT** and **Claude**
assistant response so you can flip its text direction between **RTL** and **LTR**.

Both sites render responses with `dir="auto"`, which picks the direction from the
*first strong character*. For replies that mix Persian and English, that often
locks the whole message to LTR even when it reads better as RTL. This extension
lets you override the direction per message with one click.

## Install (unpacked)

1. Open `chrome://extensions` in Chrome.
2. Enable **Developer mode** (top-right toggle).
3. Click **Load unpacked** and select this folder.
4. Open [chatgpt.com](https://chatgpt.com) or [claude.ai](https://claude.ai).
   Hover over any assistant reply — a small **LTR → RTL** / **RTL → LTR** button
   appears under it.

## Auto RTL

Click the extension's toolbar icon to open the popup and turn on **Auto RTL**.
While enabled, each response is inspected and any message whose strong characters
are mostly Persian/Arabic is automatically switched to right-to-left — even the
ones the site's `dir="auto"` would have left as LTR.

- The setting is saved with `chrome.storage.sync`, so it persists and syncs.
- Auto mode never fights you: if you manually flip a message with its button,
  that choice sticks and auto mode leaves it alone.
- Turning Auto RTL off restores the native `dir="auto"` behaviour on messages it
  had changed (your manual choices are kept).

## Persian font (Vazirmatn)

The popup also has a **Persian font (Vazirmatn)** toggle. While enabled, any
response detected as Persian/Arabic-dominant is rendered in
[Vazirmatn](https://fonts.google.com/specimen/Vazirmatn), loaded on demand from
Google Fonts. Code blocks keep their monospace font. This works independently of
Auto RTL — you can use either or both.

> **Note:** the font is pulled from `fonts.googleapis.com`. If ChatGPT/Claude's
> Content-Security-Policy blocks that origin, the text quietly falls back to the
> system font. In that case the fix is to bundle the Vazirmatn `woff2` files with
> the extension and reference them via `@font-face` instead.

## How it works

- `content.js` watches the page (including streamed/new messages) and adds a
  toggle button to each assistant response. A small per-site config maps each
  host to its message selector and content element:
  - **ChatGPT** — `[data-message-author-role="assistant"]`, content `.markdown`.
  - **Claude** — `.font-claude-response` / `.font-claude-message`.
- Clicking the button sets `dir="rtl"` or `dir="ltr"` (plus matching text
  alignment) on the message's content block and updates the label.
- Code blocks are direction-checked independently: each `<pre>` is pinned to its
  own content's direction so English code stays LTR inside an RTL message (and
  Persian code blocks still go RTL).
- In Auto RTL mode it counts RTL vs. Latin letters per message — ignoring code
  blocks and the toggle button — and flips any message where RTL is the majority.
- `content.css` positions and styles the button (visible on hover); `popup.html`
  / `popup.js` host the Auto RTL toggle.

## Files

| File            | Purpose                                            |
| --------------- | -------------------------------------------------- |
| `manifest.json` | Manifest V3 config, matches ChatGPT & Claude URLs  |
| `content.js`    | Injects buttons, handles toggling + Auto RTL       |
| `content.css`   | Button styling                                     |
| `popup.html/css/js` | Auto RTL toggle UI + persistence               |

## Notes

- Works on `chatgpt.com`, the older `chat.openai.com`, and `claude.ai`.
- Direction changes are per message and reset on page reload (the sites
  re-render the DOM). The button always reflects the message's current direction.
- If the button stops appearing on Claude after a site update, the
  `.font-claude-response` / `.font-claude-message` selector in `content.js` is
  the thing to adjust.
