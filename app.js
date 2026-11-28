(() => {
  "use strict";

  // Welsh names for the 11 categories in the data, plus a bright colour each.
  const CATS = {
    "weather":                { cy: "Y tywydd",              c: "#0aa3b5" },
    "time":                   { cy: "Amser",                 c: "#7b4bd1" },
    "never and impossible":   { cy: "Byth ac amhosib",       c: "#e8488a" },
    "feelings and character": { cy: "Teimladau a chymeriad", c: "#d7262e" },
    "talk and conversation":  { cy: "Siarad a sgwrsio",      c: "#f47c20" },
    "exclamations":           { cy: "Ebychiadau",            c: "#e0a800" },
    "people and relationships": { cy: "Pobl a pherthynas",   c: "#00a651" },
    "money":                  { cy: "Arian",                 c: "#2f7d32" },
    "trouble and messes":     { cy: "Helynt a llanast",      c: "#b5338a" },
    "effort and giving up":   { cy: "Ymdrech a rhoi'r gorau", c: "#1f6fd1" },
    "certainty":              { cy: "Sicrwydd",              c: "#c2571a" },
    "other":                  { cy: "Arall",                 c: "#ff6f61" },
  };
  const catInfo = (k) => CATS[k] || { cy: k, c: "#0aa3b5" };
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fold = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[’‘`]/g, "'").replace(/[^a-z0-9' ]+/g, " ").replace(/\s+/g, " ").trim();

  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch {} },
  };

  const PLAY_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5z"/></svg>';
  const WAVE_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 10h2v4H3zm4-3h2v10H7zm4-4h2v18h-2zm4 4h2v10h-2zm4 3h2v4h-2z"/></svg>';

  let DATA, IDIOMS = [], SOURCES = {};

  // ---------- Speech (via /api/speak → techiaith) ----------
  const voiceSel = $("#voice");
  voiceSel.value = store.get("voice", "benyw-gogledd-pro");
  if (!voiceSel.value) voiceSel.value = "benyw-gogledd-pro";
  voiceSel.addEventListener("change", () => store.set("voice", voiceSel.value));

  let current = null; // { audio, btn }
  function resetBtn(btn) { if (!btn) return; btn.classList.remove("loading", "playing"); btn.innerHTML = PLAY_SVG; }
  function speak(text, btn) {
    if (current) { current.audio.pause(); resetBtn(current.btn); const same = current.btn === btn; current = null; if (same) return; }
    const url = `/api/speak?${new URLSearchParams({ text, voice: voiceSel.value })}`;
    const audio = new Audio(url);
    current = { audio, btn };
    btn.classList.add("loading");
    audio.addEventListener("playing", () => { btn.classList.remove("loading"); btn.classList.add("playing"); btn.innerHTML = WAVE_SVG; });
    const done = () => { resetBtn(btn); if (current && current.audio === audio) current = null; };
    audio.addEventListener("ended", done);
    audio.addEventListener("error", () => { done(); toast("Couldn’t get the audio from techiaith just now. Try again in a moment."); });
    audio.play().catch((e) => { if (e.name !== "AbortError") { done(); toast("Couldn’t play the audio. Is your phone on silent?"); } });
  }
  function playBtn(text, cls = "", label = "Gwrando · Listen") {
    return `<button type="button" class="play ${cls}" data-say="${esc(text)}" aria-label="${esc(label)}: ${esc(text)}" title="${esc(label)}">${PLAY_SVG}</button>`;
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-say]");
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    speak(b.dataset.say, b);
  });

  let toastT;
  function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("show"), 4000); }

  // ---------- Badges & detail ----------
  function regionBadge(i) {
    if (i.region === "North" || i.region === "North (Arfon)") return `<span class="badge region-north" title="${esc(i.region_note || "A cited source labels this as northern")}">Gogledd · ${esc(i.region)}</span>`;
    if (i.region === "North (inferred)") return `<span class="badge region-inferred" title="${esc(i.region_note || "Our inference, not a source")}">North (inferred)</span>`;
    if (i.region === "South") return `<span class="badge region-south" title="${esc(i.region_note)}">De · South</span>`;
    return `<span class="badge region-none" title="No source we read gives a region. That doesn't mean it's used everywhere.">Region unknown</span>`;
  }
  const confBadge = (i) => `<span class="badge conf-${esc(i.confidence)}">Confidence: ${esc(i.confidence)}</span>`;
  const catBadge = (i) => { const c = catInfo(i.category); return `<span class="badge cat" style="--cat:${c.c}">${esc(c.cy)} · ${esc(cap(i.category))}</span>`; };
  const isNorth = (i) => i.region.startsWith("North") && i.region_basis === "sourced";

  function detailHTML(i, { showWelsh = false } = {}) {
    const badges = [catBadge(i), regionBadge(i), confBadge(i)];
    if (i.register && i.register !== "neutral") badges.push(`<span class="badge register">${esc(cap(i.register))}</span>`);
    const sources = i.sources.map((s) => {
      const name = s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.source)}</a>` : esc(s.source);
      return `<li>${name}${s.detail ? `, ${esc(s.detail)}` : ""}<span class="lic">${esc(s.licence)}</span></li>`;
    }).join("");
    return `
      <div class="detail">
        <dl>
          ${showWelsh ? `<div><dd class="welsh-line">${esc(i.welsh)} ${playBtn(i.tts_text, "inline")}</dd></div>` : ""}
          ${i.welsh_variants.length ? `<div><dt>Also heard as</dt><dd class="variants">${i.welsh_variants.map(esc).join(" · ")}</dd></div>` : ""}
          <div><dt>Meaning</dt><dd class="meaning">${esc(i.meaning_en)}</dd></div>
          <div><dt>Word for word</dt><dd>“${esc(i.literal_en)}” ${i.literal_translation_by === "compiler" ? '<span class="by-us">(our literal translation)</span>' : '<span class="by-us">(from the source)</span>'}</dd></div>
          ${i.example_cy ? `<div><dt>Example ${playBtn(i.example_cy, "inline", "Listen to the example")}</dt>
            <dd class="ex-cy">${esc(i.example_cy)}</dd><dd class="ex-en">${esc(i.example_en)}</dd>
            <dd><span class="badge constructed" title="Written for this site in northern forms. Not quoted from a source, and not yet checked by a native speaker.">Example written for this site, not yet checked by a native speaker</span></dd></div>` : ""}
          <div><dd class="badges">${badges.join("")}</dd></div>
          ${i.region_note ? `<div><dd class="note">Region: ${esc(i.region_note)}</dd></div>` : ""}
          ${i.flags.length ? `<div><dt>Why not more certain</dt><dd><ul class="flags">${i.flags.map((f) => `<li>${esc(f)}</li>`).join("")}</ul></dd></div>` : ""}
          <div><dt>Source${i.sources.length > 1 ? "s" : ""}</dt><dd><ul class="sources">${sources}</ul></dd></div>
        </dl>
      </div>`;
  }

  function itemHTML(i) {
    const c = catInfo(i.category);
    return `<details class="item" style="--cat:${c.c}">
      <summary>
        ${playBtn(i.tts_text, "small")}
        <div class="txt"><div class="w">${esc(i.welsh)}${isNorth(i) ? '<span class="north-dot" title="Sourced as northern"></span>' : ""}</div><div class="m">${esc(i.meaning_en)}</div></div>
        <span class="chev" aria-hidden="true">›</span>
      </summary>
      ${detailHTML(i)}
    </details>`;
  }

  // ---------- Tabs ----------
  const tabs = ["cards", "browse", "search", "about"];
  function showTab(name) {
    if (!tabs.includes(name)) name = "cards";
    for (const t of tabs) {
      $(`#tab-${t}`).hidden = t !== name;
      $(`.tabs [data-tab="${t}"]`).setAttribute("aria-selected", String(t === name));
    }
    if (name === "search") setTimeout(() => $("#q").focus({ preventScroll: true }), 50);
  }
  document.querySelectorAll(".tabs button").forEach((b) => b.addEventListener("click", () => { history.replaceState(null, "", `#${b.dataset.tab}`); showTab(b.dataset.tab); }));
  window.addEventListener("hashchange", () => showTab(location.hash.slice(1)));

  // ---------- Flashcards ----------
  let deck = [], pos = 0, flipped = false;
  const shuffle = (a) => { for (let k = a.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [a[k], a[j]] = [a[j], a[k]]; } return a; };
  function buildDeck() {
    const cat = $("#card-cat").value;
    deck = shuffle(IDIOMS.filter((i) => !cat || i.category === cat));
    pos = 0; flipped = false;
    store.set("cardCat", cat);
    renderCard();
  }
  function renderCard() {
    const el = $("#flash");
    if (!deck.length) {
      el.style.removeProperty("--cat");
      el.innerHTML = `<div class="front"><p class="big en">Dim byd yma · Nothing here</p><p class="tap">No idioms in this topic.</p></div>`;
      $("#deck-count").textContent = "";
      return;
    }
    const i = deck[pos], dir = $("#card-dir").value, c = catInfo(i.category);
    el.style.setProperty("--cat", c.c);
    el.classList.toggle("flipped", flipped);
    $("#deck-count").textContent = `Cerdyn ${pos + 1} o ${deck.length} · Card ${pos + 1} of ${deck.length}`;
    const front = dir === "cy"
      ? `<p class="big" style="color:${c.c}">${esc(i.welsh)}</p>${playBtn(i.tts_text)}`
      : `<p class="big en">${esc(i.meaning_en)}</p><p class="tap">Beth ydy hwn yn Gymraeg? · What’s the Welsh?</p>`;
    let back = "";
    if (flipped) {
      back = dir === "cy" ? detailHTML(i) : detailHTML(i, { showWelsh: true });
    } else {
      back = `<p class="tap" style="text-align:center">Tap the card or “Dangos” to see the meaning</p>`;
    }
    el.innerHTML = `<div class="front">${front}</div><div class="${flipped ? "back" : ""}">${back}</div>`;
    $("#flip").textContent = flipped ? "Cuddio · Hide" : "Dangos · Show";
  }
  const flip = () => { flipped = !flipped; renderCard(); };
  const move = (d) => { if (!deck.length) return; pos += d; if (pos >= deck.length) { shuffle(deck); pos = 0; toast("Da iawn! You’ve been through them all. Shuffling again."); } if (pos < 0) pos = deck.length - 1; flipped = false; renderCard(); };
  $("#flash").addEventListener("click", (e) => { if (e.target.closest("a, button, summary")) return; flip(); });
  $("#flip").addEventListener("click", flip);
  $("#next").addEventListener("click", () => move(1));
  $("#prev").addEventListener("click", () => move(-1));
  document.addEventListener("keydown", (e) => {
    if ($("#tab-cards").hidden || e.target.matches("input, select, textarea")) return;
    if (e.key === "ArrowRight") move(1);
    else if (e.key === "ArrowLeft") move(-1);
    else if (e.key === " " || e.key === "Enter") { if (e.target.closest("button")) return; e.preventDefault(); flip(); }
  });
  $("#card-cat").addEventListener("change", buildDeck);
  $("#card-dir").addEventListener("change", () => { store.set("cardDir", $("#card-dir").value); flipped = false; renderCard(); });

  // ---------- Browse ----------
  let browseCat = "";
  function renderChips() {
    const counts = {};
    IDIOMS.forEach((i) => (counts[i.category] = (counts[i.category] || 0) + 1));
    const cats = DATA.meta.categories;
    $("#cat-chips").innerHTML =
      `<button class="chip" data-cat="" aria-pressed="${!browseCat}">Popeth · All<span class="n">${IDIOMS.length}</span></button>` +
      cats.map((k) => `<button class="chip" style="--cat:${catInfo(k).c}" data-cat="${esc(k)}" aria-pressed="${browseCat === k}">${esc(catInfo(k).cy)}<span class="n">${counts[k] || 0}</span></button>`).join("");
  }
  function renderBrowse() {
    renderChips();
    const cats = browseCat ? [browseCat] : DATA.meta.categories;
    const byWelsh = (a, b) => a.welsh.localeCompare(b.welsh, "cy");
    $("#browse-list").innerHTML = cats.map((k) => {
      const c = catInfo(k), items = IDIOMS.filter((i) => i.category === k).sort(byWelsh);
      return `<h2 class="group-h" style="--cat:${c.c}">${esc(c.cy)} · ${esc(cap(k))}</h2>` + items.map(itemHTML).join("");
    }).join("");
  }
  $("#cat-chips").addEventListener("click", (e) => {
    const b = e.target.closest(".chip"); if (!b) return;
    browseCat = b.dataset.cat; renderBrowse();
  });

  // ---------- Search ----------
  function renderSearch() {
    const q = fold($("#q").value);
    const list = $("#search-list");
    if (!q) { list.innerHTML = ""; return; }
    const words = q.split(" ");
    const hits = IDIOMS.map((i) => {
      const hay = i._hay, w = i._w;
      if (!words.every((x) => hay.includes(x))) return null;
      let score = 0;
      if (w === q) score += 100;
      if (w.startsWith(q)) score += 40;
      if (w.includes(q)) score += 25;
      if (i._m.includes(q)) score += 15;
      return { i, score };
    }).filter(Boolean).sort((a, b) => b.score - a.score || a.i.welsh.localeCompare(b.i.welsh, "cy"));
    list.innerHTML = hits.length
      ? `<p class="hint">${hits.length} idiom${hits.length > 1 ? "au" : ""} found</p>` + hits.map((h) => itemHTML(h.i)).join("")
      : `<p class="empty">Dim canlyniadau · No results for “${esc($("#q").value)}”.<br>Try a shorter word, or the root without a mutation.</p>`;
  }
  let searchT;
  $("#q").addEventListener("input", () => { clearTimeout(searchT); searchT = setTimeout(renderSearch, 120); });

  // ---------- About ----------
  function renderAbout() {
    const counts = {};
    IDIOMS.forEach((i) => i.sources.forEach((s) => (counts[s.source_id] = (counts[s.source_id] || 0) + 1)));
    const rows = Object.entries(SOURCES).sort((a, b) => (counts[b[0]] || 0) - (counts[a[0]] || 0)).map(([id, s]) => `
      <tr><td>${(s.url || (id === "WIKT" ? "https://en.wiktionary.org/" : "")) ? `<a href="${esc(s.url || "https://en.wiktionary.org/")}" target="_blank" rel="noopener">${esc(s.name)}</a>` : esc(s.name)}</td>
      <td>${esc(s.licence)}</td><td class="cnt">${counts[id] || 0}</td></tr>`).join("");
    $("#sources-table").innerHTML = `<table class="src-table"><thead><tr><th>Source</th><th>Licence and use</th><th>Entries</th></tr></thead><tbody>${rows}</tbody></table>`;
    const north = IDIOMS.filter(isNorth).length;
    $("#data-version").textContent = `Data version ${DATA.meta.version}, compiled ${DATA.meta.compiled}. ${IDIOMS.length} idioms, of which ${north} are labelled northern by a source. ${DATA.meta.attribution}`;
  }

  // ---------- Version (written at build time by scripts/write-version.js) ----------
  fetch("/version.json", { cache: "no-cache" }).then((r) => (r.ok ? r.json() : null)).then((v) => {
    if (!v) return;
    const when = new Date(v.built).toLocaleString("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
    const commit = v.commit ? ` · <a href="https://github.com/NevilleEden/welsh-idioms/commit/${esc(v.commit)}" target="_blank" rel="noopener">${esc(v.commit)}</a>` : "";
    $("#version").innerHTML = `Fersiwn · Version: built ${esc(when)}${commit} · data v${esc(v.data)}`;
  }).catch(() => {});

  // ---------- Boot ----------
  fetch("/data/idioms.json").then((r) => r.json()).then((d) => {
    DATA = d; SOURCES = d.meta.sources; IDIOMS = d.idioms;
    IDIOMS.forEach((i) => {
      i._w = fold(i.welsh);
      i._m = fold(i.meaning_en);
      i._hay = fold([i.search_text, i.welsh, i.welsh_variants.join(" "), i.literal_en, i.meaning_en, i.example_cy, i.example_en, i.category, catInfo(i.category).cy].join(" | "));
    });
    const sel = $("#card-cat");
    d.meta.categories.forEach((k) => sel.insertAdjacentHTML("beforeend", `<option value="${esc(k)}">${esc(catInfo(k).cy)} · ${esc(cap(k))}</option>`));
    sel.value = store.get("cardCat", "");
    $("#card-dir").value = store.get("cardDir", "cy") || "cy";
    buildDeck(); renderBrowse(); renderAbout();
    showTab(location.hash.slice(1));
  }).catch(() => { $("main").innerHTML = '<p class="empty">Sorry, the idioms couldn’t be loaded. Please refresh.</p>'; });
})();
