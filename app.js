const CATEGORIES = {
  furniture: { label: "مبلمان و دکور", icon: '<path d="M4 11V8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3M3 12h18v5H3zM6 17v2M18 17v2"/>' },
  weapons: { label: "سلاح‌ها", icon: '<path d="M14 4l6 6-4 1 2 5-3 1-2-4-5 4-2-2 5-5-2-4z"/>' },
  mobs: { label: "موجودات", icon: '<circle cx="12" cy="13" r="6"/><path d="M9 10l-2-4M15 10l2-4M9.5 13h.01M14.5 13h.01M10 16c1.2.8 2.8.8 4 0"/>' },
  vehicles: { label: "وسایل نقلیه", icon: '<path d="M3 14l1.5-5h11l2 5h2.5v4h-2M5.5 18h9M6 14h10"/><circle cx="7" cy="18" r="1.6"/><circle cx="16" cy="18" r="1.6"/>' },
  survival: { label: "بقا و سرگرمی", icon: '<path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z"/><path d="M9 12l2 2 4-4"/>' },
  shaders: { label: "شیدر و تکسچر", icon: '<path d="M12 3l2.5 5.5L20 11l-5.5 2.5L12 19l-2.5-5.5L4 11l5.5-2.5z"/>' }
};

function buildAddons() {
  const raw = window.LITECRAFT_RAW_ADDONS || [];
  return raw.map((a) => ({ ...a, gallery: [a.image, "assets/thumb-4.svg", "assets/thumb-2.svg"] }));
}

const ADDONS = buildAddons();
const NEWS = [
  { title: "ادان مبلمان و دکور خانه به‌روزرسانی شد", date: "۲۸ آذر ۱۴۰۵", image: "assets/thumb-1.svg", id: 1 },
  { title: "شیدر واقع‌گرای آب و جنگل نسخه جدید گرفت", date: "۲۴ آذر ۱۴۰۵", image: "assets/thumb-2.svg", id: 2 },
  { title: "ادان اژدهای اندر با انیمیشن جدید منتشر شد", date: "۲۰ آذر ۱۴۰۵", image: "assets/thumb-3.svg", id: 3 }
];

const STORAGE = {
  saved: "litecraft-saved",
  ratings: "litecraft-ratings",
  comments: "litecraft-comments",
  counts: "litecraft-counts",
  history: "litecraft-history",
  theme: "litecraft-theme"
};

function load(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* ignore */ }
}

/* Admin changes saved in this browser (used when GitHub publish is not set) */
function applyAdminChanges() {
  const deleted = load("litecraft-admin-deleted", []);
  const overrides = load("litecraft-admin-addons", []);
  if (!deleted.length && !overrides.length) return;
  const map = new Map(ADDONS.filter((a) => !deleted.includes(a.id)).map((a) => [a.id, a]));
  overrides.forEach((o) => {
    if (deleted.includes(o.id)) return;
    const base = map.get(o.id) || {};
    map.set(o.id, { ...base, ...o, gallery: [o.image || base.image, "assets/thumb-4.svg", "assets/thumb-2.svg"] });
  });
  ADDONS.length = 0;
  ADDONS.push(...map.values());
}

const state = {
  query: "",
  category: "all",
  version: "all",
  sort: "newest",
  saved: new Set(load(STORAGE.saved, [])),
  ratings: load(STORAGE.ratings, {}),
  comments: load(STORAGE.comments, {}),
  counts: load(STORAGE.counts, {}),
  history: load(STORAGE.history, [])
};

const $ = (sel, root = document) => root.querySelector(sel);

function esc(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function getDownloads(item) {
  return item.downloads + (state.counts[item.id] || 0);
}

function getRating(item) {
  return state.ratings[item.id] || item.rating;
}

function bookmarked(item) {
  return state.saved.has(item.id);
}

function saveToStorage() {
  save(STORAGE.saved, [...state.saved]);
}

let toastTimer;
function toast(message) {
  const el = $("#toast");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
}

function bookmarkSvg() {
  return '<svg viewBox="0 0 24 24"><path d="M6 4h12v17l-6-4-6 4z"/></svg>';
}

/* ---------- Cards ---------- */

function cardMarkup(item) {
  return `
    <article class="card">
      <div class="card-media" data-open="${item.id}">
        <img src="${item.image}" width="800" height="450" alt="${esc(item.title)}" decoding="async">
        <span class="card-cat">${CATEGORIES[item.category].label}</span>
        <div class="card-tags">
          ${item.tags.map((t, i) => `<span class="tag ${i === 0 ? "" : "soft"}">${esc(t)}</span>`).join("")}
        </div>
      </div>
      <div class="card-body">
        <h3 class="card-title" data-open="${item.id}">${esc(item.title)}</h3>
        <div class="card-meta">
          <span class="rating">★ ${getRating(item).toFixed(1)}</span>
          <span class="dot">•</span>
          <span>${getDownloads(item).toLocaleString("fa-IR")} دانلود</span>
          <span class="dot">•</span>
          <span>${esc(item.author)}</span>
        </div>
        <div class="card-cta">
          <button type="button" class="cta-btn" data-open="${item.id}">مشاهده و دانلود</button>
          <button type="button" class="save-btn ${bookmarked(item) ? "saved" : ""}" data-save="${item.id}" aria-label="ذخیره ${esc(item.title)}" title="ذخیره">
            ${bookmarkSvg()}
          </button>
        </div>
      </div>
    </article>`;
}

function rowItemMarkup(item) {
  return `
    <article class="row-item">
      <div class="row-media" data-open="${item.id}">
        <img src="${item.image}" width="160" height="100" alt="${esc(item.title)}" decoding="async">
      </div>
      <div class="row-body">
        <h3 class="row-title" data-open="${item.id}">${esc(item.title)}</h3>
        <div class="card-meta">
          <span class="rating">★ ${getRating(item).toFixed(1)}</span>
          <span class="dot">•</span>
          <span>${getDownloads(item).toLocaleString("fa-IR")} دانلود</span>
          <span class="dot">•</span>
          <span>${CATEGORIES[item.category].label}</span>
        </div>
      </div>
      <button type="button" class="save-btn ${bookmarked(item) ? "saved" : ""}" data-save="${item.id}" aria-label="ذخیره ${esc(item.title)}" title="ذخیره">
        ${bookmarkSvg()}
      </button>
    </article>`;
}

function filteredAddons() {
  const q = state.query.trim();
  let list = ADDONS.filter((a) => {
    const matchCategory = state.category === "all" || a.category === state.category;
    const matchVersion = state.version === "all" || a.versions.includes(state.version);
    const matchQuery = !q || (a.title + " " + a.author + " " + a.tags.join(" ")).includes(q);
    return matchCategory && matchVersion && matchQuery;
  });

  const sorters = {
    newest: (a, b) => b.id - a.id,
    popular: (a, b) => b.rating - a.rating,
    downloads: (a, b) => getDownloads(b) - getDownloads(a),
    rating: (a, b) => getRating(b) - getRating(a)
  };
  return list.sort(sorters[state.sort] || sorters.newest);
}

function renderCards() {
  const items = filteredAddons();
  $("#cards").innerHTML = items.map(cardMarkup).join("");
  $("#emptyState").hidden = items.length > 0;
  $("#resultCount").textContent = `${items.length.toLocaleString("fa-IR")} ادان`;
}

function renderFeatured() {
  const item = ADDONS.find((a) => a.featured) || ADDONS[0];
  $("#featured").innerHTML = `
    <div class="featured-media" data-open="${item.id}">
      <img src="${item.image}" width="800" height="450" alt="${esc(item.title)}" decoding="async">
      <span class="featured-badge">ادان ویژه</span>
    </div>
    <div class="featured-body">
      <h3>${esc(item.title)}</h3>
      <p>${esc(item.desc)}</p>
      <div class="featured-meta">
        <span>★ ${getRating(item).toFixed(1)}</span>
        <span>${getDownloads(item).toLocaleString("fa-IR")} دانلود</span>
        <span>${esc(item.size)}</span>
        <span>${esc(item.format)}</span>
      </div>
      <div class="featured-actions">
        <button type="button" class="btn btn-primary" data-download="${item.id}">دانلود مستقیم</button>
        <button type="button" class="btn btn-ghost" data-open="${item.id}">جزئیات ادان</button>
      </div>
    </div>`;
}

function renderCategories() {
  $("#catGrid").innerHTML = Object.entries(CATEGORIES).map(([key, c]) => {
    const count = ADDONS.filter((a) => a.category === key).length;
    return `
      <button type="button" class="cat-card" data-category="${key}">
        <span class="cat-icon"><svg viewBox="0 0 24 24">${c.icon}</svg></span>
        <strong>${c.label}</strong>
        <small>${count.toLocaleString("fa-IR")} ادان</small>
      </button>`;
  }).join("");
}

function renderRows() {
  const byRating = [...ADDONS].sort((a, b) => getRating(b) - getRating(a)).slice(0, 3);
  const byDownloads = [...ADDONS].sort((a, b) => getDownloads(b) - getDownloads(a)).slice(0, 3);
  const suggested = ADDONS.filter((a) => a.suggested).slice(0, 3);

  $("#popularCards").innerHTML = byRating.map(rowItemMarkup).join("");
  $("#viewedCards").innerHTML = byDownloads.map(rowItemMarkup).join("");
  $("#suggestedCards").innerHTML = suggested.map(rowItemMarkup).join("");
}

function renderSaved() {
  const items = ADDONS.filter((a) => state.saved.has(a.id));
  $("#savedList").innerHTML = items.map(cardMarkup).join("");
  $("#savedEmpty").hidden = items.length > 0;
}

function renderHistory() {
  $("#historyEmpty").hidden = state.history.length > 0;
  $("#historyList").innerHTML = state.history.slice(0, 8).map((h) => {
    const item = ADDONS.find((a) => a.id === h.id);
    if (!item) return "";
    return `
      <div class="news-item" data-open="${item.id}">
        <img class="news-thumb" src="${item.image}" width="800" height="450" alt="${esc(item.title)}">
        <div class="news-content">
          <strong>${esc(item.title)}</strong>
          <time>${esc(h.date)} • ${esc(item.format)} • ${esc(item.size)}</time>
        </div>
        <span class="news-arrow">←</span>
      </div>`;
  }).join("");
}

function renderUpdates() {
  $("#updatesList").innerHTML = NEWS.map((n) => `
    <div class="news-item" data-open="${n.id}">
      <img class="news-thumb" src="${n.image}" width="800" height="450" alt="${esc(n.title)}">
      <div class="news-content">
        <strong>${esc(n.title)}</strong>
        <time>${esc(n.date)}</time>
      </div>
      <span class="news-arrow">←</span>
    </div>`).join("");

  $("#tickerTrack").innerHTML = `<a href="#updates" data-open="${NEWS[0].id}">${esc(NEWS[0].title)}</a>`;
}

/* ---------- Filters ---------- */

function fillSelects() {
  const catSelect = $("#filterCategory");
  Object.entries(CATEGORIES).forEach(([key, c]) => {
    catSelect.insertAdjacentHTML("beforeend", `<option value="${key}">${c.label}</option>`);
  });

  const versions = [...new Set(ADDONS.flatMap((a) => a.versions))].sort().reverse();
  const verSelect = $("#filterVersion");
  versions.forEach((v) => verSelect.insertAdjacentHTML("beforeend", `<option value="${v}">${v}</option>`));
}

function resetFilters() {
  state.query = "";
  state.category = "all";
  state.version = "all";
  state.sort = "newest";
  $("#filterSearch").value = "";
  $("#filterCategory").value = "all";
  $("#filterVersion").value = "all";
  $("#filterSort").value = "newest";
  $("#searchInput").value = "";
  renderCards();
}

function applyCategory(key) {
  resetFilters();
  state.category = key;
  $("#filterCategory").value = key;
  renderCards();
  $("#list").scrollIntoView();
}

function applySort(sort) {
  resetFilters();
  state.sort = sort;
  $("#filterSort").value = sort;
  renderCards();
  $("#list").scrollIntoView();
}

/* ---------- Detail modal ---------- */

let modalItem = null;

function starsMarkup(item) {
  const rating = getRating(item);
  const full = Math.round(rating);
  let html = '<span class="stars">';
  for (let i = 1; i <= 5; i++) {
    html += `<button type="button" class="star-btn ${i <= full ? "on" : ""}" data-rate="${i}" aria-label="${i} ستاره">★</button>`;
  }
  return html + "</span>";
}

function commentsMarkup(item) {
  const list = state.comments[item.id] || [];
  if (!list.length) return '<p class="detail-desc">هنوز دیدگاهی ثبت نشده. اولین نفر باش.</p>';
  return list.map((c) => `
    <div class="comment">
      <strong>${esc(c.name)}</strong>
      <p>${esc(c.text)}</p>
      <time>${esc(c.date)}</time>
    </div>`).join("");
}

function openDetail(id) {
  const item = ADDONS.find((a) => a.id === id);
  if (!item) return;
  modalItem = item;

  $("#modalImg").src = item.image;
  $("#modalImg").alt = item.title;

  const similar = ADDONS.filter((a) => a.category === item.category && a.id !== item.id).slice(0, 3);
  const similarHtml = similar.length
    ? similar.map((s) => `
        <button type="button" class="similar-card" data-open="${s.id}">
          <img src="${s.image}" width="800" height="450" alt="${esc(s.title)}">
          <span>${esc(s.title)}</span>
        </button>`).join("")
    : `<p class="detail-desc">ادان مشابهی وجود ندارد.</p>`;

  const userRating = state.ratings[item.id];

  $("#modalContent").innerHTML = `
    <div class="detail-tags">
      <span class="tag">${CATEGORIES[item.category].label}</span>
      ${item.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join("")}
    </div>
    <h3 class="detail-title" id="modalTitle">${esc(item.title)}</h3>
    <div class="detail-meta">
      <span>سازنده: ${esc(item.author)}</span>
      <span>انتشار: ${esc(item.published)}</span>
      <span>آخرین آپدیت: ${esc(item.updated)}</span>
    </div>
    <p class="detail-desc">${esc(item.desc)}</p>

    <div class="specs">
      <div class="spec"><small>حجم فایل</small><strong>${esc(item.size)}</strong></div>
      <div class="spec"><small>فرمت</small><strong>${esc(item.format)}</strong></div>
      <div class="spec"><small>نسخه‌های پشتیبانی‌شده</small><strong>${esc(item.versions.join("، "))}</strong></div>
      <div class="spec"><small>تعداد دانلود</small><strong>${getDownloads(item).toLocaleString("fa-IR")}</strong></div>
    </div>

    <div class="detail-actions">
      <button type="button" class="btn btn-primary" data-download="${item.id}">دانلود ادان</button>
      <button type="button" class="save-btn ${bookmarked(item) ? "saved" : ""}" data-save="${item.id}" aria-label="ذخیره" title="ذخیره">${bookmarkSvg()}</button>
      <a class="btn btn-ghost" href="${esc(item.videoUrl || "http://LiteCraft.ir/video/" + item.id)}" target="_blank" rel="noopener">ویدئوی معرفی</a>
    </div>

    <div class="detail-section">
      <h4>تصاویر محیط بازی</h4>
      <div class="gallery">
        ${item.gallery.map((g) => `<img src="${g}" width="800" height="450" alt="تصویر ${esc(item.title)}">`).join("")}
      </div>
    </div>

    <div class="detail-section">
      <h4>راهنمای نصب</h4>
      <ol class="steps">
        <li>فایل ${esc(item.format)} را دانلود کن.</li>
        <li>فایل را باز کن تا به ماینکرفت اضافه شود.</li>
        <li>در تنظیمات جهان، بخش Resource Packs یا Behavior Packs را فعال کن.</li>
        <li>جهان را باز کن و از ادان استفاده کن.</li>
      </ol>
    </div>

    <div class="detail-section">
      <h4>امتیاز کاربران</h4>
      <div class="detail-actions">
        ${starsMarkup(item)}
        <span class="detail-meta" style="margin:0">میانگین ${getRating(item).toFixed(1)} از ${item.ratingCount.toLocaleString("fa-IR")} رأی${userRating ? " • امتیاز تو: " + userRating.toLocaleString("fa-IR") : ""}</span>
      </div>
    </div>

    <div class="detail-section">
      <h4>دیدگاه‌ها</h4>
      <form class="comment-form" id="commentForm">
        <input name="name" placeholder="نامت" maxlength="40" required>
        <textarea name="text" placeholder="دیدگاهت را بنویس..." maxlength="400" required></textarea>
        <button type="submit" class="btn btn-primary">ثبت دیدگاه</button>
      </form>
      <div id="commentsBox">${commentsMarkup(item)}</div>
    </div>

    <div class="detail-section">
      <h4>ادان‌های مشابه</h4>
      <div class="similar-grid">${similarHtml}</div>
    </div>

    <div class="detail-section">
      <button type="button" class="report-btn" data-report="${item.id}">گزارش ادان خراب یا مشکل‌دار</button>
    </div>`;

  $("#modal").hidden = false;
  document.body.style.overflow = "hidden";
}

function closeModals() {
  $("#modal").hidden = true;
  $("#downloadModal").hidden = true;
  document.body.style.overflow = "";
}

/* ---------- Download modal ---------- */

function openDownload(id) {
  const item = ADDONS.find((a) => a.id === id);
  if (!item) return;

  $("#dlContent").innerHTML = `
    <div class="dl-head">
      <img src="${item.image}" width="800" height="450" alt="${esc(item.title)}" decoding="async">
      <h3 id="dlTitle">${esc(item.title)}</h3>
    </div>
    <div class="dl-specs">
      <div class="spec"><small>حجم فایل</small><strong>${esc(item.size)}</strong></div>
      <div class="spec"><small>فرمت فایل</small><strong>${esc(item.format)}</strong></div>
      <div class="spec"><small>نسخه‌ها</small><strong>${esc(item.versions[0])}+</strong></div>
    </div>
    <div class="dl-status">وضعیت فایل: <b>سالم و تست‌شده</b> • بدون فایل مخرب</div>
    <div class="dl-actions">
      <a class="btn btn-primary" href="http://LiteCraft.ir/download/${item.id}/${item.format.toLowerCase()}" target="_blank" rel="noopener" data-dl-main="${item.id}">دانلود مستقیم (${esc(item.format)})</a>
      <a class="btn btn-ghost" href="http://LiteCraft.ir/mirror/${item.id}/${item.format.toLowerCase()}" target="_blank" rel="noopener" data-dl-mirror="${item.id}">لینک دانلود جایگزین</a>
    </div>
    <p class="dl-note">اگر لینک مستقیم باز نشد، از لینک جایگزین استفاده کن. راهنمای نصب در صفحه ادان موجود است.</p>`;

  $("#downloadModal").hidden = false;
  document.body.style.overflow = "hidden";
}

function registerDownload(id) {
  const item = ADDONS.find((a) => a.id === id);
  if (!item) return;
  state.counts[id] = (state.counts[id] || 0) + 1;
  save(STORAGE.counts, state.counts);

  const now = new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium" }).format(new Date());
  state.history = [{ id, date: now }, ...state.history.filter((h) => h.id !== id)].slice(0, 20);
  save(STORAGE.history, state.history);

  toast(`دانلود «${item.title}» شروع شد.`);
  renderCards();
  renderRows();
  renderFeatured();
  renderHistory();
}

/* ---------- Events ---------- */

document.addEventListener("click", (e) => {
  const saveBtn = e.target.closest("[data-save]");
  if (saveBtn) {
    const id = Number(saveBtn.dataset.save);
    if (state.saved.has(id)) state.saved.delete(id);
    else state.saved.add(id);
    saveToStorage();
    renderCards();
    renderSaved();
    if (modalItem && !$("#modal").hidden) openDetail(modalItem.id);
    return;
  }

  const dlMain = e.target.closest("[data-dl-main], [data-dl-mirror]");
  if (dlMain) {
    registerDownload(Number(dlMain.dataset.dlMain || dlMain.dataset.dlMirror));
    return;
  }

  const dlBtn = e.target.closest("[data-download]");
  if (dlBtn) {
    openDownload(Number(dlBtn.dataset.download));
    return;
  }

  const openBtn = e.target.closest("[data-open]");
  if (openBtn) {
    e.preventDefault();
    openDetail(Number(openBtn.dataset.open));
    return;
  }

  const catBtn = e.target.closest("[data-category]");
  if (catBtn) {
    applyCategory(catBtn.dataset.category);
    return;
  }

  const sortJump = e.target.closest("[data-sort-jump]");
  if (sortJump) {
    e.preventDefault();
    applySort(sortJump.dataset.sortJump);
    return;
  }

  const rateBtn = e.target.closest("[data-rate]");
  if (rateBtn && modalItem) {
    state.ratings[modalItem.id] = Number(rateBtn.dataset.rate);
    save(STORAGE.ratings, state.ratings);
    toast("امتیاز تو ثبت شد.");
    openDetail(modalItem.id);
    renderCards();
    renderRows();
    return;
  }

  const reportBtn = e.target.closest("[data-report]");
  if (reportBtn) {
    toast("گزارش تو ثبت شد. ممنون که کمک کردی.");
    return;
  }

  if (e.target.closest("[data-close]")) closeModals();
});

document.addEventListener("submit", (e) => {
  if (e.target.id !== "commentForm") return;
  e.preventDefault();
  if (!modalItem) return;
  const data = new FormData(e.target);
  const name = String(data.get("name") || "").trim();
  const text = String(data.get("text") || "").trim();
  if (!name || !text) return;

  state.comments[modalItem.id] = state.comments[modalItem.id] || [];
  state.comments[modalItem.id].unshift({
    name,
    text,
    date: new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium" }).format(new Date())
  });
  save(STORAGE.comments, state.comments);
  toast("دیدگاه تو ثبت شد.");
  openDetail(modalItem.id);
});

$("#searchInput").addEventListener("input", (e) => {
  state.query = e.target.value;
  $("#filterSearch").value = state.query;
  renderCards();
});

$("#filterSearch").addEventListener("input", (e) => {
  state.query = e.target.value;
  $("#searchInput").value = state.query;
  renderCards();
});

$("#filterCategory").addEventListener("change", (e) => {
  state.category = e.target.value;
  renderCards();
});

$("#filterVersion").addEventListener("change", (e) => {
  state.version = e.target.value;
  renderCards();
});

$("#filterSort").addEventListener("change", (e) => {
  state.sort = e.target.value;
  renderCards();
});

$("#resetFilter").addEventListener("click", resetFilters);

const menuToggle = $(".menu-toggle");
menuToggle.addEventListener("click", () => {
  const open = $("#navList").classList.toggle("open");
  menuToggle.setAttribute("aria-expanded", String(open));
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeModals();
});

/* ---------- Theme ---------- */

function setTheme(theme) {
  if (theme === "dark") document.documentElement.setAttribute("data-theme", "dark");
  else document.documentElement.removeAttribute("data-theme");
  try { localStorage.setItem(STORAGE.theme, theme); } catch { /* ignore */ }
}

let savedTheme = "light";
try { savedTheme = localStorage.getItem(STORAGE.theme) || "light"; } catch { /* ignore */ }
setTheme(savedTheme);

$("#themeToggle").addEventListener("click", () => {
  const current = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
  setTheme(current === "dark" ? "light" : "dark");
});

/* ---------- Init ---------- */

async function loadPublishedAddons() {
  try {
    const res = await fetch("addons.json?t=" + Date.now(), { cache: "no-store" });
    if (!res.ok) return;
    const data = await res.json();
    if (!data || !Array.isArray(data.addons) || !data.addons.length) return;
    ADDONS.length = 0;
    ADDONS.push(...data.addons.map((a) => ({
      ...a,
      gallery: Array.isArray(a.gallery) && a.gallery.length ? a.gallery : [a.image, "assets/thumb-4.svg", "assets/thumb-2.svg"]
    })));
  } catch (e) { /* keep built-in data */ }
}

async function init() {
  fillSelects();
  renderFeatured();
  renderCategories();
  renderCards();
  renderRows();
  renderUpdates();
  renderSaved();
  renderHistory();
  await loadPublishedAddons();
  applyAdminChanges();
  fillSelects();
  renderFeatured();
  renderCategories();
  renderCards();
  renderRows();
  renderUpdates();
  renderSaved();
  renderHistory();
  if (modalItem && !$("#modal").hidden) openDetail(modalItem.id);
}

init();
