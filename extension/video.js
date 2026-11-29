// Mister Download Manager's download button over videos (a content script, in every page and
// frame). Our own design: a small pill at the video's edge that appears while the pointer is
// over the video (or it has the keyboard's focus) and fades when the pointer rests or leaves.
// Clicking it opens the app's Download video window for this page (an embedded player's own
// address, which yt-dlp understands), with the video's own address when it has a plain one. It can be dragged along the video's edge, and stays where
// it was put on that site. Its menu hides it on this video, keeps it off the site (the app's
// Options → General → Download panels lists those sites), or opens those settings. The app
// decides where it may show at all (the native host: integration on, this browser captured,
// the button on, the site not excluded).
(() => {
  // One button per page: a copy cut off from the extension (after an update) gives way to the
  // new one.
  const prev = globalThis.__mdmVideoButton;
  if (prev && typeof prev === "object" && prev.alive()) return;
  if (prev && typeof prev.teardown === "function") prev.teardown();
  const ext = globalThis.browser ?? globalThis.chrome;

  // A video worth a button: big enough to be content, not a short muted looping clip (an
  // animated picture or a background). A sound player (<audio> with controls) gets one too.
  const MIN_W = 200;
  const MIN_H = 112;
  const MIN_AUDIO_H = 24;
  const CLIP_S = 15;
  // Shown this long after the pointer last moved over the video, kept while it is on the button.
  const IDLE_MS = 2600;
  const THEME_REFRESH_MS = 4000;
  const INSET = 10;
  const DRAG_PX = 4;
  // Our app icon (extension/icons/icon-48.png, as data: no extension file is exposed to pages).
  const LOGO = "data:image/png;base64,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";

  const t = (key, ...subs) => ext.i18n.getMessage(key, subs) || FALLBACK[key] || key;
  const FALLBACK = {
    video_download: "Download video",
    video_more: "More options",
    video_hide_here: "Hide on this video",
    video_settings: "Button settings...",
    video_sent: "Sent to Mister Download Manager",
    video_failed: "Mister Download Manager isn't installed or didn't start",
    video_off: "The download button is off on this site",
    video_drm: "Protected video: it can't be saved",
    video_unnamed: "Can't tell which video this is: open its own page and try there",
    video_drag: "Drag to move it along the video's edge",
  };
  // To the background. After the extension was updated or removed, this page's copy of the script
  // is cut off from it (calls throw at once): then it takes itself away.
  const send = (m) => {
    try {
      if (!ext.runtime?.id) throw new Error("gone");
      return ext.runtime.sendMessage(m).catch(() => ({ ok: false }));
    } catch {
      teardown();
      return Promise.resolve({ ok: false, gone: true });
    }
  };
  const host = location.hostname;
  // The address the app looks the video up by — the video's, not the page's. Most pages that play
  // a video are not the video's page: YouTube's home, a search, a channel or a playlist carries a
  // list in its address ("recommended", the results, the channel's videos), and yt-dlp reads such
  // an address as the list, so the app offered the whole feed instead of the video the button was
  // on. A watch page opened from a mix or a playlist has the same problem one level down
  // (…&list=…&index=…): its own page is watch?v=<id>, and nothing else.
  //
  // Null when the page plays a video but its DOM doesn't name it: YouTube's channel masthead player
  // has no video-id attribute, no link to the video inside the player and a blob: source. The page
  // itself never goes to the app then (a channel is a whole list to yt-dlp): the background asks
  // the player what it plays, in the page's own world (background.js playingVideo), and this
  // answer is only what it falls back on.
  function videoPage(v) {
    const watch = (id) =>
      /^[\w-]+$/.test(id || "") ? `https://www.youtube.com/watch?v=${id}` : null;
    try {
      const url = new URL(location.href);
      const name = url.hostname.replace(/^(www|m|music)\./, "");
      if (name === "youtu.be") {
        const id = url.pathname.split("/")[1];
        if (watch(id)) return `https://youtu.be/${id}`;
      }
      if (name === "youtube.com" || name === "youtube-nocookie.com") {
        // An embed's own page is the video's (…/embed/<id>).
        if (url.pathname.startsWith("/embed/")) {
          const id = watch(url.pathname.split("/")[2]);
          if (id) return id;
        }
        // A Short's or a live stream's own page (/shorts/<id>, /live/<id>). yt-dlp reads these as
        // the same one video as watch?v=<id>.
        const [, kind, pathId] = url.pathname.split("/");
        if (kind === "shorts" || kind === "live") {
          const id = watch(pathId);
          if (id) return id;
        }
        // The page is this video's own: a watch page, with or without a list on it.
        const own = watch(url.searchParams.get("v"));
        if (own && url.pathname.startsWith("/watch")) return own;
        const shown = watch(document.querySelector("ytd-watch-flexy")?.getAttribute("video-id"));
        if (shown && url.pathname.startsWith("/watch")) return shown;
        const player = watch(document.querySelector("#movie_player")?.getAttribute("video-id"));
        if (player) return player;
        // A player inside the card it belongs to (a feed, a search, a playlist): the card links to
        // the video. Only a container that names exactly one video counts — walking on into the
        // page's column would find some other card's link and send the wrong video, which is worse
        // than sending none.
        for (let node = v, i = 0; node && i < 12; i += 1, node = node.parentElement) {
          const ids = new Set();
          for (const a of node.querySelectorAll?.('a[href*="/watch?"], a[href*="youtu.be/"]') || []) {
            const link = new URL(a.href, location.href);
            const id = link.hostname.endsWith("youtu.be")
              ? link.pathname.split("/")[1]
              : link.searchParams.get("v");
            if (watch(id)) ids.add(id);
          }
          if (ids.size === 1) return watch([...ids][0]);
          if (ids.size > 1) break;
        }
        // A page that plays a video and names none: not the video's page, so not the app's.
        return null;
      }
    } catch {
      // Not an address this page can reason about: its own follows.
    }
    return location.href;
  }

  // The address this page first loaded at (`download`: a page that moves in place keeps its first
  // page's og:title).
  const landedAt = location.href;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // "Hide on this video": the video's address (players reuse one element for the next video),
  // else the element.
  const dismissed = new WeakSet();
  const dismissedSrc = new Set();
  const isDismissed = (v) => dismissed.has(v) || (v.currentSrc && dismissedSrc.has(v.currentSrc));
  let allowed = null; // asked once per page: may it show here?
  let followsTheme = false;
  let nextThemeCheck = 0;
  let place = { x: 1, y: 0 }; // where on the edge: fractions of the room, top right by default
  let chosen = false; // the user put it where it is (dragged it, on this site): theirs, never moved for a page's control
  let auto = { v: null, at: null, t: 0 }; // the spot found for this video, kept for a moment
  const AUTO_MS = 400;
  let video = null; // the video it is over
  let lastMove = 0;
  let pointer = { x: -1, y: -1 };
  let menuOpen = false;
  let dragging = null;
  let busy = false;
  let flashing = false;
  let raf = 0;
  let scan = 0;
  // Kept on screen while the keyboard is on it (not after a mouse click: that leaves focus too),
  // or on the video's player (its own controls).
  const keyboardOn = () =>
    Boolean(shadow.activeElement && shadow.activeElement.matches(":focus-visible")) || playerFocused();
  let focusedPlayer = null;
  const playerFocused = () =>
    Boolean(video && focusedPlayer && document.activeElement === focusedPlayer && focusedPlayer.contains(video));

  // ---- the button: a closed shadow tree the page's styles and scripts can't reach ----------
  const root = document.createElement("mdm-video-button");
  // Each with !important: a page's own rules can't hide or move it.
  for (const [k, v] of Object.entries({
    all: "initial", position: "fixed", "z-index": "2147483647", left: "0", top: "0", display: "none",
    contain: "layout style", opacity: "1", visibility: "visible", "pointer-events": "auto",
  })) root.style.setProperty(k, v, "important");
  const shadow = root.attachShadow({ mode: "closed" });
  const CSS = `
:host { all: initial; }
* { box-sizing: border-box; }
.controls {
  --surface: #fbfdff;
  --edge: #dce8f3;
  --selection: #e4efff;
  --ink: #172f4d;
  --accent: #215bba;
  --success: #11684a;
  --error: #ac3150;
  --ease: cubic-bezier(.2, .75, .25, 1);
  --type: 14px/1.35 "Segoe UI", system-ui, -apple-system, sans-serif;
  color-scheme: light;
}
.controls[data-theme="workspace-deep-blue"] {
  --surface: #161e2b;
  --edge: #455871;
  --selection: #1a2c46;
  --ink: #f0f4fa;
  --accent: #83b5ff;
  --success: #71d6ba;
  --error: #f5a6ac;
  color-scheme: dark;
}
.controls[data-theme="workspace-warm-paper"] {
  --surface: #fffaf4;
  --edge: #dccbbc;
  --selection: #f8e9df;
  --ink: #2d241f;
  --accent: #9d432e;
  --success: #346450;
  --error: #a03246;
}
.controls[data-theme="workspace-violet-glass"] {
  --surface: #231d30;
  --edge: #605074;
  --selection: #3b2a4b;
  --ink: #f6f0fa;
  --accent: #d7aaf9;
  --success: #a1debf;
  --error: #f1a9be;
  color-scheme: dark;
}
.controls[data-theme="workspace-graphite-mint"] {
  --surface: #202926;
  --edge: #516960;
  --selection: #243b32;
  --ink: #e9f4ec;
  --accent: #89dec0;
  --success: #add7a7;
  --error: #f2adb0;
  color-scheme: dark;
}
.controls[data-theme="workspace-obsidian"] {
  --surface: #141518;
  --edge: #454b56;
  --selection: #1b222d;
  --ink: #f4f6f8;
  --accent: #a8c7ff;
  --success: #9ad3bd;
  --error: #f4a3ad;
  color-scheme: dark;
}

.pill {
  display: flex; align-items: center; gap: 6px;
  color: var(--ink); font: var(--type); font-weight: 650;
  opacity: 0; transform: translateY(-4px) scale(.98);
  transition: opacity 140ms ease, transform 165ms var(--ease);
  user-select: none; -webkit-user-select: none; touch-action: none; white-space: nowrap;
}
.pill.shown { opacity: 1; transform: none; }
.pill.dragging { transition: none; }
.pill.dragging .go { cursor: grabbing; }
.pill.ok .go { --accent: var(--success); color: var(--success); }
.pill.err .go { --accent: var(--error); color: var(--error); }
.pill:is(.ok, .err) .go { background: color-mix(in srgb, var(--surface), var(--accent) 12%); }
button {
  all: unset; box-sizing: border-box; display: flex; align-items: center;
  color: inherit; cursor: pointer; font: inherit;
  transition: background-color 160ms var(--ease), color 160ms var(--ease), transform 160ms var(--ease);
}
button:focus-visible { outline: 2px solid var(--accent); outline-offset: -3px; }
.go, .more, .menu {
  border: 1px solid var(--edge);
  background: var(--surface);
  background: color-mix(in srgb, var(--surface) 96%, transparent);
  backdrop-filter: blur(14px);
  box-shadow: 0 2px 5px #06132633, 0 6px 18px #06132638;
}
.go, .more {
  min-block-size: 36px; justify-content: center; border-radius: 999px;
}
.go { min-inline-size: 0; gap: 7px; padding-inline: 6px 12px; }
.go:hover { background: var(--selection); color: var(--accent); }
.go:active, .more:active { transform: scale(.96); }
.label { max-inline-size: 18em; overflow: hidden; text-overflow: ellipsis; }
.go .mark { position: relative; inline-size: 22px; block-size: 22px; flex: none; }
.mark svg, .mark img { position: absolute; inset: 0; inline-size: 100%; block-size: 100%; }
.more { position: relative; flex: none; inline-size: 36px; color: var(--accent); }
.more:hover, .more[aria-expanded="true"] { background: var(--selection); }
.more svg { position: absolute; width: 16px; height: 16px; transition: opacity 135ms ease, transform 170ms var(--ease); }
.more .close { opacity: 0; transform: rotate(-45deg) scale(.65); }
.more[aria-expanded="true"] .dots { opacity: 0; transform: rotate(45deg) scale(.65); }
.more[aria-expanded="true"] .close { opacity: 1; transform: none; }
.compact .label { position: absolute; inline-size: 1px; block-size: 1px; clip-path: inset(50%); }
.compact .go { padding-inline: 6px; }
.menu {
  position: absolute; inline-size: max-content; min-inline-size: min(224px, calc(100vw - 16px));
  max-inline-size: min(300px, calc(100vw - 16px)); max-block-size: calc(100vh - 16px);
  padding: 6px; border-radius: 14px; overflow: auto;
  color: var(--ink); font: var(--type);
  opacity: 0; visibility: hidden; pointer-events: none;
  transform: translateY(var(--menu-offset, -5px));
  transition: opacity 145ms ease, transform 170ms var(--ease), visibility 170ms, background-color 160ms var(--ease);
}
.menu.open { opacity: 1; visibility: visible; pointer-events: auto; transform: none; }
.menu button {
  inline-size: 100%; min-block-size: 33px; gap: 9px; padding: 5px 8px;
  border-radius: 8px; text-align: start; overflow-wrap: anywhere;
}
.menu button svg { inline-size: 16px; block-size: 16px; flex: none; color: var(--accent); }
.menu button span { min-inline-size: 0; }
.menu button[data-act="download"] { color: var(--accent); font-weight: 650; }
.menu button[data-act="download"], .menu button:hover, .menu button:focus-visible { background: var(--selection); }
.menu button[data-act="download"]:hover { background: color-mix(in srgb, var(--selection), var(--accent) 10%); }
.menu hr { border: 0; border-block-start: 1px solid var(--edge); margin: 4px 3px; }
.menu[data-side="above"] { --menu-offset: 5px; }
@media (prefers-reduced-motion: reduce) {
  .pill, button, .more svg, .menu { transition: none; }
  .pill, .menu { transform: none; }
}
`;
  // A constructed sheet: a page whose Content-Security-Policy refuses inline styles can't strip
  // it (Firefox applies the page's policy to what a content script adds).
  try {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(CSS);
    shadow.adoptedStyleSheets = [sheet];
  } catch {
    const style = document.createElement("style");
    style.textContent = CSS;
    shadow.appendChild(style);
  }
  const menuIcon = (path) => `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35"
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
  shadow.innerHTML += `
<div class="controls">
<div class="pill" part="pill">
  <button class="go" type="button">
    <span class="mark" aria-hidden="true">
      <svg viewBox="0 0 32 32"><rect x="1" y="1" width="30" height="30" rx="8" fill="#326fda"/>
        <path d="M7 9.5h3l6 5.4 6-5.4h3V20h-3v-5.8l-4.3 3.9v2.2h2.8L16 25l-4.5-4.7h2.8v-2.2L10 14.2V20H7z" fill="#f4f8ff"/></svg>
      <img alt="" draggable="false">
    </span>
    <span class="label" role="status"></span>
  </button>
  <button class="more" type="button" aria-haspopup="menu" aria-controls="mdm-video-menu" aria-expanded="false">
    <svg class="dots" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <circle cx="3" cy="8" r="1.15"/><circle cx="8" cy="8" r="1.15"/><circle cx="13" cy="8" r="1.15"/>
    </svg>
    <svg class="close" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"
      stroke-linecap="round" aria-hidden="true"><path d="m5 5 6 6m0-6-6 6"/></svg>
  </button>
</div>
<div class="menu" id="mdm-video-menu" role="menu" inert>
  <button role="menuitem" data-act="download">${menuIcon("M8 2v8m-3-3 3 3 3-3M3 11v2.5h10V11")}<span></span></button>
  <button role="menuitem" data-act="hide">${menuIcon("m2 2 12 12M4 5a10 10 0 0 0-2.5 3S4 12 8 12a6.5 6.5 0 0 0 2.6-.6M6.5 4.2A7 7 0 0 1 8 4c4 0 6.5 4 6.5 4a10 10 0 0 1-1.9 2.3")}<span></span></button>
  <button role="menuitem" data-act="never">${menuIcon("M13.5 8a5.5 5.5 0 1 1-11 0 5.5 5.5 0 0 1 11 0ZM4.1 11.9l7.8-7.8")}<span></span></button>
  <hr role="separator">
  <button role="menuitem" data-act="settings">${menuIcon("M2 4h5m3 0h4M7 2.5v3M2 8h8m3 0h1m-4-1.5v3M2 12h3m3 0h6m-9-1.5v3")}<span></span></button>
</div>
</div>`;
  // A page may forbid data images. The inline mark under the PNG still identifies the button.
  const icon = shadow.querySelector(".mark img");
  icon.addEventListener("error", () => icon.remove(), { once: true });
  icon.src = LOGO;
  const controls = shadow.querySelector(".controls");
  const pill = shadow.querySelector(".pill");
  const go = shadow.querySelector(".go");
  const label = shadow.querySelector(".label");
  const more = shadow.querySelector(".more");
  const menu = shadow.querySelector(".menu");
  const item = (act) => menu.querySelector(`[data-act="${act}"] span`);
  pill.dir = ext.i18n.getMessage("@@bidi_dir") || "ltr";
  menu.dir = pill.dir;
  const idleLabel = t("video_download");
  label.textContent = idleLabel;
  go.title = `${idleLabel} — ${t("video_drag")}`;
  go.setAttribute("aria-label", idleLabel);
  more.title = t("video_more");
  more.setAttribute("aria-label", t("video_more"));
  item("download").textContent = idleLabel;
  item("hide").textContent = t("video_hide_here");
  item("never").textContent = ext.i18n.getMessage("video_never_site", [host]) || `Never on ${host}`;
  item("settings").textContent = t("video_settings");

  // ---- which video ----------------------------------------------------------------------------
  const videos = document.getElementsByTagName("video");
  const audios = document.getElementsByTagName("audio");

  // Videos inside open shadow roots (players built as web components), looked for again every
  // few seconds at most.
  let shadowed = [];
  let shadowedAt = 0;
  function shadowVideos() {
    if (Date.now() - shadowedAt < 3000) return shadowed;
    shadowedAt = Date.now();
    const found = [];
    const walk = (root, depth) => {
      if (depth > 4) return;
      const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
      for (let n = w.nextNode(), seen = 0; n && seen < 20000; n = w.nextNode(), seen++) {
        if (n.shadowRoot) {
          found.push(...n.shadowRoot.querySelectorAll("video"));
          walk(n.shadowRoot, depth + 1);
        }
      }
    };
    walk(document.documentElement, 0);
    shadowed = found;
    return found;
  }

  function eligible(v) {
    if (!v.isConnected || isDismissed(v)) return false;
    const r = v.getBoundingClientRect();
    const audio = v instanceof HTMLAudioElement;
    if (audio ? !v.controls || r.width < MIN_W || r.height < MIN_AUDIO_H : r.width < MIN_W || r.height < MIN_H) {
      return false;
    }
    // A short muted loop without controls: a moving picture, not something to save.
    if (v.muted && v.loop && !v.controls && !(v.duration > CLIP_S)) return false;
    const s = getComputedStyle(v);
    return s.visibility !== "hidden" && s.display !== "none" && Number(s.opacity) > 0.05;
  }

  // The topmost eligible video under (x, y): players lay their controls over the video, so the
  // video itself rarely gets the pointer's events.
  function videoAt(x, y) {
    let best = null;
    for (const v of [...videos, ...audios, ...shadowVideos()]) {
      const r = v.getBoundingClientRect();
      if (x < r.left || x > r.right || y < r.top || y > r.bottom || !eligible(v)) continue;
      if (!best || r.width * r.height < best.r.width * best.r.height) best = { v, r };
    }
    return best && best.v;
  }

  // ---- placing it -------------------------------------------------------------------------
  // `place` is where it sits in the room the video leaves around it: x and y from 0 to 1, one of
  // them 0 or 1 (on an edge).
  function rects() {
    const r = video.getBoundingClientRect();
    pill.classList.toggle("compact", r.width < 360);
    const w = pill.offsetWidth || 150;
    const h = pill.offsetHeight || 36;
    return { r, w, h, roomX: Math.max(0, r.width - w - 2 * INSET), roomY: Math.max(0, r.height - h - 2 * INSET) };
  }

  // Is a control of the page under this spot (a viewport rectangle)? What counts is something
  // on top of the video that the user clicks and that is much smaller than the video: a button,
  // a small link, a watch-later or menu button on a preview (#421); a link or layer over the
  // whole video isn't one. On the video itself, and below it, is nothing to cover.
  function onControl(b, video, videoRect) {
    const area = (x) => Math.max(0, x.width) * Math.max(0, x.height);
    const small = (el) => area(el.getBoundingClientRect()) < area(videoRect) / 5;
    const points = [
      [(b.left + b.right) / 2, (b.top + b.bottom) / 2],
      [b.left + 4, b.top + 4],
      [b.right - 4, b.top + 4],
      [b.left + 4, b.bottom - 4],
      [b.right - 4, b.bottom - 4],
    ];
    for (const [x, y] of points) {
      for (const el of document.elementsFromPoint(x, y)) {
        if (el === root) continue;
        if (el === video || el.contains(video)) break;
        const control = el.closest("button, [role=button], a[href], input, select, [onclick]");
        if (control && !control.contains(video) && small(control)) return true;
        if (small(el) && getComputedStyle(el).cursor === "pointer") return true;
      }
    }
    return false;
  }

  // Where it goes now: the place the user gave it, else the default corner, or the next corner
  // free of the page's own controls (a thumbnail's watch-later button at the top right, #421).
  function spot(r, w, h, roomX, roomY) {
    if (chosen) return place;
    const now = Date.now();
    if (auto.v === video && now - auto.t < AUTO_MS) return auto.at;
    let at = place;
    for (const c of [place, { x: 0, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }]) {
      const left = r.left + INSET + c.x * roomX;
      const top = r.top + INSET + c.y * roomY;
      if (!onControl({ left, top, right: left + w, bottom: top + h }, video, r)) {
        at = c;
        break;
      }
    }
    auto = { v: video, at, t: now };
    return at;
  }

  function position() {
    if (!video) return;
    const { r, w, h, roomX, roomY } = rects();
    const at = dragging ? dragging.at : spot(r, w, h, roomX, roomY);
    const left = r.left + INSET + at.x * roomX;
    // In the part of the video on screen: one scrolled half out keeps its button in view.
    const visTop = Math.max(r.top, 0) + INSET;
    const visBottom = Math.min(r.bottom, innerHeight) - INSET - h;
    const top = Math.min(Math.max(r.top + INSET + at.y * roomY, visTop), Math.max(visTop, visBottom));
    root.style.setProperty("transform", `translate(${Math.round(left)}px, ${Math.round(top)}px)`, "important");
    if (menuOpen) placeMenu(r, top, left, w, h);
  }

  // The menu opens below the button, or above it near the bottom of the window; aligned with
  // whichever of its sides is nearer the video's middle.
  function placeMenu(r, top, left, w, h) {
    const gap = 6;
    const below = top + h + gap;
    const spaceBelow = innerHeight - below - gap;
    const spaceAbove = top - 2 * gap;
    const fullHeight = menu.scrollHeight + menu.offsetHeight - menu.clientHeight;
    const openBelow = fullHeight <= spaceBelow || spaceBelow >= spaceAbove;
    const available = openBelow ? spaceBelow : spaceAbove;
    const maxSize = `${Math.max(34, Math.floor(available))}px`;
    if (menu.style.maxBlockSize !== maxSize) menu.style.maxBlockSize = maxSize;
    menu.dataset.side = openBelow ? "below" : "above";
    const height = menu.offsetHeight;
    const width = menu.offsetWidth;
    const y = openBelow ? below : top - height - gap;
    const rightHalf = left + w / 2 > r.left + r.width / 2;
    const x = rightHalf ? left + w - width : left;
    const inside = (start, size, viewport) => Math.max(gap, Math.min(start, viewport - size - gap));
    menu.style.top = `${Math.round(inside(y, height, innerHeight) - top)}px`;
    menu.style.left = `${Math.round(inside(x, width, innerWidth) - left)}px`;
  }

  // Snap a free spot (fractions, after a drag) to the nearest edge.
  function snap(at) {
    const d = { left: at.x, right: 1 - at.x, top: at.y, bottom: 1 - at.y };
    const edge = Object.keys(d).reduce((a, b) => (d[a] <= d[b] ? a : b));
    // Along the edge it stays where it was dropped, but close to a corner it goes into it.
    const c = (n) => (n < 0.08 ? 0 : n > 0.92 ? 1 : n);
    if (edge === "left") return { x: 0, y: c(at.y) };
    if (edge === "right") return { x: 1, y: c(at.y) };
    if (edge === "top") return { x: c(at.x), y: 0 };
    return { x: c(at.x), y: 1 };
  }

  // ---- showing and hiding ---------------------------------------------------------------------
  function attach() {
    // Over the video in fullscreen: inside the fullscreen element (a fullscreen <video> itself
    // can't hold it: then it hides).
    const fs = document.fullscreenElement;
    const parent = fs && fs !== video && fs.contains(video) ? fs : document.documentElement;
    if (root.parentNode !== parent) parent.appendChild(root);
    return !(fs && (fs === video || !fs.contains(video)));
  }

  function show(v) {
    if (video !== v) {
      video = v;
      closeMenu();
    }
    if (!attach()) return hide(true);
    root.style.setProperty("display", "block", "important");
    position();
    if (!pill.classList.contains("shown")) requestAnimationFrame(() => pill.classList.add("shown"));
    if (!raf) raf = requestAnimationFrame(tick);
  }

  // `now`: at once and whatever has the focus (dismissed, the video gone).
  function hide(now) {
    if (!now && (menuOpen || dragging || keyboardOn())) return;
    if (now) {
      closeMenu();
      shadow.activeElement?.blur();
    }
    pill.classList.remove("shown");
    cancelAnimationFrame(raf);
    raf = 0;
    const was = video;
    setTimeout(() => {
      if (!pill.classList.contains("shown") && video === was) root.style.setProperty("display", "none", "important");
    }, now || reduced ? 0 : 180);
  }

  // While shown: follow the video (scrolling, layout) and fade when the pointer rests.
  function tick(now) {
    raf = 0;
    if (!video || !video.isConnected || !eligible(video)) {
      video = null;
      return hide(true);
    }
    const r = video.getBoundingClientRect();
    const over =
      pointer.x >= r.left && pointer.x <= r.right && pointer.y >= r.top && pointer.y <= r.bottom;
    const onButton = root.matches(":hover");
    if (!onButton && !menuOpen && !dragging && !keyboardOn() && (!over || Date.now() - lastMove > IDLE_MS)) {
      return hide();
    }
    position();
    if (followsTheme && now >= nextThemeCheck) {
      nextThemeCheck = now + THEME_REFRESH_MS;
      send({ type: "panel-theme" }).then((reply) => {
        if (typeof reply?.theme === "string" && controls.dataset.theme !== reply.theme) {
          controls.dataset.theme = reply.theme;
        }
      });
    }
    raf = requestAnimationFrame(tick);
  }

  // At most one look per frame, however fast the pointer moves.
  function onMove(e) {
    pointer = { x: e.clientX, y: e.clientY };
    lastMove = Date.now();
    if (!scan) scan = requestAnimationFrame(look);
  }

  function look() {
    scan = 0;
    if (dragging || allowed === false) return;
    const v = videoAt(pointer.x, pointer.y);
    if (!v) return;
    if (allowed === null) return void ask().then(() => allowed && look());
    show(v);
  }

  async function ask() {
    if (allowed !== null) return;
    allowed = false; // until answered: one question per page
    const r = await send({ type: "panel" });
    allowed = Boolean(r && r.on);
    if (allowed) {
      if (typeof r.theme === "string") {
        followsTheme = true;
        controls.dataset.theme = r.theme;
      }
      try {
        const { positions } = await ext.storage.local.get({ positions: {} });
        if (positions[host]) {
          place = snap(positions[host]);
          chosen = true;
        }
      } catch {
        // Default spot.
      }
    }
  }

  // ---- acting ---------------------------------------------------------------------------------
  async function download() {
    if (busy || !video) return;
    busy = true;
    try {
      closeMenu();
      // Encrypted (DRM): no tool can save it; say so rather than send it.
      if (video.mediaKeys) return flash("err", t("video_drm"));
      const src = /^https?:/i.test(video.currentSrc || "") ? video.currentSrc : "";
      // A page that moved in place keeps its first page's og:title; its document title follows.
      const og = location.href === landedAt ? document.querySelector('meta[property="og:title"]')?.content : "";
      const title = (og || document.title || "").trim();
      // The middle of the video: where the background asks the page's own player what it plays.
      const box = video.getBoundingClientRect();
      const at = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
      // Asked now, not kept: one <video> plays many videos at the same address (a feed's previews).
      const r = await send({ type: "video", src, title, url: videoPage(video), at });
      if (r.gone) return;
      flash(r.ok ? "ok" : "err", t(r.ok ? "video_sent" : r.why === "options" ? "video_off" : r.why === "unnamed" ? "video_unnamed" : "video_failed"));
    } finally {
      busy = false;
    }
  }

  // A short confirmation on the button itself, then back to normal.
  function flash(kind, text) {
    flashing = true;
    pill.classList.remove("ok", "err");
    pill.classList.add(kind);
    label.textContent = text;
    lastMove = Date.now();
    position();
    setTimeout(() => {
      flashing = false;
      pill.classList.remove(kind);
      label.textContent = idleLabel;
      if (video) position();
    }, 2200);
  }

  function openMenu() {
    menuOpen = true;
    menu.inert = false;
    menu.classList.add("open");
    more.setAttribute("aria-expanded", "true");
    position();
    menu.querySelector("button").focus();
  }

  function closeMenu() {
    if (!menuOpen) return;
    menuOpen = false;
    menu.inert = true;
    menu.classList.remove("open");
    more.setAttribute("aria-expanded", "false");
  }

  menu.addEventListener("click", (e) => {
    if (!e.isTrusted) return;
    const act = e.target.closest("[data-act]")?.dataset.act;
    if (act) run(act);
  });

  async function run(act) {
    if (act === "download") return download();
    closeMenu();
    if (act === "hide") {
      dismissed.add(video);
      if (video.currentSrc) dismissedSrc.add(video.currentSrc);
      video = null;
      return hide(true);
    }
    if (act === "never") {
      allowed = false;
      video = null;
      hide(true);
      return send({ type: "hide-site" });
    }
    if (act === "settings") send({ type: "options" });
  }

  more.addEventListener("click", () => (menuOpen ? closeMenu() : openMenu()));

  // Keys: Escape closes the menu, arrows move through it.
  shadow.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && menuOpen) {
      closeMenu();
      more.focus();
      e.stopPropagation();
    } else if (menuOpen && (e.key === "Enter" || e.key === " ") && menu.contains(shadow.activeElement)) {
      // The focused command, whatever the browser does with a key on a button.
      run(shadow.activeElement.dataset.act);
      e.preventDefault();
    } else if (menuOpen && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      const items = [...menu.querySelectorAll("button")];
      const i = items.indexOf(shadow.activeElement);
      items[(i + (e.key === "ArrowDown" ? 1 : items.length - 1)) % items.length].focus();
      e.preventDefault();
    }
  });

  // The main part: a click downloads, a drag moves it (and is not a click).
  // Only the user's own clicks and keys (never events a page script makes up).
  go.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || !video || !e.isTrusted) return;
    const { r, roomX, roomY } = rects();
    dragging = {
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      // Where in the button it was taken.
      dx: e.clientX - (r.left + INSET + (chosen ? place : auto.at || place).x * roomX),
      dy: e.clientY - (r.top + INSET + (chosen ? place : auto.at || place).y * roomY),
      at: chosen ? place : auto.at || place,
      moved: false,
    };
    go.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  go.addEventListener("pointermove", (e) => {
    if (!dragging || e.pointerId !== dragging.id) return;
    if (!dragging.moved && Math.hypot(e.clientX - dragging.startX, e.clientY - dragging.startY) < DRAG_PX) return;
    if (!dragging.moved) {
      dragging.moved = true;
      closeMenu();
      pill.classList.add("dragging");
    }
    const { r, roomX, roomY } = rects();
    const c = (n) => Math.min(1, Math.max(0, n));
    dragging.at = {
      x: roomX ? c((e.clientX - dragging.dx - r.left - INSET) / roomX) : 0,
      y: roomY ? c((e.clientY - dragging.dy - r.top - INSET) / roomY) : 0,
    };
    position();
  });
  const endDrag = (e) => {
    if (!dragging || e.pointerId !== dragging.id) return;
    const d = dragging;
    dragging = null;
    pill.classList.remove("dragging");
    if (!d.moved) {
      if (e.type === "pointerup") download();
      return;
    }
    place = snap(d.at);
    chosen = true;
    position();
    lastMove = Date.now();
    // Remembered per site, not in a private window (it would keep the site's name), and the
    // 200 sites used last only.
    if (ext.extension?.inIncognitoContext) return;
    try {
      ext.storage.local
        .get({ positions: {} })
        .then(({ positions }) => {
          delete positions[host];
          positions[host] = place;
          const sites = Object.keys(positions);
          for (const s of sites.slice(0, Math.max(0, sites.length - 200))) delete positions[s];
          return ext.storage.local.set({ positions });
        })
        .catch(() => {});
    } catch {
      teardown();
    }
  };
  go.addEventListener("pointerup", endDrag);
  go.addEventListener("pointercancel", endDrag);
  // Keyboard: Enter / Space (a real button's click without a pointer).
  go.addEventListener("click", (e) => {
    if (e.detail === 0 && e.isTrusted) download();
  });

  // ---- wiring -----------------------------------------------------------------------------------
  // The extension updated or removed under this page: the button and its listeners go (a fresh
  // copy of this script comes with the new extension).
  function teardown() {
    cancelAnimationFrame(raf);
    cancelAnimationFrame(scan);
    removeEventListener("pointermove", onMove, true);
    removeEventListener("keydown", onTab, true);
    root.remove();
    allowed = false;
    video = null;
  }
  globalThis.__mdmVideoButton = { alive: () => Boolean(ext.runtime?.id), teardown };
  addEventListener("pointermove", onMove, { capture: true, passive: true });
  addEventListener("pointerdown", (e) => {
    if (menuOpen && !e.composedPath().includes(root)) closeMenu();
  }, { capture: true, passive: true });
  // A video with the keyboard's focus, or a player around one (its controls), gets the button
  // too, kept while the focus stays there; Tab goes from there to the button.
  addEventListener("focusin", (e) => {
    if (!(e.target instanceof Element) || e.composedPath().includes(root)) return;
    const t = e.target;
    const v =
      t instanceof HTMLMediaElement ? t : [...t.querySelectorAll("video, audio")].find(eligible) || null;
    if (!v || !eligible(v)) return;
    focusedPlayer = t;
    ask().then(() => {
      if (!allowed) return;
      lastMove = Date.now();
      show(v);
    });
  }, true);
  // Tab on the focused player moves into the button first; Tab from the button goes back to
  // the player and on from there (its own controls next), as if the button sat at its start.
  let tabOn = 0;
  function onTab(e) {
    if (e.key !== "Tab" || e.shiftKey) return;
    // The Tab that just left the button: on from the player, as the browser goes.
    if (Date.now() - tabOn < 100) {
      tabOn = 0;
      return;
    }
    if (video && playerFocused() && root.style.getPropertyValue("display") === "block") {
      go.focus();
      e.preventDefault();
    }
  }
  addEventListener("keydown", onTab, true);
  go.addEventListener("keydown", (e) => {
    if (e.key === "Tab" && !e.shiftKey && focusedPlayer && focusedPlayer.isConnected) {
      tabOn = Date.now();
      focusedPlayer.focus();
    }
  });
  document.addEventListener("fullscreenchange", () => video && show(video));
  addEventListener("blur", () => hide());
})();
