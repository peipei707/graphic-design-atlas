(() => {
  const DATA = window.DESIGN_ARCHIVE;
  const creatorMap = Object.fromEntries(DATA.creators.map(c => [c.id, c]));
  const workMap = Object.fromEntries(DATA.works.map(w => [w.id, w]));

  const STORAGE_FAVS = "archive95_favs_v1";
  const STORAGE_NOTES = "archive95_notes_v1";
  const STORAGE_THEME = "archive95_theme_v1";

  const state = {
    view: "gallery",
    wing: "all",
    era: "all",
    creator: "all",
    tag: "all",
    medium: "all",
    orient: "all",
    sort: "default",
    search: "",
    favOnly: false,
    worksOrder: null,
    theme: localStorage.getItem(STORAGE_THEME) || "light",
    favs: new Set(JSON.parse(localStorage.getItem(STORAGE_FAVS) || "[]")),
    notes: JSON.parse(localStorage.getItem(STORAGE_NOTES) || "{}"),
    lbFiltered: [],
    lbIndex: 0,
    lbGrid: "none",
    lbGray: false,
    compA: DATA.presets[0].left,
    compB: DATA.presets[0].right,
    compPreset: DATA.presets[0].id,
    compGrid: "none",
    compGray: false,
    pickerTarget: "A",
  };

  const $ = sel => document.querySelector(sel);
  const $$ = sel => Array.from(document.querySelectorAll(sel));

  let toastTimer = null;
  function showToast(msg) {
    const el = $("#toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2000);
  }

  function saveFavs() {
    localStorage.setItem(STORAGE_FAVS, JSON.stringify([...state.favs]));
    updateSavedCounter();
  }
  function saveNotes() {
    localStorage.setItem(STORAGE_NOTES, JSON.stringify(state.notes));
    updateSavedCounter();
  }
  function updateSavedCounter() {
    const noteIds = Object.keys(state.notes).filter(k => (state.notes[k] || "").trim().length > 0);
    const total = new Set([...state.favs, ...noteIds]).size;
    $("#tab-count-saved").textContent = total;
  }

  function applyTheme(t) {
    state.theme = t;
    document.documentElement.setAttribute("data-theme", t);
    localStorage.setItem(STORAGE_THEME, t);
    const btn = $("#theme-toggle span");
    if (btn) btn.textContent = t === "dark" ? "白纸展厅" : "暗房模式";
  }

  function gridSvgMarkup(mode) {
    if (mode === "thirds") {
      return `
        <line x1="40" y1="0" x2="40" y2="120" stroke="#E8382F" stroke-width="0.6" stroke-dasharray="2 1.5" opacity="0.9"/>
        <line x1="80" y1="0" x2="80" y2="120" stroke="#E8382F" stroke-width="0.6" stroke-dasharray="2 1.5" opacity="0.9"/>
        <line x1="0" y1="40" x2="120" y2="40" stroke="#E8382F" stroke-width="0.6" stroke-dasharray="2 1.5" opacity="0.9"/>
        <line x1="0" y1="80" x2="120" y2="80" stroke="#E8382F" stroke-width="0.6" stroke-dasharray="2 1.5" opacity="0.9"/>
        <circle cx="40" cy="40" r="1.6" fill="#E8382F"/><circle cx="80" cy="40" r="1.6" fill="#E8382F"/>
        <circle cx="40" cy="80" r="1.6" fill="#E8382F"/><circle cx="80" cy="80" r="1.6" fill="#E8382F"/>`;
    }
    if (mode === "swiss") {
      let lines = "";
      for (let x = 10; x < 120; x += 10) lines += `<line x1="${x}" y1="0" x2="${x}" y2="120" stroke="#2CA6FF" stroke-width="0.4" opacity="0.72"/>`;
      for (let y = 15; y < 120; y += 15) lines += `<line x1="0" y1="${y}" x2="120" y2="${y}" stroke="#2CA6FF" stroke-width="0.35" stroke-dasharray="1.2 1.2" opacity="0.55"/>`;
      return lines;
    }
    if (mode === "diag") {
      return `
        <line x1="0" y1="0" x2="120" y2="120" stroke="#FFB800" stroke-width="0.6" opacity="0.9"/>
        <line x1="120" y1="0" x2="0" y2="120" stroke="#FFB800" stroke-width="0.6" opacity="0.9"/>
        <line x1="0" y1="60" x2="60" y2="0" stroke="#FFB800" stroke-width="0.4" stroke-dasharray="1.8 1.5" opacity="0.75"/>
        <line x1="60" y1="120" x2="120" y2="60" stroke="#FFB800" stroke-width="0.4" stroke-dasharray="1.8 1.5" opacity="0.75"/>
        <line x1="60" y1="0" x2="120" y2="60" stroke="#FFB800" stroke-width="0.4" stroke-dasharray="1.8 1.5" opacity="0.75"/>
        <line x1="0" y1="60" x2="60" y2="120" stroke="#FFB800" stroke-width="0.4" stroke-dasharray="1.8 1.5" opacity="0.75"/>`;
    }
    return "";
  }

  function populateMediumSelect() {
    const sel = $("#medium-select");
    if (!sel) return;
    sel.innerHTML = `<option value="all">全部媒介 (${DATA.works.length})</option>` +
      DATA.media_types.map(m => {
        const cnt = DATA.works.filter(w => w.medium === m).length;
        return `<option value="${m}">${m} (${cnt})</option>`;
      }).join("");
  }

  function renderWingsAndFilters() {
    $("#wing-list").innerHTML = DATA.wings.map(w => {
      const cnt = w.id === "all" ? DATA.works.length : DATA.works.filter(x => x.wing === w.id).length;
      return `<button class="wing-btn ${state.wing === w.id ? "active" : ""}" data-wing="${w.id}">
        <span>${w.name}</span><span class="cnt">${cnt}</span>
      </button>`;
    }).join("");

    $("#era-pills").innerHTML = DATA.eras.map(er => {
      const cnt = DATA.works.filter(w => w.era === er.id).length;
      return `<button class="t-pill ${state.era === er.id ? "active" : ""}" data-era="${er.id}">${er.label} (${cnt})</button>`;
    }).join("");

    const visibleCreators = state.wing === "all" ? DATA.creators : DATA.creators.filter(c => c.wing === state.wing);
    $("#creator-pills").innerHTML = visibleCreators.map(c => `
      <button class="c-pill ${state.creator === c.id ? "active" : ""}" data-creator="${c.id}" title="${c.name_en}">
        ${c.name_cn}<b>${c.count}</b>
      </button>`).join("");

    $("#tag-pills").innerHTML = DATA.tags.map(t => `
      <button class="t-pill ${state.tag === t ? "active" : ""}" data-tag="${t}">#${t}</button>`).join("");
  }

  function getFilteredWorks() {
    let list = [...(state.worksOrder || DATA.works)];
    if (state.wing !== "all") list = list.filter(w => w.wing === state.wing);
    if (state.era !== "all") list = list.filter(w => w.era === state.era);
    if (state.creator !== "all") list = list.filter(w => w.creator === state.creator);
    if (state.tag !== "all") list = list.filter(w => w.tags.includes(state.tag));
    if (state.medium !== "all") list = list.filter(w => w.medium === state.medium);
    if (state.orient !== "all") list = list.filter(w => w.orient === state.orient);
    if (state.favOnly) list = list.filter(w => state.favs.has(w.id));
    if (state.search.trim()) {
      const q = state.search.trim().toLowerCase();
      list = list.filter(w =>
        w.title.toLowerCase().includes(q) ||
        w.creator_cn.toLowerCase().includes(q) ||
        w.creator_en.toLowerCase().includes(q) ||
        w.medium.toLowerCase().includes(q) ||
        String(w.year).includes(q) ||
        w.tags.some(t => t.toLowerCase().includes(q)) ||
        (state.notes[w.id] || "").toLowerCase().includes(q)
      );
    }
    if (state.sort === "year_asc") list.sort((a, b) => a.year - b.year);
    else if (state.sort === "year_desc") list.sort((a, b) => b.year - a.year);
    return list;
  }

  function renderDossier() {
    const card = $("#dossier-card");
    if (state.creator === "all" || !creatorMap[state.creator]) {
      card.hidden = true;
      card.innerHTML = "";
      return;
    }
    const c = creatorMap[state.creator];
    const wingObj = DATA.wings.find(w => w.id === c.wing);
    card.hidden = false;
    card.innerHTML = `
      <div>
        <div class="dos-eyebrow">${wingObj ? wingObj.name : ""} · ${c.years_country}</div>
        <div class="dos-title">${c.name_cn}<span>${c.name_en}</span></div>
        <div class="dos-tagline">${c.tagline}</div>
        <p class="dos-bio">${c.bio}</p>
        <ul class="dos-tricks" style="margin-top:12px;">
          ${c.tricks.map(tr => `<li>${tr}</li>`).join("")}
        </ul>
      </div>
      <div class="dos-right">
        <div class="dos-box"><b>ASHLEY WOOD / 3A 血统与演进</b>${c.ashley_link}</div>
        <div class="dos-box"><b>NEKOSHARK &times; MINA 实战借鉴</b>${c.mina_takeaway}</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:auto;">
          <button class="ctrl-btn" onclick="window.__openCreatorCompare('${c.id}')">把代表作送入对比台 &rarr;</button>
        </div>
      </div>`;
  }

  function renderCardHTML(w) {
    const faved = state.favs.has(w.id);
    const hasNote = (state.notes[w.id] || "").trim().length > 0;
    const medShort = w.medium.split(" ")[0];
    return `
      <div class="art-card" data-id="${w.id}">
        <div class="art-img-wrap">
          <img src="${w.thumb}" alt="${w.title}" loading="lazy">
          <div class="art-hover-bar">
            <div class="art-mini-pal">${w.palette.map(hx => `<i style="background:${hx};"></i>`).join("")}</div>
            <div class="art-quick-btns">
              <button class="mini-act ${faved ? "faved" : ""}" data-act="fav" data-id="${w.id}" title="收藏">${faved ? "♥" : "♡"}</button>
              <button class="mini-act" data-act="cmpA" data-id="${w.id}" title="设为对比左图">A</button>
              <button class="mini-act" data-act="cmpB" data-id="${w.id}" title="设为对比右图">B</button>
            </div>
          </div>
        </div>
        <div class="art-meta">
          <div class="art-creator-row">
            <span class="art-creator">${w.creator_cn}${hasNote ? " · ✎" : ""}</span>
            <span class="year-badge">${w.year}</span>
          </div>
          <div class="art-title">${w.title}</div>
          <div class="art-dims"><span>${medShort}</span><span>${w.w} &times; ${w.h}</span></div>
        </div>
      </div>`;
  }

  function renderGallery() {
    renderWingsAndFilters();
    renderDossier();
    const list = getFilteredWorks();
    state.lbFiltered = list;

    const grid = $("#masonry-grid");
    const empty = $("#empty-gallery");
    if (list.length === 0) {
      grid.innerHTML = "";
      empty.hidden = false;
    } else {
      empty.hidden = true;
      grid.innerHTML = list.map(renderCardHTML).join("");
    }

    const hasFilters = state.wing !== "all" || state.era !== "all" || state.creator !== "all" || state.tag !== "all" || state.medium !== "all" || state.orient !== "all" || state.favOnly || state.search.trim() || state.sort !== "default";
    $("#btn-reset").hidden = !hasFilters;
    const parts = [];
    if (state.wing !== "all") parts.push(DATA.wings.find(w => w.id === state.wing)?.name);
    if (state.era !== "all") parts.push(state.era);
    if (state.creator !== "all") parts.push(creatorMap[state.creator]?.name_cn);
    if (state.medium !== "all") parts.push(state.medium.split(" ")[0]);
    if (state.tag !== "all") parts.push(`#${state.tag}`);
    if (state.favOnly) parts.push("仅看收藏");
    $("#active-status").innerHTML = `<span>当前展示 <strong>${list.length}</strong> / ${DATA.works.length} 件馆藏${parts.length ? " · " + parts.join(" / ") : ""}</span><span>提示：支持按年份由早到晚排列、筛选黑胶唱片封套或直接查看「艺术史年表」</span>`;
  }

  /* VIEW 2: ART HISTORY TIMELINE */
  function renderTimeline() {
    $("#timeline-ribbon").innerHTML = DATA.history_chapters.map(ch => {
      const cnt = DATA.works.filter(w => w.era === ch.era).length;
      return `<button class="era-jump-btn" data-jump-era="${ch.era}"><span>${ch.era}</span><em>${cnt}件</em></button>`;
    }).join("");

    $("#timeline-chapters").innerHTML = DATA.history_chapters.map(ch => {
      const eraWorks = DATA.works.filter(w => w.era === ch.era).sort((a, b) => a.year - b.year);
      const is2026 = ch.era === "2020-2026";
      const trendsBlock = is2026 ? `
        <div class="trends-2026-wrap">
          <div class="trends-2026-title">2025–2026 当代全球平面设计 5 大新风潮（点击卡片直达代表作品拆解）</div>
          <div class="trends-2026-grid">
            ${DATA.trends_2026.map(tr => `
              <div class="trend-box" data-open-work="${tr.ref_id}">
                <div class="trend-code">${tr.code}</div>
                <h4>${tr.name}</h4>
                <p>${tr.desc}</p>
                <div class="trend-masters">代表：${tr.masters.join(" · ")}</div>
              </div>`).join("")}
          </div>
        </div>` : "";

      return `
        <article class="chapter-card ${is2026 ? "is-2026" : ""}" id="chap-${ch.era}">
          <div class="chap-top">
            <div>
              <div class="chap-era-code">${ch.era}</div>
              <h2 class="chap-title">${ch.title}</h2>
              <div class="chap-tech">介质与技术背景：${ch.tech}</div>
              <p class="chap-summary">${ch.summary}</p>
            </div>
            <div class="chap-right">
              <div class="ins-label" style="margin-bottom:2px;">美学突破要点</div>
              <ul class="dos-tricks">${ch.breakthroughs.map(b => `<li>${b}</li>`).join("")}</ul>
              <div class="dos-box"><b>对 NEKOSHARK &times; MINA 的时代启发</b>${ch.mina_note}</div>
              <div class="chap-creators">
                ${ch.creators.map(cid => {
                  const c = creatorMap[cid];
                  return c ? `<button class="c-pill" data-tl-creator="${c.id}">${c.name_cn} &rarr;</button>` : "";
                }).join("")}
              </div>
            </div>
          </div>

          <div class="ins-label">该时期真实馆藏时间轴（${eraWorks.length} 件，按年份由早到晚横向滑动浏览）</div>
          <div class="timeline-strip" data-era-strip="${ch.era}">
            ${eraWorks.map(w => `
              <div class="tl-item" data-tl-work="${w.id}" data-era="${ch.era}">
                <div class="tl-item-img"><img src="${w.thumb}" alt="${w.title}" loading="lazy"></div>
                <div class="tl-item-meta">
                  <div class="tl-item-top"><b>${w.year}</b><span>${w.medium.split(" ")[0]}</span></div>
                  <div class="tl-item-title">${w.creator_cn} · ${w.title}</div>
                </div>
              </div>`).join("")}
          </div>
          ${trendsBlock}
        </article>`;
    }).join("");
  }

  /* VIEW 3: LINEAGE */
  function renderLineage() {
    const classicStreams = DATA.lineage.streams.slice(0, 4);
    const stream2026 = DATA.lineage.streams[4];

    $("#lineage-streams").innerHTML = classicStreams.map(st => `
      <div class="stream-group" style="--stream-c:${st.color}" data-stream="${st.id}">
        <div class="stream-head">
          <strong>${st.title}</strong>
          <span>${st.subtitle}</span>
        </div>
        <div class="stream-nodes">
          ${st.nodes.map(cid => {
            const c = creatorMap[cid];
            return `
              <div class="lin-node" data-creator="${c.id}" data-stream="${st.id}">
                <img src="${c.rep_thumb}" alt="${c.name_cn}">
                <div class="lin-node-txt"><b>${c.name_cn}</b><span>${c.name_en} (${c.count})</span></div>
              </div>`;
          }).join("")}
        </div>
      </div>`).join("");

    const ash = creatorMap[DATA.lineage.hub];
    const ashWorks = DATA.works.filter(w => w.creator === ash.id).slice(0, 4);
    $("#lineage-hub").innerHTML = `
      <div class="hub-card" id="hub-ashley" data-creator="${ash.id}">
        <span class="hub-badge">3A HUB · 2008–2020 融汇枢纽</span>
        <h3>${ash.name_cn}</h3>
        <p>${ash.tagline}</p>
        <div class="hub-thumbs">${ashWorks.map(w => `<img src="${w.thumb}" alt="${w.title}">`).join("")}</div>
      </div>`;

    const mina = creatorMap[DATA.lineage.output];
    const minaWorks = DATA.works.filter(w => w.creator === mina.id).slice(0, 4);
    $("#lineage-out").innerHTML = `
      <div class="hub-card mina" id="hub-mina" data-creator="${mina.id}">
        <span class="hub-badge">MINA CASE · 2026 实战落地</span>
        <h3>${mina.name_cn}</h3>
        <p>${mina.tagline}</p>
        <div class="hub-thumbs">${minaWorks.map(w => `<img src="${w.thumb}" alt="${w.title}">`).join("")}</div>
      </div>
      <div class="stream-group" id="stream-2026-box" style="--stream-c:${stream2026.color}" data-stream="${stream2026.id}">
        <div class="stream-head"><strong>${stream2026.title}</strong><span>${stream2026.subtitle}</span></div>
        <div class="stream-nodes">
          ${stream2026.nodes.map(cid => {
            const c = creatorMap[cid];
            return `
              <div class="lin-node" data-creator="${c.id}" data-stream="${stream2026.id}">
                <img src="${c.rep_thumb}" alt="${c.name_cn}">
                <div class="lin-node-txt"><b>${c.name_cn}</b><span>${c.name_en} (${c.count})</span></div>
              </div>`;
          }).join("")}
        </div>
      </div>`;

    requestAnimationFrame(drawLineageCurves);
  }

  function drawLineageCurves() {
    const board = $("#lineage-board");
    const svg = $("#lineage-svg");
    if (!board || !svg || !$("#view-lineage").classList.contains("active")) return;
    const br = board.getBoundingClientRect();
    const hub = $("#hub-ashley");
    const out = $("#hub-mina");
    const s2026 = $("#stream-2026-box");
    if (!hub || !out) return;
    const hr = hub.getBoundingClientRect();
    const or = out.getBoundingClientRect();

    let paths = "";
    DATA.lineage.streams.slice(0, 4).forEach(st => {
      const grp = board.querySelector(`.stream-group[data-stream="${st.id}"]`);
      if (!grp) return;
      const gr = grp.getBoundingClientRect();
      const x1 = gr.right - br.left;
      const y1 = gr.top + gr.height * 0.5 - br.top;
      const x2 = hr.left - br.left;
      const y2 = hr.top + hr.height * 0.5 - br.top;
      const cx1 = x1 + (x2 - x1) * 0.45;
      const cx2 = x1 + (x2 - x1) * 0.55;
      paths += `<path class="lin-curve" data-stream="${st.id}" d="M ${x1} ${y1} C ${cx1} ${y1}, ${cx2} ${y2}, ${x2} ${y2}" fill="none" stroke="${st.color}" stroke-width="3" opacity="0.45"/>`;
    });

    const hx = hr.right - br.left;
    const hy = hr.top + hr.height * 0.5 - br.top;
    const ox = or.left - br.left;
    const oy = or.top + or.height * 0.5 - br.top;
    paths += `<path d="M ${hx} ${hy} C ${hx + 30} ${hy}, ${ox - 30} ${oy}, ${ox} ${oy}" fill="none" stroke="#B92622" stroke-width="3.5" stroke-dasharray="6 4"/>`;
    if (s2026) {
      const sr = s2026.getBoundingClientRect();
      const sx = sr.left - br.left;
      const sy = sr.top + sr.height * 0.5 - br.top;
      paths += `<path d="M ${hx} ${hy} C ${hx + 34} ${hy}, ${sx - 34} ${sy}, ${sx} ${sy}" fill="none" stroke="#6E2D91" stroke-width="3" stroke-dasharray="6 4" opacity="0.8"/>`;
    }
    svg.setAttribute("viewBox", `0 0 ${br.width} ${br.height}`);
    svg.innerHTML = paths;
  }

  /* VIEW 4: COMPARATOR */
  function renderComparator() {
    $("#preset-bar").innerHTML = DATA.presets.map(p => `
      <button class="preset-btn ${state.compPreset === p.id ? "active" : ""}" data-preset="${p.id}">${p.title}</button>`).join("");
    const activeP = DATA.presets.find(p => p.id === state.compPreset);
    $("#preset-desc").textContent = activeP ? activeP.desc : "自定义双图对照：可分别替换任意两张大师、唱片封套、2026 前卫或 MINA 作品，并叠加网格与黑白明度检验。";
    renderCompareSlot("#comp-slot-a", "A", state.compA);
    renderCompareSlot("#comp-slot-b", "B", state.compB);
  }

  function renderCompareSlot(sel, slotKey, workId) {
    const w = workMap[workId] || DATA.works[0];
    const c = creatorMap[w.creator];
    $(sel).innerHTML = `
      <div class="comp-slot-head">
        <div>
          <div class="eyebrow">SLOT ${slotKey} · ${c.name_cn} · ${w.year} · ${w.medium.split(" ")[0]}</div>
          <strong style="font-size:14.5px;">${w.title}</strong>
        </div>
        <div style="display:flex;gap:6px;">
          <button class="ctrl-btn" data-pick="${slotKey}">更换作品</button>
          <button class="ctrl-btn" data-inspect="${w.id}">大图拆解</button>
        </div>
      </div>
      <div class="comp-slot-stage">
        <div class="analyzer-frame ${state.compGray ? "grayscale" : ""}">
          <img src="${w.asset}" alt="${w.title}">
          <svg class="grid-svg" viewBox="0 0 120 120" preserveAspectRatio="none">${gridSvgMarkup(state.compGrid)}</svg>
        </div>
      </div>
      <div class="palette-row" style="margin-bottom:10px;">
        ${w.palette.map(hx => `<button class="swatch-btn" data-copy="${hx}"><i style="background:${hx};"></i><span>${hx}</span></button>`).join("")}
      </div>
      <ul class="trick-list">${c.tricks.slice(0, 3).map(tr => `<li>${tr}</li>`).join("")}</ul>`;
  }

  /* VIEW 5: STUDY DESK / NOTES */
  function renderNotes() {
    const savedIds = new Set([...state.favs, ...Object.keys(state.notes).filter(k => (state.notes[k] || "").trim().length > 0)]);
    const list = DATA.works.filter(w => savedIds.has(w.id));
    $("#notes-summary").innerHTML = `已收藏 <strong>${state.favs.size}</strong> 张作品 · 已写下 <strong>${Object.keys(state.notes).filter(k => (state.notes[k] || "").trim()).length}</strong> 条笔记。`;
    const grid = $("#notes-grid");
    if (list.length === 0) {
      grid.innerHTML = `<div class="empty-box"><p>还没有收藏或笔记记录。</p><button class="ctrl-btn" onclick="window.__switchView('gallery')">去展厅画廊看看 &rarr;</button></div>`;
    } else {
      state.lbFiltered = list;
      grid.innerHTML = list.map(renderCardHTML).join("");
    }
  }

  /* LIGHTBOX */
  function openLightboxById(workId, pool) {
    if (pool && pool.length) state.lbFiltered = pool;
    const idx = state.lbFiltered.findIndex(w => w.id === workId);
    if (idx === -1) {
      state.lbFiltered = DATA.works;
      state.lbIndex = Math.max(0, DATA.works.findIndex(w => w.id === workId));
    } else {
      state.lbIndex = idx;
    }
    renderLightboxContent();
    const dlg = $("#lightbox");
    if (!dlg.open) dlg.showModal();
  }

  function renderLightboxContent() {
    const w = state.lbFiltered[state.lbIndex] || DATA.works[0];
    const c = creatorMap[w.creator];
    $("#lb-pos").textContent = `${state.lbIndex + 1} / ${state.lbFiltered.length}`;
    $("#lb-img").src = w.asset;
    $("#lb-img").alt = w.title;
    $("#lb-svg").innerHTML = gridSvgMarkup(state.lbGrid);
    $("#lb-frame").classList.toggle("grayscale", state.lbGray);
    $("#lb-gray-btn").classList.toggle("active", state.lbGray);

    const isFaved = state.favs.has(w.id);
    $("#lb-fav-btn").classList.toggle("active", isFaved);
    $("#lb-fav-btn").textContent = isFaved ? "♥ 已收藏 (F)" : "♡ 收藏 (F)";

    $("#lb-creator-badge").textContent = `${c.name_cn} · ${c.name_en} · ${w.year}`;
    $("#lb-title").textContent = w.title;
    $("#lb-dims").textContent = `${w.medium} · ${w.w} × ${w.h} · ${w.source}`;
    $("#lb-palette").innerHTML = w.palette.map(hx => `<button class="swatch-btn" data-copy="${hx}"><i style="background:${hx};"></i><span>${hx}</span></button>`).join("");
    $("#lb-tricks").innerHTML = c.tricks.map(t => `<li>${t}</li>`).join("");
    $("#lb-mina-tip").innerHTML = `<strong>MINA 借鉴参考：</strong>${c.mina_takeaway}`;
    $("#lb-note-input").value = state.notes[w.id] || "";
    $("#lb-note-input").dataset.workId = w.id;

    const srcLink = $("#lb-source-link");
    if (w.page_url && w.page_url.startsWith("http")) {
      srcLink.href = w.page_url;
      srcLink.style.visibility = "visible";
    } else {
      srcLink.removeAttribute("href");
      srcLink.style.visibility = "hidden";
    }
    $("#lb-open-img").href = w.asset;
  }

  function openPicker(slotKey) {
    state.pickerTarget = slotKey;
    $("#picker-title").textContent = `选择作品替换对比槽 [${slotKey}]`;
    $("#picker-search").value = "";
    renderPickerGrid("");
    $("#picker-modal").showModal();
  }
  function renderPickerGrid(q) {
    const qq = q.trim().toLowerCase();
    const list = qq ? DATA.works.filter(w =>
      w.title.toLowerCase().includes(qq) || w.creator_cn.toLowerCase().includes(qq) ||
      w.creator_en.toLowerCase().includes(qq) || w.medium.toLowerCase().includes(qq) || String(w.year).includes(qq)
    ) : DATA.works;
    $("#picker-grid").innerHTML = list.map(w => `
      <button class="pick-item" data-pick-id="${w.id}">
        <img src="${w.thumb}" alt="${w.title}" loading="lazy">
        <b>${w.creator_cn} · ${w.year}</b>
        <span>${w.title}</span>
      </button>`).join("");
  }

  function switchView(v) {
    state.view = v;
    $$(".tab-btn").forEach(b => b.classList.toggle("active", b.dataset.view === v));
    $$(".view").forEach(sec => sec.classList.toggle("active", sec.id === `view-${v}`));
    if (v === "gallery") renderGallery();
    else if (v === "timeline") renderTimeline();
    else if (v === "lineage") renderLineage();
    else if (v === "compare") renderComparator();
    else if (v === "notes") renderNotes();
  }

  window.__switchView = switchView;
  window.__openCreatorCompare = cid => {
    const rep = DATA.works.find(w => w.creator === cid);
    if (rep) {
      state.compA = rep.id;
      if (!state.compB || state.compB === rep.id) state.compB = "mina-study_03";
      state.compPreset = null;
      switchView("compare");
    }
  };

  function bindEvents() {
    $("#brand-home").addEventListener("click", () => {
      state.wing = "all"; state.era = "all"; state.creator = "all"; state.tag = "all"; state.medium = "all"; state.orient = "all"; state.sort = "default"; state.favOnly = false; state.search = "";
      $("#search-input").value = ""; $("#medium-select").value = "all"; $("#orient-select").value = "all"; $("#sort-select").value = "default";
      $("#btn-fav-only").classList.remove("active");
      switchView("gallery");
    });

    $$(".tab-btn").forEach(b => b.addEventListener("click", () => switchView(b.dataset.view)));
    $("#theme-toggle").addEventListener("click", () => applyTheme(state.theme === "dark" ? "light" : "dark"));

    $("#wing-list").addEventListener("click", e => {
      const btn = e.target.closest(".wing-btn");
      if (!btn) return;
      state.wing = btn.dataset.wing;
      state.creator = "all";
      renderGallery();
    });

    $("#era-pills").addEventListener("click", e => {
      const btn = e.target.closest("[data-era]");
      if (!btn) return;
      state.era = state.era === btn.dataset.era ? "all" : btn.dataset.era;
      renderGallery();
    });

    $("#creator-pills").addEventListener("click", e => {
      const btn = e.target.closest(".c-pill");
      if (!btn) return;
      const cid = btn.dataset.creator;
      state.creator = state.creator === cid ? "all" : cid;
      renderGallery();
    });

    $("#tag-pills").addEventListener("click", e => {
      const btn = e.target.closest("[data-tag]");
      if (!btn) return;
      state.tag = state.tag === btn.dataset.tag ? "all" : btn.dataset.tag;
      renderGallery();
    });

    $("#search-input").addEventListener("input", e => { state.search = e.target.value; renderGallery(); });
    $("#medium-select").addEventListener("change", e => { state.medium = e.target.value; renderGallery(); });
    $("#orient-select").addEventListener("change", e => { state.orient = e.target.value; renderGallery(); });
    $("#sort-select").addEventListener("change", e => { state.sort = e.target.value; renderGallery(); });
    $("#size-slider").addEventListener("input", e => document.documentElement.style.setProperty("--tile-w", e.target.value + "px"));

    $("#btn-fav-only").addEventListener("click", () => {
      state.favOnly = !state.favOnly;
      $("#btn-fav-only").classList.toggle("active", state.favOnly);
      renderGallery();
    });
    $("#btn-shuffle").addEventListener("click", () => {
      const arr = [...DATA.works];
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      state.worksOrder = arr; state.sort = "default"; $("#sort-select").value = "default";
      renderGallery(); showToast("已随机重排当前图集");
    });

    const resetAll = () => {
      state.wing = "all"; state.era = "all"; state.creator = "all"; state.tag = "all"; state.medium = "all"; state.orient = "all"; state.sort = "default"; state.favOnly = false; state.search = ""; state.worksOrder = null;
      $("#search-input").value = ""; $("#medium-select").value = "all"; $("#orient-select").value = "all"; $("#sort-select").value = "default";
      $("#btn-fav-only").classList.remove("active");
      renderGallery();
    };
    $("#btn-reset").addEventListener("click", resetAll);
    $("#btn-empty-reset").addEventListener("click", resetAll);

    // Timeline events
    $("#timeline-ribbon").addEventListener("click", e => {
      const btn = e.target.closest("[data-jump-era]");
      if (!btn) return;
      $$(".era-jump-btn").forEach(b => b.classList.toggle("active", b === btn));
      const target = document.getElementById("chap-" + btn.dataset.jumpEra);
      if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    $("#timeline-chapters").addEventListener("click", e => {
      const cbtn = e.target.closest("[data-tl-creator]");
      if (cbtn) {
        state.wing = "all"; state.era = "all"; state.creator = cbtn.dataset.tlCreator;
        switchView("gallery");
        return;
      }
      const trBox = e.target.closest("[data-open-work]");
      if (trBox) {
        openLightboxById(trBox.dataset.openWork, DATA.works);
        return;
      }
      const item = e.target.closest("[data-tl-work]");
      if (item) {
        const eraPool = DATA.works.filter(w => w.era === item.dataset.era).sort((a, b) => a.year - b.year);
        openLightboxById(item.dataset.tlWork, eraPool);
      }
    });

    const handleCardClick = e => {
      const actBtn = e.target.closest(".mini-act");
      if (actBtn) {
        e.stopPropagation();
        const id = actBtn.dataset.id, act = actBtn.dataset.act;
        if (act === "fav") {
          if (state.favs.has(id)) state.favs.delete(id); else state.favs.add(id);
          saveFavs();
          if (state.view === "notes") renderNotes(); else renderGallery();
        } else if (act === "cmpA") { state.compA = id; state.compPreset = null; showToast("已设为对比左图 [A]"); }
        else if (act === "cmpB") { state.compB = id; state.compPreset = null; showToast("已设为对比右图 [B]"); }
        return;
      }
      const card = e.target.closest(".art-card");
      if (card) openLightboxById(card.dataset.id, state.lbFiltered);
    };
    $("#masonry-grid").addEventListener("click", handleCardClick);
    $("#notes-grid").addEventListener("click", handleCardClick);

    $("#lineage-board").addEventListener("click", e => {
      const node = e.target.closest("[data-creator]");
      if (!node) return;
      state.wing = "all"; state.era = "all"; state.creator = node.dataset.creator;
      switchView("gallery");
    });
    $("#lineage-board").addEventListener("mouseover", e => {
      const node = e.target.closest(".lin-node[data-stream]");
      $$(".lin-curve").forEach(p => {
        if (!node) p.setAttribute("opacity", "0.45");
        else p.setAttribute("opacity", p.dataset.stream === node.dataset.stream ? "1" : "0.14");
      });
    });
    window.addEventListener("resize", () => requestAnimationFrame(drawLineageCurves));

    $("#preset-bar").addEventListener("click", e => {
      const btn = e.target.closest(".preset-btn");
      if (!btn) return;
      const p = DATA.presets.find(x => x.id === btn.dataset.preset);
      if (!p) return;
      state.compPreset = p.id; state.compA = p.left; state.compB = p.right;
      renderComparator();
    });
    $("#comp-grid-group").addEventListener("click", e => {
      const btn = e.target.closest(".seg");
      if (!btn) return;
      state.compGrid = btn.dataset.grid;
      $$("#comp-grid-group .seg").forEach(s => s.classList.toggle("active", s === btn));
      renderComparator();
    });
    $("#comp-gray-btn").addEventListener("click", () => {
      state.compGray = !state.compGray;
      $("#comp-gray-btn").classList.toggle("active", state.compGray);
      renderComparator();
    });
    $("#comp-swap-btn").addEventListener("click", () => {
      [state.compA, state.compB] = [state.compB, state.compA];
      state.compPreset = null;
      renderComparator();
    });
    $("#view-compare").addEventListener("click", e => {
      const pk = e.target.closest("[data-pick]");
      if (pk) return openPicker(pk.dataset.pick);
      const ins = e.target.closest("[data-inspect]");
      if (ins) return openLightboxById(ins.dataset.inspect, DATA.works);
      const sw = e.target.closest("[data-copy]");
      if (sw) copyHex(sw.dataset.copy);
    });

    $("#picker-close").addEventListener("click", () => $("#picker-modal").close());
    $("#picker-search").addEventListener("input", e => renderPickerGrid(e.target.value));
    $("#picker-grid").addEventListener("click", e => {
      const item = e.target.closest("[data-pick-id]");
      if (!item) return;
      if (state.pickerTarget === "A") state.compA = item.dataset.pickId;
      else state.compB = item.dataset.pickId;
      state.compPreset = null;
      $("#picker-modal").close();
      renderComparator();
    });

    $("#lb-close").addEventListener("click", () => $("#lightbox").close());
    $("#lb-prev").addEventListener("click", () => { state.lbIndex = (state.lbIndex - 1 + state.lbFiltered.length) % state.lbFiltered.length; renderLightboxContent(); });
    $("#lb-next").addEventListener("click", () => { state.lbIndex = (state.lbIndex + 1) % state.lbFiltered.length; renderLightboxContent(); });
    $("#lb-grid-group").addEventListener("click", e => {
      const btn = e.target.closest(".seg");
      if (!btn) return;
      state.lbGrid = btn.dataset.grid;
      $$("#lb-grid-group .seg").forEach(s => s.classList.toggle("active", s === btn));
      $("#lb-svg").innerHTML = gridSvgMarkup(state.lbGrid);
    });
    $("#lb-gray-btn").addEventListener("click", () => {
      state.lbGray = !state.lbGray;
      $("#lb-frame").classList.toggle("grayscale", state.lbGray);
      $("#lb-gray-btn").classList.toggle("active", state.lbGray);
    });
    $("#lb-fav-btn").addEventListener("click", () => {
      const w = state.lbFiltered[state.lbIndex];
      if (!w) return;
      if (state.favs.has(w.id)) state.favs.delete(w.id); else state.favs.add(w.id);
      saveFavs(); renderLightboxContent();
      if (state.view === "gallery") renderGallery();
      if (state.view === "notes") renderNotes();
    });
    $("#lb-set-a").addEventListener("click", () => { const w = state.lbFiltered[state.lbIndex]; state.compA = w.id; state.compPreset = null; showToast("已设为对比左图 [A]"); });
    $("#lb-set-b").addEventListener("click", () => { const w = state.lbFiltered[state.lbIndex]; state.compB = w.id; state.compPreset = null; showToast("已设为对比右图 [B]"); });
    $("#lb-filter-creator").addEventListener("click", () => {
      const w = state.lbFiltered[state.lbIndex];
      $("#lightbox").close();
      state.wing = "all"; state.era = "all"; state.creator = w.creator;
      switchView("gallery");
    });
    $("#lb-palette").addEventListener("click", e => { const sw = e.target.closest("[data-copy]"); if (sw) copyHex(sw.dataset.copy); });
    $("#lb-note-input").addEventListener("input", e => {
      const wid = e.target.dataset.workId;
      if (!wid) return;
      state.notes[wid] = e.target.value; saveNotes();
    });

    $("#btn-export-notes").addEventListener("click", () => {
      const blob = new Blob([JSON.stringify({ favs: [...state.favs], notes: state.notes }, null, 2)], { type: "application/json" });
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "国际平面审美学习笔记_备份.json"; a.click();
    });
    $("#btn-import-notes").addEventListener("click", () => $("#import-notes-file").click());
    $("#import-notes-file").addEventListener("change", e => {
      const file = e.target.files[0]; if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const obj = JSON.parse(reader.result);
          if (Array.isArray(obj.favs)) obj.favs.forEach(x => state.favs.add(x));
          if (obj.notes && typeof obj.notes === "object") Object.assign(state.notes, obj.notes);
          saveFavs(); saveNotes(); renderNotes(); showToast("已成功导入收藏与笔记");
        } catch { showToast("导入失败：JSON 格式无效"); }
      };
      reader.readAsText(file);
    });

    document.addEventListener("keydown", e => {
      if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)) {
        if (e.key === "Escape") document.activeElement.blur();
        return;
      }
      if (e.key === "/") { e.preventDefault(); switchView("gallery"); $("#search-input").focus(); }
      if (e.key.toLowerCase() === "t") applyTheme(state.theme === "dark" ? "light" : "dark");
      if ($("#lightbox").open) {
        if (e.key === "ArrowLeft") $("#lb-prev").click();
        else if (e.key === "ArrowRight") $("#lb-next").click();
        else if (e.key.toLowerCase() === "b") $("#lb-gray-btn").click();
        else if (e.key.toLowerCase() === "f") $("#lb-fav-btn").click();
        else if (e.key.toLowerCase() === "g") {
          const modes = ["none", "thirds", "swiss", "diag"];
          const next = modes[(modes.indexOf(state.lbGrid) + 1) % modes.length];
          state.lbGrid = next;
          $$("#lb-grid-group .seg").forEach(s => s.classList.toggle("active", s.dataset.grid === next));
          $("#lb-svg").innerHTML = gridSvgMarkup(next);
        }
      }
    });
  }

  function copyHex(hx) {
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(hx).catch(() => {});
    showToast(`已复制色号 ${hx}`);
  }

  function applyHashRoute() {
    const hash = location.hash.replace(/^#/, "");
    if (!hash) return false;
    const params = new URLSearchParams(hash);
    if (params.get("dark") === "1") applyTheme("dark");
    if (params.get("wing")) state.wing = params.get("wing");
    if (params.get("era")) state.era = params.get("era");
    if (params.get("creator")) state.creator = params.get("creator");
    if (params.get("medium")) { state.medium = params.get("medium"); $("#medium-select").value = state.medium; }
    if (params.get("sort")) { state.sort = params.get("sort"); $("#sort-select").value = state.sort; }
    if (params.get("grid")) { state.lbGrid = params.get("grid"); state.compGrid = params.get("grid"); }
    if (params.get("gray") === "1") { state.lbGray = true; state.compGray = true; }
    const v = params.get("view") || "gallery";
    switchView(v);
    if (v === "timeline" && params.get("chap")) {
      const chapId = "chap-" + params.get("chap");
      requestAnimationFrame(() => {
        const el = document.getElementById(chapId);
        if (el) el.scrollIntoView({ behavior: "instant", block: "start" });
      });
    }
    if (v === "compare") {
      $$("#comp-grid-group .seg").forEach(s => s.classList.toggle("active", s.dataset.grid === state.compGrid));
      $("#comp-gray-btn").classList.toggle("active", state.compGray);
    }
    const openId = params.get("open");
    if (openId && workMap[openId]) {
      openLightboxById(openId, DATA.works);
      $$("#lb-grid-group .seg").forEach(s => s.classList.toggle("active", s.dataset.grid === state.lbGrid));
    }
    return true;
  }

  $("#tab-count-works").textContent = DATA.works.length;
  populateMediumSelect();
  applyTheme(state.theme);
  updateSavedCounter();
  bindEvents();
  window.addEventListener("hashchange", applyHashRoute);
  if (!applyHashRoute()) switchView("gallery");
})();
