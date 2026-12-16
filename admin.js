(function () {
  "use strict";

  const KEYS = {
    pass: "litecraft-admin-pass",
    addons: "litecraft-admin-addons",
    deleted: "litecraft-admin-deleted",
    comments: "litecraft-comments",
    auth: "litecraft-admin-auth"
  };
  const DEFAULT_PASS = "admin1234";
  const CATS = window.LITECRAFT_CATEGORIES || {};
  const BASE = window.LITECRAFT_RAW_ADDONS || [];
  const $ = (s) => document.querySelector(s);

  function load(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
  }
  function save(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch { /* ignore */ }
  }
  function esc(t) {
    return String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  let toastTimer;
  function toast(msg) {
    const el = $("#toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2400);
  }

  /* ---------- Data ---------- */
  function getPass() {
    try { return localStorage.getItem(KEYS.pass) || DEFAULT_PASS; } catch { return DEFAULT_PASS; }
  }
  function getDeleted() { return load(KEYS.deleted, []); }
  function getOverrides() { return load(KEYS.addons, []); }

  function getAllAddons() {
    const deleted = getDeleted();
    const map = new Map();
    BASE.forEach((a) => { if (!deleted.includes(a.id)) map.set(a.id, { ...a }); });
    getOverrides().forEach((o) => {
      if (deleted.includes(o.id)) return;
      map.set(o.id, { ...(map.get(o.id) || {}), ...o });
    });
    return [...map.values()].sort((a, b) => a.id - b.id);
  }

  function upsertOverride(item) {
    const list = getOverrides();
    const i = list.findIndex((o) => o.id === item.id);
    if (i >= 0) list[i] = item; else list.push(item);
    save(KEYS.addons, list);
  }

  function deleteAddon(id) {
    const overrides = getOverrides().filter((o) => o.id !== id);
    save(KEYS.addons, overrides);
    if (BASE.some((b) => b.id === id)) {
      const del = getDeleted();
      if (!del.includes(id)) del.push(id);
      save(KEYS.deleted, del);
    }
  }

  /* ---------- Theme ---------- */
  const themeBtn = $("#themeToggle");
  try {
    if ((localStorage.getItem("litecraft-theme") || "light") === "dark") {
      document.documentElement.setAttribute("data-theme", "dark");
    }
  } catch { /* ignore */ }
  themeBtn.addEventListener("click", () => {
    const dark = document.documentElement.getAttribute("data-theme") === "dark";
    if (dark) document.documentElement.removeAttribute("data-theme");
    else document.documentElement.setAttribute("data-theme", "dark");
    try { localStorage.setItem("litecraft-theme", dark ? "light" : "dark"); } catch { /* ignore */ }
  });

  /* ---------- Auth ---------- */
  function isAuthed() {
    try { return sessionStorage.getItem(KEYS.auth) === "1"; } catch { return false; }
  }
  function showApp(authed) {
    $("#loginBox").hidden = authed;
    $("#adminApp").hidden = !authed;
    $("#logoutBtn").hidden = !authed;
    if (authed) {
      renderStats();
      renderAddonTable();
      renderComments();
    }
  }

  $("#loginForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const val = $("#loginPass").value;
    if (val === getPass()) {
      try { sessionStorage.setItem(KEYS.auth, "1"); } catch { /* ignore */ }
      $("#loginError").hidden = true;
      $("#loginPass").value = "";
      showApp(true);
    } else {
      $("#loginError").hidden = false;
    }
  });

  $("#logoutBtn").addEventListener("click", () => {
    try { sessionStorage.removeItem(KEYS.auth); } catch { /* ignore */ }
    showApp(false);
  });

  /* ---------- Tabs ---------- */
  document.querySelectorAll(".admin-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".admin-tab").forEach((b) => b.classList.toggle("active", b === btn));
      document.querySelectorAll(".admin-panel").forEach((p) => { p.hidden = p.id !== "tab-" + btn.dataset.tab; });
    });
  });

  /* ---------- Stats ---------- */
  function renderStats() {
    const addons = getAllAddons();
    const comments = load(KEYS.comments, {});
    const commentCount = Object.values(comments).reduce((n, arr) => n + (Array.isArray(arr) ? arr.length : 0), 0);
    const downloads = addons.reduce((n, a) => n + (Number(a.downloads) || 0), 0);
    const featured = addons.filter((a) => a.featured).length;
    $("#statsRow").innerHTML = `
      <div class="stat-card"><small>تعداد ادان‌ها</small><strong>${addons.length.toLocaleString("fa-IR")}</strong></div>
      <div class="stat-card"><small>مجموع دانلودها</small><strong>${downloads.toLocaleString("fa-IR")}</strong></div>
      <div class="stat-card"><small>دیدگاه‌ها</small><strong>${commentCount.toLocaleString("fa-IR")}</strong></div>
      <div class="stat-card"><small>ادان‌های ویژه</small><strong>${featured.toLocaleString("fa-IR")}</strong></div>`;
  }

  /* ---------- Addons table + form ---------- */
  function renderAddonTable() {
    const list = getAllAddons();
    const overrides = getOverrides();
    const deleted = getDeleted();
    $("#addonRows").innerHTML = list.map((a) => {
      const isLocal = overrides.some((o) => o.id === a.id);
      const isBase = BASE.some((b) => b.id === a.id);
      let badge = "";
      if (isLocal && !isBase) badge = '<span class="admin-badge">جدید محلی</span>';
      else if (isLocal) badge = '<span class="admin-badge">ویرایش‌شده</span>';
      return `
        <tr>
          <td>${a.id.toLocaleString("fa-IR")}</td>
          <td>${esc(a.title)}${badge}</td>
          <td>${esc(CATS[a.category] || a.category || "")}</td>
          <td>${(Number(a.downloads) || 0).toLocaleString("fa-IR")}</td>
          <td>${Number(a.rating || 0).toFixed(1)}</td>
          <td class="actions">
            <button type="button" class="mini-btn" data-edit="${a.id}">ویرایش</button>
            <button type="button" class="mini-btn danger" data-del="${a.id}">حذف</button>
          </td>
        </tr>`;
    }).join("") || '<tr><td colspan="6" class="admin-empty">ادانی نیست.</td></tr>';

    if (deleted.length) {
      $("#addonRows").insertAdjacentHTML("beforeend", deleted.map((id) => {
        const b = BASE.find((x) => x.id === id);
        return `
          <tr>
            <td>${id.toLocaleString("fa-IR")}</td>
            <td>${esc(b ? b.title : "")}<span class="admin-badge warn">حذف‌شده محلی</span></td>
            <td>${esc(b ? CATS[b.category] || "" : "")}</td>
            <td>—</td><td>—</td>
            <td class="actions"><button type="button" class="mini-btn" data-restore="${id}">بازگردانی</button></td>
          </tr>`;
      }).join(""));
    }
  }

  function fillCategories(selected) {
    $("#addonCategory").innerHTML = Object.entries(CATS).map(([k, v]) =>
      `<option value="${esc(k)}"${k === selected ? " selected" : ""}>${esc(v)}</option>`).join("");
  }

  function openForm(item) {
    const form = $("#addonForm");
    form.hidden = false;
    $("#addonFormTitle").textContent = item ? "ویرایش ادان" : "ادان جدید";
    $("#addonId").value = item ? item.id : "";
    $("#addonTitle").value = item ? item.title || "" : "";
    $("#addonAuthor").value = item ? item.author || "" : "تیم لایت‌کرفت";
    fillCategories(item ? item.category : "furniture");
    $("#addonFormat").value = item && item.format ? item.format : "MCADDON";
    $("#addonSize").value = item ? item.size || "" : "";
    $("#addonTags").value = item ? (item.tags || []).join("، ") : "ادان";
    $("#addonVersions").value = item ? (item.versions || []).join(", ") : "1.21.0, 1.20.80";
    $("#addonImage").value = item ? item.image || "assets/thumb-1.svg" : "assets/thumb-1.svg";
    $("#addonDownloads").value = item ? Number(item.downloads) || 0 : 0;
    $("#addonRating").value = item ? Number(item.rating) || 4.5 : 4.5;
    $("#addonDesc").value = item ? item.desc || "" : "";
    $("#addonFeatured").checked = !!(item && item.featured);
    $("#addonSuggested").checked = !!(item && item.suggested);
    form.scrollIntoView({ block: "start" });
  }

  function closeForm() {
    $("#addonForm").hidden = true;
    $("#addonForm").reset();
  }

  $("#addAddonBtn").addEventListener("click", () => openForm(null));
  $("#cancelAddonBtn").addEventListener("click", closeForm);

  $("#addonForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const idVal = $("#addonId").value;
    const isEdit = !!idVal;
    const ids = getAllAddons().map((a) => a.id).concat(getDeleted());
    const id = isEdit ? Number(idVal) : (ids.length ? Math.max(...ids) + 1 : 1);
    const existing = getAllAddons().find((a) => a.id === id) || {};

    const splitList = (v) => String(v || "").split(/[,،]/).map((s) => s.trim()).filter(Boolean);
    const item = {
      ...existing,
      id,
      title: $("#addonTitle").value.trim(),
      author: $("#addonAuthor").value.trim() || "تیم لایت‌کرفت",
      category: $("#addonCategory").value,
      format: $("#addonFormat").value,
      size: $("#addonSize").value.trim() || "—",
      tags: splitList($("#addonTags").value),
      versions: splitList($("#addonVersions").value),
      image: $("#addonImage").value.trim() || "assets/thumb-1.svg",
      downloads: Math.max(0, Number($("#addonDownloads").value) || 0),
      rating: Math.min(5, Math.max(0, Number($("#addonRating").value) || 0)),
      ratingCount: existing.ratingCount || 0,
      desc: $("#addonDesc").value.trim(),
      featured: $("#addonFeatured").checked,
      suggested: $("#addonSuggested").checked,
      published: existing.published || new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium" }).format(new Date()),
      updated: new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium" }).format(new Date())
    };
    upsertOverride(item);
    closeForm();
    renderStats();
    renderAddonTable();
    toast(isEdit ? "ادان ویرایش شد." : "ادان جدید اضافه شد.");
  });

  $("#addonRows").addEventListener("click", (e) => {
    const editBtn = e.target.closest("[data-edit]");
    if (editBtn) {
      const item = getAllAddons().find((a) => a.id === Number(editBtn.dataset.edit));
      if (item) openForm(item);
      return;
    }
    const delBtn = e.target.closest("[data-del]");
    if (delBtn) {
      const id = Number(delBtn.dataset.del);
      const item = getAllAddons().find((a) => a.id === id);
      if (!confirm(`ادان «${item ? item.title : id}» حذف شود؟`)) return;
      deleteAddon(id);
      renderStats();
      renderAddonTable();
      toast("ادان حذف شد.");
      return;
    }
    const restoreBtn = e.target.closest("[data-restore]");
    if (restoreBtn) {
      const id = Number(restoreBtn.dataset.restore);
      save(KEYS.deleted, getDeleted().filter((x) => x !== id));
      renderStats();
      renderAddonTable();
      toast("ادان بازگردانی شد.");
    }
  });

  /* ---------- Comments ---------- */
  function renderComments() {
    const comments = load(KEYS.comments, {});
    const addons = new Map(getAllAddons().map((a) => [a.id, a]));
    const rows = [];
    Object.entries(comments).forEach(([addonId, arr]) => {
      (arr || []).forEach((c, idx) => rows.push({ addonId, idx, c }));
    });
    if (!rows.length) {
      $("#commentsAdminList").innerHTML = '<div class="admin-empty">دیدگاهی در این مرورگر ثبت نشده است.</div>';
      return;
    }
    $("#commentsAdminList").innerHTML = rows.map(({ addonId, idx, c }) => {
      const a = addons.get(Number(addonId));
      return `
        <div class="admin-comment">
          <div>
            <strong>${esc(c.name)} <span class="admin-badge">${esc(a ? a.title : "ادان " + addonId)}</span></strong>
            <small>${esc(c.date || "")}</small>
            <p>${esc(c.text)}</p>
          </div>
          <button type="button" class="mini-btn danger" data-del-comment="${esc(addonId)}:${idx}">حذف</button>
        </div>`;
    }).join("");
  }

  $("#commentsAdminList").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-del-comment]");
    if (!btn) return;
    const [addonId, idxStr] = btn.dataset.delComment.split(":");
    const comments = load(KEYS.comments, {});
    if (comments[addonId]) {
      comments[addonId].splice(Number(idxStr), 1);
      if (!comments[addonId].length) delete comments[addonId];
      save(KEYS.comments, comments);
    }
    renderComments();
    renderStats();
    toast("دیدگاه حذف شد.");
  });

  $("#clearCommentsBtn").addEventListener("click", () => {
    if (!confirm("همه دیدگاه‌های ذخیره‌شده در این مرورگر پاک شوند؟")) return;
    save(KEYS.comments, {});
    renderComments();
    renderStats();
    toast("دیدگاه‌ها پاک شدند.");
  });

  /* ---------- Settings ---------- */
  $("#passForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const val = $("#newPass").value;
    if (val.length < 6) return;
    try { localStorage.setItem(KEYS.pass, val); } catch { /* ignore */ }
    $("#newPass").value = "";
    toast("رمز پنل عوض شد.");
  });

  $("#exportBtn").addEventListener("click", () => {
    const data = JSON.stringify({ addons: getOverrides(), deleted: getDeleted() }, null, 2);
    const box = $("#exportBox");
    box.hidden = false;
    box.value = data;
    let downloaded = false;
    try {
      const blob = new Blob([data], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "litecraft-admin-data.json";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1500);
      downloaded = true;
    } catch { downloaded = false; }

    if (!downloaded) {
      // Fallback: show data as an image the mobile user can long-press to save
      const lines = data.split("\n");
      const canvas = $("#exportCanvas");
      const ctx = canvas.getContext("2d");
      const lineH = 13;
      canvas.height = Math.max(200, lines.length * lineH + 28);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "#10233f";
      ctx.font = "11px monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      lines.forEach((line, i) => ctx.fillText(line.slice(0, 96), 10, 10 + i * lineH));
      canvas.hidden = false;
      $("#exportHint").hidden = false;
    }
    toast("خروجی آماده شد.");
  });

  $("#importFile").addEventListener("change", (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!parsed || !Array.isArray(parsed.addons)) throw new Error("bad");
        save(KEYS.addons, parsed.addons);
        save(KEYS.deleted, Array.isArray(parsed.deleted) ? parsed.deleted : []);
        renderStats();
        renderAddonTable();
        toast("داده‌ها وارد شد.");
      } catch {
        toast("فایل JSON درست نیست.");
      }
      e.target.value = "";
    };
    reader.readAsText(file);
  });

  $("#resetBtn").addEventListener("click", () => {
    if (!confirm("همه تغییرات محلی این مرورگر پاک شوند؟")) return;
    [KEYS.pass, KEYS.addons, KEYS.deleted, KEYS.comments].forEach((k) => {
      try { localStorage.removeItem(k); } catch { /* ignore */ }
    });
    renderStats();
    renderAddonTable();
    renderComments();
    toast("تغییرات محلی پاک شدند.");
  });

  showApp(isAuthed());
})();
