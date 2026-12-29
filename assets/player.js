"use strict";
(() => {
  const $ = (id) => document.getElementById(id);
  const samples = window.DILMAC_EXAMPLES;
  const symbols = {
    headphones:
      '<path d="M3 15v-3a9 9 0 0 1 18 0v3M3 14a2 2 0 0 1 2-2h2v9H5a2 2 0 0 1-2-2zm18 0a2 2 0 0 0-2-2h-2v9h2a2 2 0 0 0 2-2z"/>',
    A: '<path d="M3 7h17l-4-4m5 14H4l4 4"/>',
    B: '<circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19M12 2.5c-5.5 5.5-5.5 13.5 0 19 5.5-5.5 5.5-13.5 0-19Z"/>',
    S: '<path d="M3 7h5m4 0h9M3 17h10m4 0h4"/><circle cx="10" cy="7" r="2.4"/><circle cx="15" cy="17" r="2.4"/>',
    N: '<path d="M3 10v4m4-8v12m5-15v18m5-14v10m4-7v4"/>',
    link: '<path d="M9.5 14.5l5-5M8 11l-2 2a4.2 4.2 0 1 0 6 6l2-2m-4-10 2-2a4.2 4.2 0 1 1 6 6l-2 2"/>',
    left: '<path d="m14 6-6 6 6 6"/>',
    right: '<path d="m10 6 6 6-6 6"/>',
    arrow: '<path d="M3 12h18m-6-6 6 6-6 6"/>',
    close: '<path d="m5 5 14 14M19 5 5 19"/>',
    play: '<path d="M7 4.9a1 1 0 0 1 1.5-.87l12 7.1a1 1 0 0 1 0 1.74l-12 7.1A1 1 0 0 1 7 19Z" fill="currentColor" stroke="none"/>',
    pause: '<path d="M8 5v14M16 5v14" stroke-width="4"/>',
    stop: '<rect x="5" y="5" width="14" height="14" rx="1.5" fill="currentColor" stroke="none"/>',
  };
  const icon = (k, size = 18) =>
    `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${symbols[k]}</svg>`;
  document.querySelectorAll("[data-symbol]").forEach((n) => (n.innerHTML = icon(n.dataset.symbol)));
  const accents = {
    zh: "Chinese",
    hi: "Indian",
    ar: "Arabic",
    us: "American",
    ko: "Korean",
    es: "Spanish",
    vi: "Vietnamese",
    german: "German",
    scottish: "Scottish",
    filipino: "Filipino",
    new_zealand: "New Zealand",
    hongkong_cantonese: "Hong Kong Cantonese",
    irish: "Irish",
    malaysian_indonesian: "Malaysian / Indonesian",
    england: "England",
    australian: "Australian",
    canadian: "Canadian",
    african: "African",
  };
  const sections = {
    A: [
      "Track A",
      "Explore all 42 directions across seven English accent groups. Each prompt is a different sentence.",
    ],
    B: [
      "Track B",
      "Listen to cross-corpus conversion with prompts from 11 English accent groups in GLOBE.",
    ],
    S: [
      "Accent strength",
      "Compare resynthesis, strength 0.5 and full conversion at the same source duration.",
    ],
    N: [
      "Normalization",
      "Listen to four speakers per accent with American English as the target. DiLMAC-Norm uses no prompt.",
    ],
  };
  const conditions = {
    source: ["Source", "Original speech"],
    prompt: ["Accent prompt", "Different sentence"],
    target: ["Natural target", "Same sentence"],
    pred: ["DiLMAC", "Predicted duration"],
    full: ["DiLMAC", "Source duration"],
    vevo: ["Vevo-Style", "Free duration"],
    vevo2: ["Vevo2", "Free duration"],
    early: ["Early unmasking", "Strength 0.5"],
    logit: ["Logit interpolation", "Strength 0.5"],
    resynth: ["Resynthesis", "Strength 0"],
    framan: ["FramAN", "Source duration"],
  };
  for (const [key, label] of Object.entries({
    norm: "DiLMAC-Norm",
    fixed: "DiLMAC",
    cosy: "CosyAccent",
    dlman: "DLM-AN",
    tokan: "TokAN",
  })) {
    conditions[key + "_pred"] = [label, "Predicted duration"];
    conditions[key + "_src"] = [label, "Source duration"];
  }
  const ours = new Set([
    "pred",
    "full",
    "norm_src",
    "norm_pred",
    "fixed_pred",
    "fixed_src",
    "early",
    "logit",
  ]);
  const allFor = (t) => samples.filter((r) => r.id[0] === t);
  const label = (k) => (tab === "S" && k === "full" ? ["Full conversion", "Strength 1"] : conditions[k]);
  const escapeText = (s) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  let tab,
    current,
    visible = [],
    from = "",
    to = "",
    mode = "",
    toastTimer;
  function announce(text) {
    clearTimeout(toastTimer);
    $("status").textContent = text;
    toastTimer = setTimeout(() => ($("status").textContent = ""), 3500);
  }
  document.querySelector('[data-info="guide"]').onclick = () => {
    const modal = $("info");
    $("dialog-title").textContent = "Listening guide";
    $("copy").replaceChildren($("guide").content.cloneNode(true));
    if (!modal.open) modal.showModal();
    modal.scrollTop = 0;
    $("close").focus();
  };
  $("close").onclick = () => $("info").close();
  $("info").onclick = (e) => {
    if (e.target === $("info")) {
      const r = e.target.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
        e.target.close();
    }
  };
  $("share").onclick = async () => {
    const url = new URL(location.protocol === "file:" ? document.querySelector('link[rel="canonical"]').href : "./", location.href);
    url.hash = current.id;
    try {
      await navigator.clipboard.writeText(url.href);
      announce("Link copied for this example.");
    } catch {
      window.prompt("Copy this example link", url.href);
    }
  };
  // One player keeps parallel comparisons mutually exclusive and avoids fetching inactive clips.
  const audio = new Audio();
  audio.preload = "none";
  let active = "",
    queue = [],
    seriesButton = null,
    generation = 0;
  const clipNode = (k) => $("clip-" + k);
  function progress(k, f) {
    const node = clipNode(k);
    if (!node) return;
    const wave = node.querySelector(".peaks"),
      range = wave.querySelector("input"),
      parts = wave.querySelectorAll("b");
    if (range.matches(":active")) return;
    wave.style.setProperty("--progress", `${100 * f}%`);
    range.value = Math.round(1000 * f);
    range.setAttribute("aria-valuetext", `${(f * current.clips[k][1]).toFixed(1)} seconds`);
    parts.forEach((b, i) => b.classList.toggle("past", i < parts.length * f));
    node.querySelector(".clock").textContent =
      (active === k ? f * current.clips[k][1] : current.clips[k][1]).toFixed(1) + "s";
  }
  function paint() {
    for (const node of $("tracks").querySelectorAll(".clip")) {
      const k = node.dataset.id,
        live = active === k && !audio.paused,
        btn = node.querySelector(".play");
      node.classList.toggle("active", active === k);
      node.classList.toggle("playing", live);
      btn.innerHTML = icon(live ? "pause" : "play", 17);
      btn.setAttribute("aria-label", `${live ? "Pause" : "Play"} ${label(k).join(", ")}`);
      if (active !== k) progress(k, 0);
    }
    for (const btn of $("transport").querySelectorAll("button"))
      btn.innerHTML =
        btn === seriesButton ? icon("stop", 15) + "Stop comparison" : icon("play", 16) + btn.dataset.title;
  }
  function stop() {
    generation++;
    queue = [];
    seriesButton = null;
    active = "";
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
    paint();
  }
  async function play(k, f = 0, resume = false) {
    const nonce = ++generation;
    audio.pause();
    const [path, seconds] = current.clips[k];
    if (active !== k) {
      active = k;
      audio.src = path;
    }
    if (!resume) audio.currentTime = Math.min(seconds - 0.01, Math.max(0, seconds * f));
    const nested = clipNode(k).closest("details");
    if (nested) nested.open = true;
    try {
      const playback = audio.play();
      paint();
      await playback;
      if (nonce === generation) paint();
    } catch {
      if (nonce === generation) {
        stop();
        announce("Audio could not load. Check your connection and try again.");
      }
    }
  }
  audio.ontimeupdate = () => {
    if (active) progress(active, Math.min(1, audio.currentTime / current.clips[active][1]));
  };
  audio.onended = () => {
    if (queue.length) play(queue.shift());
    else stop();
  };
  $("transport").onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b === seriesButton) {
      stop();
      return;
    }
    seriesButton = b;
    queue = b.dataset.sequence.split(",");
    play(queue.shift());
  };
  $("tracks").onclick = (e) => {
    const btn = e.target.closest(".play");
    if (!btn) return;
    const k = btn.closest(".clip").dataset.id;
    queue = [];
    seriesButton = null;
    if (k === active && !audio.paused) {
      audio.pause();
      paint();
    } else play(k, 0, active === k && !audio.ended);
  };
  $("tracks").onchange = (e) => {
    if (e.target.type !== "range") return;
    queue = [];
    seriesButton = null;
    play(e.target.closest(".clip").dataset.id, Number(e.target.value) / 1000);
  };
  function player(k) {
    const [, seconds, peaks] = current.clips[k],
      [title, sub] = label(k);
    return `<div class="clip ${ours.has(k) ? "ours" : ""}" id="clip-${k}" data-id="${k}">
    <button class="play" aria-label="Play ${title}, ${sub}">${icon("play", 17)}</button><div><strong>${title}</strong><small>${sub}</small></div>
    <div class="peaks">${peaks.map((h) => `<b style="height:${h}%"></b>`).join("")}<input type="range" min="0" max="1000" step="1" value="0" aria-label="Seek ${title}, ${sub}"></div>
    <span class="clock">${seconds.toFixed(1)}s</span></div>`;
  }
  const series = (title, sequence, secondary = false) =>
    `<button class="series ${secondary ? "secondary" : ""}" data-title="${title}" data-sequence="${sequence.join(",")}">${icon("play", 16)}${title}</button>`;
  function drawPlayer() {
    const r = current,
      src = accents[r.fromAccent],
      target = accents[r.toAccent],
      pos = visible.indexOf(r);
    $("direction").innerHTML = `${src} ${icon("arrow", 25)} ${target}`;
    $("sentence").textContent = `“${r.text}”`;
    $("position").textContent = `${pos + 1} / ${visible.length}`;
    $("prev").disabled = pos === 0;
    $("next").disabled = pos === visible.length - 1;
    let controls,
      clips,
      context = "";
    if (tab === "A" || tab === "B") {
      controls =
        series("Play comparison", ["source", "prompt", "pred", "full"]) +
        series("Compare systems", ["pred", "full", "vevo", "vevo2"], true);
      clips = ["source", "prompt", "pred", "full", "vevo", "vevo2", ...(tab === "A" ? ["target"] : [])]
        .map(player)
        .join("");
      if (tab === "A")
        context =
          "The natural target is the prompt speaker reading the source sentence. It is included only for comparison.";
      if (r.id === "A01")
        context += ' <button data-open="S01">Hear this sentence at half strength →</button>';
      if (tab === "B")
        context = "The source speaker provides the voice. The " + target + " prompt provides the accent.";
    } else if (tab === "S") {
      controls =
        r.method === "both"
          ? series("Early unmasking", ["resynth", "early", "full"]) +
            series("Logit interpolation", ["resynth", "logit", "full"], true)
          : series("Play progression", Object.keys(r.clips));
      controls += "<small>0 → 0.5 → 1</small>";
      clips = Object.keys(r.clips).map(player).join("");
      context =
        "Early unmasking retains selected source tokens. Logit interpolation blends the source and target predictions before a token is chosen.";
      if (r.id === "S01") context += ' <button data-open="A01">Hear the source and prompt →</button>';
    } else {
      controls =
        series("Play comparison", ["source", "norm_pred", "norm_src"]) +
        "<small>Source → Both durations</small>";
      clips = [
        "source",
        "norm_pred",
        "norm_src",
        "cosy_pred",
        "dlman_pred",
        "tokan_pred",
        "cosy_src",
        "dlman_src",
        "tokan_src",
        "framan",
      ]
        .map(player)
        .join("");
      clips += `<details><summary>Conversion with a fixed American prompt</summary><p>For comparison, these systems receive the same American accent prompt for every sentence.</p>${["prompt", "fixed_pred", "fixed_src", "vevo"].map(player).join("")}</details>`;
      if (src === target)
        context =
          "The source is already American English. Listen for changes in the original pronunciation and voice.";
    }
    $("transport").innerHTML = controls;
    $("tracks").innerHTML = clips;
    $("context").innerHTML = context;
  }
  function sampleName(r) {
    return `${accents[r.fromAccent]}${tab === "N" ? " · Speaker " + r.speaker : " → " + accents[r.toAccent]}`;
  }
  function renderList() {
    $("total").textContent = `${visible.length} ${visible.length === 1 ? "example" : "examples"}`;
    $("reset").disabled = !(from || to || mode);
    $("list").innerHTML = visible
      .map(
        (r, i) =>
          `<button data-open="${r.id}"><span class="num">${String(i + 1).padStart(2, "0")}</span><span class="short"><strong>${sampleName(r)}</strong><small>${escapeText(r.text)}</small></span>${icon("right", 15)}</button>`,
      )
      .join("");
    $("jump").replaceChildren(...visible.map((r, i) => new Option(`${i + 1}. ${sampleName(r)}`, r.id)));
  }
  function choose(id, write = true) {
    stop();
    current = visible.find((r) => r.id === id) || visible[0];
    $("jump").value = current.id;
    for (const b of $("list").children) {
      if (b.dataset.open !== current.id) b.removeAttribute("aria-current");
      else {
        b.setAttribute("aria-current", "true");
        const bounds = b.getBoundingClientRect(),
          area = $("list").getBoundingClientRect();
        if (bounds.top < area.top || bounds.bottom > area.bottom)
          $("list").scrollTop += bounds.top - area.top - 6;
      }
    }
    drawPlayer();
    if (write) {
      try {
        history.replaceState(null, "", "#" + current.id);
      } catch {
        /* Local file access can restrict history. */
      }
    }
  }
  function filter(changed = "", id = "", write = true) {
    const pool = allFor(tab),
      match = (r) =>
        (!from || r.fromAccent === from) &&
        (!to || r.toAccent === to) &&
        (!mode || r.method === "both" || r.method === mode);
    if (!pool.some(match)) {
      if (changed === "from") to = "";
      else from = "";
    }
    visible = pool.filter(match);
    $("list").scrollTop = 0;
    for (const [name, value] of Object.entries({ from, to, mode })) if ($(name)) $(name).value = value;
    renderList();
    choose(id, write);
  }
  function panel(t, id = "", write = true) {
    tab = t;
    from = to = mode = "";
    const pool = allFor(t);
    $("description").textContent = sections[t][1];
    for (const b of $("tabs").children) {
      if (b.dataset.section === tab) b.setAttribute("aria-current", "page");
      else b.removeAttribute("aria-current");
    }
    function picker(key, title, field) {
      const values = [...new Set(pool.map((r) => r[field]))].sort((a, b) =>
        accents[a].localeCompare(accents[b]),
      );
      return `<label><span>${title}</span><select id="${key}"><option value="">All accents</option>${values.map((k) => `<option value="${k}">${accents[k]}</option>`).join("")}</select></label>`;
    }
    $("filters").innerHTML =
      t === "S"
        ? '<label><span>Method</span><select id="mode"><option value="">All methods</option><option value="early">Early unmasking</option><option value="logit">Logit interpolation</option></select></label>'
        : picker("from", "Source", "fromAccent") +
          (t === "A"
            ? `<button id="swap" aria-label="Swap source and target accents" title="Swap accents">${icon("A")}</button>`
            : "") +
          (t === "N" ? "" : picker("to", "Target", "toAccent"));
    if ($("swap"))
      $("swap").onclick = () => {
        if (!from && !to) {
          from = current.toAccent;
          to = current.fromAccent;
        } else [from, to] = [to, from];
        filter();
      };
    $("filters").onchange = (e) => {
      const k = e.target.id;
      from = $("from")?.value || "";
      to = $("to")?.value || "";
      mode = $("mode")?.value || "";
      filter(k);
    };
    filter("", id, write);
  }
  $("tabs").innerHTML = Object.entries(sections)
    .map(
      ([k, [v]]) =>
        `<button data-section="${k}">${icon(k, 22)}<span>${v}</span><small>${allFor(k).length}</small></button>`,
    )
    .join("");
  $("tabs").onclick = (e) => {
    const b = e.target.closest("[data-section]");
    if (b) panel(b.dataset.section);
  };
  $("reset").onclick = () => {
    from = to = mode = "";
    filter();
  };
  $("jump").onchange = (e) => choose(e.target.value);
  $("prev").onclick = () => choose(visible[visible.indexOf(current) - 1].id);
  $("next").onclick = () => choose(visible[visible.indexOf(current) + 1].id);
  $("list").onclick = (e) => {
    const b = e.target.closest("[data-open]");
    if (b) choose(b.dataset.open);
  };
  $("context").onclick = (e) => {
    const id = e.target.closest("[data-open]")?.dataset.open;
    if (id) {
      panel(id[0], id);
      $("listen").scrollIntoView();
    }
  };
  function route() {
    const sel = samples.find((r) => r.id === location.hash.slice(1).toUpperCase());
    panel(sel?.id[0] || "A", sel?.id || "", false);
  }
  window.addEventListener("hashchange", () => {
    if (location.hash !== "#listen") route();
  });
  route();
})();
