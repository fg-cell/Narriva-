// Narriva custom blocks: shelf (Discover), reader (the living book), universe (Story Universe).
import { MOODS, storyFor } from "./stories.js";

const COVERS = [
  ["linear-gradient(160deg,#ffb35c,#b8431a 60%,#5c1d08)", "#fff3e0", "🕯️"],
  ["linear-gradient(160deg,#8f9bff,#23264a 65%,#0d1026)", "#eef0ff", "🗝️"],
  ["linear-gradient(160deg,#ffd9a0,#e08a2e 55%,#9c4a12)", "#fff6e3", "💌"],
  ["linear-gradient(160deg,#9fe870,#2e7a3e 60%,#12351f)", "#f2ffe8", "🧭"],
];

export const blocks = {
  // ---------- DISCOVER / MY LIBRARY ----------
  shelf(options, api) {
    const { el, records, addButton, card } = api;
    const books = records("book");
    const wrap = el("div.nv-shelf-wrap");

    const panel = el("div.nv-shelf-panel");
    panel.append(
      el("div.nv-hero", {},
        el("div", {},
          el("p.nv-eyebrow", {}, "NARRIVA · EVERY BOOK HAS A VOICE"),
          el("h2.nv-hero-title", {}, "Beyond reading.", el("br"), "Into the story."),
          el("p.nv-hero-sub", {}, "Open a book and the narrator begins — no play button, no player. Just the page, the voice, and a world that breathes with the words."),
          el("div.nv-hero-ctas", {},
            el("button.nv-open-btn", { onclick: () => openReader(books[0]) }, "📖  Continue reading"),
            el("button.nv-ghost-btn", { onclick: () => { location.hash = "#/universe"; } }, "✨ Story Universe")),
        ),
        el("div.nv-hero-card", {},
          el("div.nv-hero-cover", {}, "🕯️"),
          el("div", {}, el("p.nv-hero-card-t", {}, "Currently listening"), el("p.nv-hero-card-b", {}, "The Lantern Keeper's Daughter · Chapter One"))),
      ),
      el("div.nv-how", {},
        el("p.nv-how-t", {}, "How Narriva feels"),
        el("div.nv-how-grid", {},
          ...[["👀", "A book, not a player", "No timelines or play buttons. The page looks like a page."],
              ["🎙️", "The voice starts itself", "Open or turn a page and narration continues on its own."],
              ["🎨", "The mood follows the story", "Colour and light shift with romance, mystery, storm and calm."],
              ["🫥", "Controls disappear", "Tap once to peek, then they fade — smooth focus until you ask again."]]
            .map(([i, t, d]) => el("div.nv-how-item", {}, el("span.nv-how-icon", {}, i), el("p.nv-how-h", {}, t), el("p.nv-how-d", {}, d)))),
      ),
    );
    wrap.append(panel);

    const grid = el("div.nv-grid");
    if (!books.length) grid.append(el("p", {}, "No books yet — add your first below."));
    books.forEach((book, i) => {
      const [bg, fg, emoji] = COVERS[i % COVERS.length];
      const story = storyFor(book);
      const cov = el("button.nv-cover", { onclick: () => openReader(book), "aria-label": `Open ${book.title}` },
        el("span.nv-cover-art", { style: `background:${bg};color:${fg}` }, el("span.nv-cover-emoji", {}, story.motif || emoji)),
        el("span.nv-cover-title", {}, book.title),
        el("span.nv-cover-author", {}, story.genreWord + (book.author ? " · " + book.author : "")),
        el("span.nv-cover-hint", {}, "Tap to open — the narrator starts"));
      grid.append(el("div.nv-bookcell", {}, cov));
    });
    panel.append(
      el("div.nv-shelf-head", {}, el("h3.nv-shelf-title", {}, "On your shelf"), addButton("book")),
      grid,
      el("p.nv-footnote", {}, "Sample library shown. Add your own titles with “Add Book” — each one gets its own narrator, atmosphere and Story Universe."),
    );
    return wrap;

    function openReader(book) {
      try { sessionStorage.setItem("narriva-book", JSON.stringify(book)); } catch {}
      location.hash = "#/read";
      setTimeout(() => window.dispatchEvent(new CustomEvent("narriva:open-book", { detail: book })), 60);
    }
  },

  // ---------- IMMERSIVE READER ----------
  reader(options, api) {
    const { el } = api;
    const host = el("div.nv-reader-host");
    mountReader(host, api);
    return host;
  },

  // ---------- STORY UNIVERSE ----------
  universe(options, api) {
    const { el, records } = api;
    const books = records("book");
    const book = books[0];
    const story = storyFor(book ?? { title: "The Lantern Keeper's Daughter" });
    const wrap = el("div.nv-universe");

    const wallpapers = MOODS && Object.values(MOODS).slice(0, 4);
    const panel = el("div.nv-uni-panel",
      el("p.nv-eyebrow", {}, "STORY UNIVERSE"),
      el("h2.nv-uni-title", {}, `Inside “${book?.title ?? "your book"}”`),
      el("p.nv-uni-sub", {}, "Characters, places and wallpapers from the book you're reading — without ever leaving the story."),

      el("h3.nv-sec", {}, "👥 Characters"),
      el("div.nv-char-grid", {}, ...story.characters.map((c) => el("div.nv-char",
        {}, el("div.nv-char-avatar", {}, c.emoji), el("p.nv-char-name", {}, c.name), el("p.nv-char-role", {}, c.role), el("p.nv-char-desc", {}, c.desc)))),
      el("h3.nv-sec", {}, "🧭 Places"),
      el("div.nv-places", {}, ...story.places.map((p) => el("span.nv-place", {}, p))),
      el("h3.nv-sec", {}, "🖼️ Wallpapers — tap to download"),
      el("div.nv-wall-grid", {}, ...wallpapers.map((m) => {
        const art = document.createElement("canvas"); art.width = 360; art.height = 640;
        const g = art.getContext("2d");
        const grad = g.createLinearGradient(0, 0, 0, 640);
        (m.bg.match(/#[0-9a-f]{6}/gi) || ["#333", "#111"]).slice(0, 3).forEach((c, i, a) => grad.addColorStop(a.length === 1 ? 0 : i / (a.length - 1), c));
        g.fillStyle = grad; g.fillRect(0, 0, 360, 640);
        g.fillStyle = m.glow; g.beginPath(); g.arc(180, 210, 88, 0, 7); g.fill();
        g.fillStyle = "rgba(255,255,255,.92)"; g.font = "bold 26px Georgia"; g.textAlign = "center";
        g.fillText((book?.title ?? "Narriva").split(" ").slice(0, 3).join(" "), 180, 480);
        g.font = "16px Georgia"; g.fillText(m.name, 180, 514);
        const btn = el("button.nv-wall", { onclick: () => { const a = document.createElement("a"); a.href = art.toDataURL("image/png"); a.download = `narriva-${m.name.toLowerCase().replaceAll(" ", "-")}.png`; a.click(); } },
          el("span.nv-wall-art", { style: `background:${m.bg}` }, el("span.nv-wall-glow", { style: `background:${m.glow}` })),
          el("span.nv-wall-name", {}, m.name));
        return btn;
      })),
      el("div.nv-uni-cta", {}, el("button.nv-open-btn", { onclick: () => { location.hash = "#/read"; } }, "📖 Back to the book")),
    );
    wrap.append(panel);
    return wrap;
  },
};

// ---------------- THE LIVING BOOK ----------------
function mountReader(host, api) {
  const { el } = api;
  let saved = null;
  try { saved = JSON.parse(sessionStorage.getItem("narriva-book") || "null"); } catch {}
  const initial = saved && saved.id ? saved : (api.records("book")[0] ?? { title: "The Lantern Keeper's Daughter", author: "Amara Osei" });
  const PKEY = "narriva-progress-v1";
  const progress = JSON.parse(localStorage.getItem(PKEY) || "{}");

  let book = initial, story = storyFor(book);
  let pageIdx = Math.min(progress[book.id ?? book.title]?.page ?? 0, story.pages.length - 1);
  let playing = false, autoTurn = true, atmosphere = true, panelOpen = false;
  let words = [], wordTimer = null, synthTimer = null, hideTimer = null;
  let fontSize = 19, highlight = true;
  let sessionSec = 0, sessionTimer = null;
  const voices = () => speechSynthesis?.getVoices() ?? [];

  const root = el("div.nv-book", {});

  // --- atmosphere layer (behind the page) ---
  const atmoA = el("div.nv-atmo"); const atmoB = el("div.nv-atmo");
  atmoA.classList.add("on");
  root.append(atmoA, atmoB);
  let atmoFront = atmoA;

  // --- top bar (tiny stop only) ---
  const topBar = el("div.nv-topbar.chrome",
    el("button.nv-icon-btn", { title: "Back to shelf", onclick: () => { stopAll(); saveProgress(); location.hash = "#/discover"; } }, "‹"),
    el("div.nv-top-mid", {},
      el("p.nv-top-title", {}, book.title),
      el("p.nv-top-sub", {}, `Chapter One · Page ${pageIdx + 1} of ${story.pages.length}`)),
    el("button.nv-stop-btn", { title: "Stop narration", onclick: togglePlay }, "■ Stop"));

  // --- the page itself ---
  const pageEl = el("div.nv-page");
  const pageInner = el("div.nv-page-inner");
  pageEl.append(pageInner);

  // --- bottom chrome: tiny icons that disappear ---
  const bottomBar = el("div.nv-bottombar.chrome", {});
  const iconDefs = [
    ["🎙️", "Narrator", () => togglePanel("narrator")],
    ["🎨", "Atmosphere", () => togglePanel("atmosphere")],
    ["Aa", "Text", () => togglePanel("text")],
    ["🌅", "Universe", () => { stopAll(false); saveProgress(); location.hash = "#/universe"; }],
    ["💬", "Ask the story", () => togglePanel("ask")],
  ];
  const iconBtns = iconDefs.map(([g, label, fn]) => el("button.nv-chip", { title: label, onclick: (e) => { e.stopPropagation(); fn(); } }, g, el("span.nv-chip-label", {}, label)));
  bottomBar.append(...iconBtns);

  // --- sliding panel ---
  const panel = el("div.nv-panel");
  root.append(topBar, pageEl, bottomBar, panel);
  host.append(root);

  // ---------- interactions ----------
  let downX = null;
  pageEl.addEventListener("pointerdown", (e) => { downX = e.clientX; });
  pageEl.addEventListener("pointerup", (e) => {
    if (downX == null) return;
    const dx = e.clientX - downX; downX = null;
    if (Math.abs(dx) > 60) { dx < 0 ? nextPage() : prevPage(); return; }
    toggleChrome();
  });
  root.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") nextPage(); else if (e.key === "ArrowLeft") prevPage();
    else if (e.key === " ") { e.preventDefault(); togglePlay(); }
  });

  function toggleChrome() {
    const shown = root.classList.toggle("chrome-on");
    root.classList.toggle("focus", !shown);
    if (shown) scheduleHide();
  }
  function scheduleHide() {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => { root.classList.remove("chrome-on"); root.classList.add("focus"); closePanel(); }, 4200);
  }
  function pokeChrome() {
    root.classList.add("chrome-on"); root.classList.remove("focus"); scheduleHide();
  }

  // ---------- rendering ----------
  function setAtmosphere(moodKey, instant = false) {
    const m = MOODS[moodKey] ?? MOODS.warm;
    const target = atmoFront === atmoA ? atmoB : atmoA;
    if (!atmosphere) { target.style.background = ""; root.style.setProperty("--page-bg", "#fffcf5"); root.style.setProperty("--page-ink", "#2a231c"); root.style.setProperty("--page-accent", "#b8431a"); root.style.setProperty("--hl", "#f5d48a"); return; }
    target.style.background = m.bg;
    target.classList.add("on"); atmoFront.classList.remove("on");
    if (instant) { atmoFront.style.transition = "none"; requestAnimationFrame(() => atmoFront.style.transition = ""); }
    atmoFront = target;
    root.style.setProperty("--page-bg", m.paper); root.style.setProperty("--page-ink", m.ink);
    root.style.setProperty("--page-accent", m.accent); root.style.setProperty("--hl", m.glow + "55");
    topBar.querySelector(".nv-top-sub").textContent = `Chapter One · Page ${pageIdx + 1} of ${story.pages.length} · ${m.note}`;
  }

  function renderPage(animate = true) {
    const page = story.pages[pageIdx];
    pageInner.innerHTML = "";
    pageInner.append(
      el("p.nv-chapter", {}, story.genreWord + " · Chapter One"),
      el("h3.nv-page-title", {}, book.title),
    );
    page.paras.forEach((para) => {
      const p = el("p.nv-para");
      para.split(/\s+/).filter(Boolean).forEach((w) => {
        const s = el("span.nv-word", {}, w);
        s.dataset.word = w; words.push(s); p.append(s, document.createTextNode(" "));
      });
      pageInner.append(p);
    });
    pageInner.append(el("p.nv-pagenum", {}, `— ${pageIdx + 1} —`));
    pageInner.style.fontSize = fontSize + "px";
    if (animate) { pageEl.classList.remove("turning"); void pageEl.offsetWidth; pageEl.classList.add("turning"); }
    setAtmosphere(page.mood);
    modeReadout();
  }

  function markCurrent(i) {
    words.forEach((w, j) => w.classList.toggle("now", j === i));
    const cur = words[i];
    if (cur) cur.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  // ---------- narration (two layers: real voice when available, timed highlight always) ----------
  function startNarration(fromWord = 0) {
    stopNarrationTimers();
    if (!playing) return;
    const page = story.pages[pageIdx];
    const flat = words.map((s) => s.dataset.word);
    const t0 = Date.now();
    const msPerWord = 420;
    let i = fromWord;
    const tick = () => {
      if (!playing) return;
      if (i >= flat.length) { onPageFinished(); return; }
      if (highlight) markCurrent(i);
      i++;
      wordTimer = setTimeout(tick, msPerWord);
    };
    tick();

    // Real speech when the browser offers it — same words, same page.
    try {
      const synth = window.speechSynthesis;
      if (synth && "SpeechSynthesisUtterance" in window) {
        synth.cancel();
        const text = flat.join(" ");
        const u = new SpeechSynthesisUtterance(text);
        const v = voices().find((x) => /en/i.test(x.lang)) ?? voices()[0];
        if (v) u.voice = v;
        u.rate = 0.95; u.pitch = 1.02;
        u.onend = () => { if (playing) onPageFinished(); };
        u.onerror = () => {};
        synth.speak(u);
        synth._nvFrom = fromWord;
      }
    } catch {}
    void t0;
  }

  function resumeWordIndex() {
    const cur = words.findIndex((w) => w.classList.contains("now"));
    return cur >= 0 ? cur : 0;
  }

  function onPageFinished() {
    if (!playing) return;
    if (pageIdx < story.pages.length - 1) {
      if (autoTurn) { nextPage(true); }
      else { playing = false; syncStopBtn(); sessionTick(false); toastLite("Page finished — swipe to continue"); }
    } else {
      playing = false; stopAll(false); syncStopBtn();
      toastLite("Chapter finished ✦ Open the Story Universe, or swipe back to relisten");
    }
  }

  function togglePlay() {
    if (playing) { stopAll(false); playing = false; syncStopBtn(); toastLite("Narration paused — tap ■ or swipe to resume"); }
    else { playing = true; syncStopBtn(); sessionTick(true); startNarration(resumeWordIndex()); toastLite("The narrator begins…"); }
    pokeChrome();
  }

  function stopNarrationTimers() { clearTimeout(wordTimer); wordTimer = null; }
  function stopAll(silent = true) {
    playing = false; stopNarrationTimers(); sessionTick(false);
    try { speechSynthesis?.cancel(); } catch {}
    if (!silent) syncStopBtn();
  }
  function sessionTick(on) {
    clearInterval(sessionTimer);
    if (on) sessionTimer = setInterval(() => { sessionSec++; modeReadout(); }, 1000);
  }

  function nextPage(auto = false) {
    if (pageIdx >= story.pages.length - 1) { if (!auto) toastLite("That's the last page — swipe back to relisten"); return; }
    stopNarrationTimers();
    pageIdx++; words = [];
    renderPage(); saveProgress();
    if (playing) startNarration(0);
    pokeChrome();
  }
  function prevPage() {
    if (pageIdx <= 0) { toastLite("Replaying this page from the top"); }
    else { pageIdx--; }
    stopNarrationTimers(); words = []; renderPage(); saveProgress();
    if (playing) startNarration(0);
    pokeChrome();
  }
  function saveProgress() {
    try {
      const k = book.id ?? book.title;
      const all = JSON.parse(localStorage.getItem(PKEY) || "{}");
      all[k] = { page: pageIdx, book: book.title, at: new Date().toISOString() };
      localStorage.setItem(PKEY, JSON.stringify(all));
    } catch {}
  }

  function syncStopBtn() {
    const b = topBar.querySelector(".nv-stop-btn");
    if (b) b.textContent = playing ? "■ Stop" : "▶ Listen";
  }
  function modeReadout() {
    const sub = topBar.querySelector(".nv-top-sub");
    if (sub && !playing && sessionSec === 0) return; // setAtmosphere owns it while idle
  }
  function toastLite(msg) {
    let t = root.querySelector(".nv-toast");
    if (!t) { t = el("div.nv-toast"); root.append(t); }
    t.textContent = msg; t.classList.add("show");
    clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("show"), 3400);
  }

  // ---------- panels ----------
  function closePanel() { panelOpen = false; panel.classList.remove("open"); panel.innerHTML = ""; }
  function togglePanel(which) {
    if (panelOpen && panel.dataset.which === which) { closePanel(); return; }
    panelOpen = true; panel.dataset.which = which; panel.innerHTML = "";
    pokeChrome();
    if (which === "narrator") {
      const vs = voices();
      panel.append(
        el("h4.nv-panel-h", {}, "🎙️ Narrator"),
        el("p.nv-panel-p", {}, vs.length ? `A real voice is available on this device (${vs.length} voices). The reader highlights each word as it is spoken; on devices without speech, the same timed reading plays silently.` : "This browser has no built-in voice, so the reading is timed silently — every word still lights up as it would be spoken."),
        el("label.nv-row", {}, el("span", {}, "Voice pace"), el("input", { type: "range", min: 0.7, max: 1.3, step: 0.05, value: 0.95, oninput: (e) => { try { speechSynthesis?.cancel(); speechSynthesis?.resume?.(); } catch {} toastLite(`Pace ${Number(e.target.value).toFixed(2)}× (applies next page)`); } })),
        toggleRow("Word highlighting", highlight, (v) => { highlight = v; markCurrent(-1); if (v && playing) markCurrent(resumeWordIndex()); }),
      );
    } else if (which === "atmosphere") {
      panel.append(
        el("h4.nv-panel-h", {}, "🎨 Atmosphere"),
        el("p.nv-panel-p", {}, "Colour follows the story — wonder warms, mystery darkens, storms shift. Turn it off any time for a plain page."),
        toggleRow("Atmosphere on", atmosphere, (v) => { atmosphere = v; setAtmosphere(story.pages[pageIdx].mood); }),
        toggleRow("Auto page-turn", autoTurn, (v) => { autoTurn = v; }),
      );
    } else if (which === "text") {
      panel.append(
        el("h4.nv-panel-h", {}, "Aa Reading text"),
        el("label.nv-row", {}, el("span", {}, "Text size"), el("input", { type: "range", min: 15, max: 26, step: 1, value: fontSize, oninput: (e) => { fontSize = +e.target.value; pageInner.style.fontSize = fontSize + "px"; } })),
        el("p.nv-panel-p", {}, "Hint: swipe the page to turn it, ← → keys work too, and space pauses the narrator."),
      );
    } else if (which === "ask") {
      const storyRef = story;
      const askBox = el("div.nv-ask");
      const answer = el("p.nv-answer", {}, "Ask about a character, a place, or “what happened so far?”");
      const chips = ["Who is in this story?", "What happened so far?", "Where are we?"];
      panel.append(
        el("h4.nv-panel-h", {}, "💬 Ask the story"),
        el("div.nv-ask-chips", {}, ...chips.map((q) => el("button.nv-ask-chip", { onclick: () => answer.textContent = answerFor(q, storyRef, pageIdx) }, q))),
        askBox.append(answer),
      );
    }
    panel.classList.add("open");
  }
  function toggleRow(label, val, fn) {
    const sw = el("button.nv-switch" + (val ? " on" : ""), { onclick: () => { const on = !sw.classList.contains("on"); sw.classList.toggle("on", on); fn(on); } }, el("span.nv-knob"));
    return el("label.nv-row", {}, el("span", {}, label), sw);
  }
  function answerFor(q, st, pg) {
    if (q.includes("Who")) return st.characters.map((c) => `${c.name} — ${c.role}: ${c.desc}`).join("  ·  ");
    if (q.includes("happened")) return pg === 0 ? "You're at the very beginning — the narrator has just opened Chapter One." : `So far: the story has reached page ${pg + 1}. ${st.pages[pg].paras[0].slice(0, 140)}…`;
    return `We're in: ${st.places.join(", ")}. Currently on page ${pg + 1} of ${st.pages.length}.`;
  }

  // ---------- open a (possibly different) book ----------
  function applyBook(b) {
    book = b; story = storyFor(b);
    const all = JSON.parse(localStorage.getItem(PKEY) || "{}");
    pageIdx = Math.min(all[b.id ?? b.title]?.page ?? 0, story.pages.length - 1);
    words = []; sessionSec = 0;
    topBar.querySelector(".nv-top-title").textContent = b.title;
    renderPage(); saveProgress();
    playing = true; syncStopBtn(); sessionTick(true);
    startNarration(0);
    const was = root.classList.contains("focus");
    if (was) { root.classList.remove("focus"); root.classList.add("chrome-on"); scheduleHide(); }
    toastLite(`“${b.title}” — the narrator has begun`);
  }

  window.addEventListener("narriva:open-book", (e) => applyBook(e.detail));
  document.addEventListener("visibilitychange", () => { if (document.hidden) saveProgress(); });
  window.addEventListener("beforeunload", saveProgress);
  if (speechSynthesis && !speechSynthesis.getVoices().length) speechSynthesis.onvoiceschanged = () => {};

  renderPage(false);
  panel.classList.remove("open");
  // Auto-start narration when the reader settles — the whole point of Narriva.
  setTimeout(() => {
    // Only auto-start if the reader is actually on screen.
    if (!document.contains(host) || host.offsetParent === null && !host.isConnected) return;
    if (host.getClientRects().length === 0) return;
    playing = true; syncStopBtn(); sessionTick(true);
    startNarration(0);
    root.classList.add("chrome-on"); scheduleHide();
  }, 500);
}
