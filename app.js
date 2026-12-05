/* Nyxuri Logo Vote — 前端逻辑（无后端，localStorage 存票） */
"use strict";

const PER_PAGE = 48;
const LS_KEY = "nyxuri-logo-vote";

const manifest = window.MANIFEST || [];
const total = manifest.length;
const pages = Math.ceil(total / PER_PAGE);

let state = load();
let page = 1;
let view = "vote";

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(LS_KEY));
    if (s && s.counts && s.mine) return s;
  } catch (e) { /* 损坏则重置 */ }
  return { counts: {}, mine: {} };
}

function save() {
  localStorage.setItem(LS_KEY, JSON.stringify(state));
  renderStats();
}

function totalVotes() {
  return Object.values(state.counts).reduce((a, b) => a + b, 0);
}

function renderStats() {
  document.getElementById("stats").innerHTML =
    `共 <b>${total}</b> 件候选 · 本机已投 <b>${Object.keys(state.mine).length}</b> 票 / 计 <b>${totalVotes()}</b> 人次`;
}

function pad3(n) { return String(n).padStart(3, "0"); }

/* ---------- 投票视图 ---------- */
function renderGrid() {
  const start = (page - 1) * PER_PAGE;
  const slice = manifest.slice(start, start + PER_PAGE);
  const grid = document.getElementById("grid");
  grid.innerHTML = "";
  for (const item of slice) {
    const voted = !!state.mine[item.n];
    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML =
      `<div class="art"><img loading="lazy" src="logos/${pad3(item.n)}.svg" alt="logo ${pad3(item.n)}"></div>` +
      `<div class="meta">` +
        `<div><div class="num">№ ${pad3(item.n)}</div>` +
        `<div class="title" title="${escapeAttr(item.title)}">${escapeHtml(item.title || item.slug)}</div></div>` +
        `<button class="vote-btn${voted ? " voted" : ""}" type="button" data-n="${item.n}">` +
        `${voted ? "已投" : "投票"}</button>` +
      `</div>`;
    grid.appendChild(card);
  }
  grid.querySelectorAll(".vote-btn").forEach(btn => {
    btn.addEventListener("click", () => toggleVote(Number(btn.dataset.n)));
  });
  renderPager();
}

function toggleVote(n) {
  if (state.mine[n]) {
    delete state.mine[n];
    state.counts[n] = Math.max(0, (state.counts[n] || 1) - 1);
    if (state.counts[n] === 0) delete state.counts[n];
  } else {
    state.mine[n] = 1;
    state.counts[n] = (state.counts[n] || 0) + 1;
  }
  save();
  renderGrid();
}

/* ---------- 分页 ---------- */
function renderPager() {
  const pager = document.getElementById("pager");
  pager.innerHTML = "";
  const mk = (label, target, opts = {}) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
    if (opts.disabled) b.disabled = true;
    if (opts.cur) b.classList.add("cur");
    if (!opts.disabled && !opts.cur) b.addEventListener("click", () => gotoPage(target));
    pager.appendChild(b);
  };
  const mkGap = () => {
    const s = document.createElement("span");
    s.className = "gap"; s.textContent = "…";
    pager.appendChild(s);
  };

  mk("«", page - 1, { disabled: page === 1 });
  const win = new Set([1, pages, page - 1, page, page + 1]);
  let last = 0;
  for (let p = 1; p <= pages; p++) {
    if (!win.has(p)) continue;
    if (last && p - last > 1) mkGap();
    mk(String(p), p, { cur: p === page });
    last = p;
  }
  mk("»", page + 1, { disabled: page === pages });
}

function gotoPage(p) {
  page = Math.min(pages, Math.max(1, p));
  renderGrid();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

/* ---------- 结果视图 ---------- */
function renderResults() {
  const list = document.getElementById("results");
  const rows = manifest
    .map(it => ({ ...it, count: state.counts[it.n] || 0 }))
    .filter(r => r.count > 0)
    .sort((a, b) => b.count - a.count || a.n - b.n)
    .slice(0, 200);
  list.innerHTML = "";
  if (!rows.length) {
    list.innerHTML = '<li class="empty">还没有投票。回到「投票」页选几个吧。</li>';
    return;
  }
  const max = rows[0].count;
  rows.forEach((r, i) => {
    const li = document.createElement("li");
    li.innerHTML =
      `<span class="rank">${i + 1}</span>` +
      `<span class="rnum">№ ${pad3(r.n)}</span>` +
      `<span class="rtitle" title="${escapeAttr(r.title)}">${escapeHtml(r.title || r.slug)}</span>` +
      `<span class="bar-wrap"><span class="bar" style="width:${Math.round(r.count / max * 100)}%"></span></span>` +
      `<span class="count">${r.count}</span>`;
    list.appendChild(li);
  });
}

/* ---------- 工具 ---------- */
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function escapeAttr(s) { return escapeHtml(s); }

function switchView(v) {
  view = v;
  document.getElementById("view-vote").hidden = v !== "vote";
  document.getElementById("view-result").hidden = v !== "result";
  document.getElementById("tab-vote").classList.toggle("active", v === "vote");
  document.getElementById("tab-result").classList.toggle("active", v === "result");
  if (v === "result") renderResults();
}

document.getElementById("tab-vote").addEventListener("click", () => switchView("vote"));
document.getElementById("tab-result").addEventListener("click", () => switchView("result"));

document.getElementById("btn-export").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify({
    exported_at: new Date().toISOString(),
    total_votes: totalVotes(),
    votes: state.counts,
    mine: Object.keys(state.mine).map(Number),
  }, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "nyxuri-logo-votes.json";
  a.click();
  URL.revokeObjectURL(a.href);
});

document.getElementById("btn-clear").addEventListener("click", () => {
  if (confirm("确定清空本机的全部投票记录？")) {
    state = { counts: {}, mine: {} };
    save();
    renderGrid();
    renderResults();
  }
});

document.addEventListener("keydown", e => {
  if (view !== "vote") return;
  if (e.key === "ArrowLeft") gotoPage(page - 1);
  if (e.key === "ArrowRight") gotoPage(page + 1);
});

renderStats();
renderGrid();