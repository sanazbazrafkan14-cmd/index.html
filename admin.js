(function () {
  "use strict";

  const KEYS = {
    pass: "litecraft-admin-pass",
    email: "litecraft-admin-email",
    addons: "litecraft-admin-addons",
    deleted: "litecraft-admin-deleted",
    comments: "litecraft-comments",
    saved: "litecraft-saved",
    history: "litecraft-history",
    users: "litecraft-users",
    gh: "litecraft-admin-gh",
    auth: "litecraft-admin-auth",
    userAuth: "litecraft-user-auth"
  };
  const DEFAULT_EMAIL = "admin@litecraft.ir";
  const DEFAULT_PASS = "admin1234";
  const DEFAULT_GH = { owner: "sanazbazrafkan14-cmd", repo: "index.html", branch: "main", token: "" };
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
    toastTimer = setTimeout(() => el.classList.remove("show"), 2800);
  }

  /* ---------- Auth data ---------- */
  function getAdminEmail() {
    try { return localStorage.getItem(KEYS.email) || DEFAULT_EMAIL; } catch { return DEFAULT_EMAIL; }
  }
  function getPass() {
    try { return localStorage.getItem(KEYS.pass) || DEFAULT_PASS; } catch { return DEFAULT_PASS; }
  }
  function getGh() {
    return { ...DEFAULT_GH, ...load(KEYS.gh, {}) };
  }
  function isAuthed() {
    try { return sessionStorage.getItem(KEYS.auth) === "1"; } catch { return false; }
  }
  function getUserAuth() {
    try { return sessionStorage.getItem(KEYS.userAuth) || ""; } catch { return ""; }
  }

  /* ---------- Published data ---------- */
  const state = { published: null };

  async function loadPublished() {
    const gh = getGh();
    try {
      const url = `https://raw.githubusercontent.com/${encodeURIComponent(gh.owner)}/${encodeURIComponent(gh.repo)}/${encodeURIComponent(gh.branch)}/addons.json?t=${Date.now()}`;
      const res = await fetch(url, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (data && Array.isArray(data.addons)) { state.published = data.addons; return; }
      }
    } catch { /* fall back to local file */ }
    try {
      const res = await fetch(`addons.json?t=${Date.now()}`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (data && Array.isArray(data.addons)) state.published = data.addons;
      }
    } catch { /* keep null */ }
  }

  function getDeleted() { return load(KEYS.deleted, []); }
  function getOverrides() { return load(KEYS.addons, []); }

  function getAllAddons() {
    const deleted = getDeleted();
    const baseList = Array.isArray(state.published) ? state.published : BASE;
    const map = new Map();
    baseList.forEach((a) => { if (!deleted.includes(a.id)) map.set(a.id, { ...a }); });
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

  function deleteAddonLocal(id) {
    const overrides = getOverrides().filter((o) => o.id !== id);
    save(KEYS.addons, overrides);
    const baseList = Array.isArray(state.published) ? state.published : BASE;
    if (baseList.some((b) => b.id === id)) {
      const del = getDeleted();
      if (!del.includes(id)) del.push(id);
      save(KEYS.deleted, del);
    }
  }

  function toBase64Utf8(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }

  async function publishToGitHub(addons) {
    const gh = getGh();
    if (!gh.token) return { ok: false, message: "توکن گیت‌هاب در تنظیمات ثبت نشده است." };
    const apiBase = `https://api.github.com/repos/${encodeURIComponent(gh.owner)}/${encodeURIComponent(gh.repo)}/contents/addons.json`;
    const headers = {
      "Authorization": `Bearer ${gh.token}`,
      "Accept": "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json"
    };
    try {
      let sha;
      const getRes = await fetch(`${apiBase}?ref=${encodeURIComponent(gh.branch)}&t=${Date.now()}`, { headers, cache: "no-store" });
      if (getRes.ok) {
        const info = await getRes.json();
        sha = info.sha;
      } else if (getRes.status !== 404) {
        const err = await getRes.json().catch(() => ({}));
        return { ok: false, message: err.message || `خطای گیت‌هاب (${getRes.status})` };
      }
      const body = {
        message: "Update addons.json from LiteCraft admin panel",
        content: toBase64Utf8(JSON.stringify({ addons }, null, 2) + "\n"),
        branch: gh.branch
      };
      if (sha) body.sha = sha;
      const putRes = await fetch(apiBase, { method: "PUT", headers, body: JSON.stringify(body) });
      if (!putRes.ok) {
        const err = await putRes.json().catch(() => ({}));
        return { ok: false, message: err.message || `خطای گیت‌هاب (${putRes.status})` };
      }
      state.published = addons;
      save(KEYS.addons, []);
      save(KEYS.deleted, []);
      return { ok: true };
    } catch (e) {
      return { ok: false, message: "اتصال به گیت‌هاب برقرار نشد." };
    }
  }

  async function saveChanges() {
    const list = getAllAddons();
    const res = await publishToGitHub(list);
    if (res.ok) {
      toast("ذخیره شد و برای همه بازدیدکننده‌ها منتشر شد.");
    } else {
      toast(`فقط در این مرورگر ذخیره شد. ${res.message}`);
    }
    renderStats();
    renderAddonTable();
    updateGhStatus();
  }

  function updateGhStatus() {
    const gh = getGh();
    const el = $("#ghStatus");
    if (!el) return;
    el.textContent = gh.token
      ? `متصل به ${gh.owner}/${gh.repo} (${gh.branch}). توکن ثبت شده است.`
      : "هنوز توکن ثبت نشده. تغییرات فقط در همین مرورگر ذخیره می‌شود.";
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

  /* ---------- Views ---------- */
  function showView() {
    const authed = isAuthed();
    const userEmail = getUserAuth();
    $("#loginBox").hidden = authed || !!userEmail;
    $("#adminApp").hidden = !authed;
    $("#userApp").hidden = authed || !userEmail;
    $("#logoutBtn").hidden = !authed;
    if (authed) {
      updateGhStatus();
      renderStats();
      renderAddonTable();
      renderComments();
      fillSettings();
    } else if (userEmail) {
      renderUserPanel(userEmail);
    }
  }

  function resetAuthTabs(which) {
    document.querySelectorAll(".auth-tab").forEach((b) => b.classList.toggle("active", b.dataset.auth === which));
    $("#adminLoginPane").hidden = which !== "admin";
    $("#userLoginPane").hidden = which !== "user";
  }
  document.querySelectorAll(".auth-tab").forEach((btn) => {
    btn.addEventListener("click", () => resetAuthTabs(btn.dataset.auth));
  });

  /* ---------- Admin login ---------- */
  $("#loginForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const email = $("#loginEmail").value.trim().toLowerCase();
    const code = $("#loginPass").value;
    if (email === getAdminEmail().toLowerCase() && code === getPass()) {
      try { sessionStorage.setItem(KEYS.auth, "1"); sessionStorage.removeItem(KEYS.userAuth); } catch { /* ignore */ }
      $("#loginError").hidden = true;
      $("#loginPass").value = "";
      showView();
    } else {
      $("#loginError").hidden = false;
    }
  });

  $("#logoutBtn").addEventListener("click", () => {
    try { sessionStorage.removeItem(KEYS.auth); } catch { /* ignore */ }
    showView();
  });

  /* ---------- Personal account ---------- */
  function getUsers() { return load(KEYS.users, []); }

  $("#userRegisterForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const email = $("#regEmail").value.trim().toLowerCase();
    const code = $("#regCode").value;
    const errEl = $("#regError");
    const users = getUsers();
    if (users.some((u) => u.email === email)) {
      errEl.textContent = "این ایمیل قبلاً در این مرورگر ثبت شده است. از بخش ورود استفاده کن.";
      errEl.hidden = false;
      return;
    }
    users.push({ email, code });
    save(KEYS.users, users);
    errEl.hidden = true;
    try { sessionStorage.setItem(KEYS.userAuth, email); sessionStorage.removeItem(KEYS.auth); } catch { /* ignore */ }
    $("#userRegisterForm").reset();
    showView();
  });

  $("#userLoginForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const email = $("#userEmail").value.trim().toLowerCase();
    const code = $("#userCode").value;
    const errEl = $("#userError");
    const user = getUsers().find((u) => u.email === email && u.code === code);
    if (!user) {
      errEl.textContent = "ایمیل یا کد شخصی درست نیست.";
      errEl.hidden = false;
      return;
    }
    errEl.hidden = true;
    try { sessionStorage.setItem(KEYS.userAuth, email); sessionStorage.removeItem(KEYS.auth); } catch { /* ignore */ }
    $("#userLoginForm").reset();
    showView();
  });

  $("#userLogoutBtn").addEventListener("click", () => {
    try { sessionStorage.removeItem(KEYS.userAuth); } catch { /* ignore */ }
    showView();
  });

  function renderUserPanel(email) {
    $("#userWelcome").innerHTML = `خوش آمدی <strong dir="ltr">${esc(email)}</strong>. اینجا ادان‌هایی که در این مرورگر ذخیره کرده‌ای را می‌بینی.`;
    const savedIds = load(KEYS.saved, []);
    const addons = getAllAddons().filter((a) => savedIds.includes(a.id));
    if (!addons.length) {
      $("#userSavedList").innerHTML = '<div class="admin-empty">هنوز ادانی ذخیره نکرده‌ای. در صفحه اصلی روی نشانک کارت‌ها بزن.</div>';
      return;
    }
    $("#userSavedList").innerHTML = addons.map((a) => `
      <div class="admin-comment">
        <div>
          <strong>${esc(a.title)}</strong>
          <small>${esc(CATS[a.category] || a.category || "")}</small>
        </div>
        <a class="mini-btn" href="index.html">دیدن در سایت</a>
      </div>`).join("");
  }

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
    const baseList = Array.isArray(state.published) ? state.published : BASE;
    $("#addonRows").innerHTML = list.map((a) => {
      const isLocal = overrides.some((o) => o.id === a.id);
      const isBase = baseList.some((b) => b.id === a.id);
      let badge = "";
      if (isLocal && !isBase) badge = '<span class="admin-badge">جدید محلی</span>';
      else if (isLocal) badge = '<span class="admin-badge">ویرایش محلی</span>';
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
        const b = baseList.find((x) => x.id === id) || BASE.find((x) => x.id === id);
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

  $("#addonForm").addEventListener("submit", async (e) => {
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
    await saveChanges();
  });

  $("#addonRows").addEventListener("click", async (e) => {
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
      deleteAddonLocal(id);
      await saveChanges();
      return;
    }
    const restoreBtn = e.target.closest("[data-restore]");
    if (restoreBtn) {
      const id = Number(restoreBtn.dataset.restore);
      save(KEYS.deleted, getDeleted().filter((x) => x !== id));
      await saveChanges();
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
  function fillSettings() {
    const gh = getGh();
    $("#ghOwner").value = gh.owner || "";
    $("#ghRepo").value = gh.repo || "";
    $("#ghBranch").value = gh.branch || "main";
    $("#ghToken").value = gh.token || "";
    $("#adminEmail").value = getAdminEmail();
    updateGhStatus();
  }

  $("#ghForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const gh = {
      owner: $("#ghOwner").value.trim(),
      repo: $("#ghRepo").value.trim(),
      branch: $("#ghBranch").value.trim() || "main",
      token: $("#ghToken").value.trim()
    };
    save(KEYS.gh, gh);
    await loadPublished();
    state.published = state.published || null;
    renderStats();
    renderAddonTable();
    updateGhStatus();
    toast(gh.token ? "اتصال به گیت‌هاب ذخیره شد." : "گیت‌هاب بدون توکن است؛ فقط محلی ذخیره می‌شود.");
  });

  $("#passForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const email = $("#adminEmail").value.trim().toLowerCase();
    const newPass = $("#newPass").value;
    if (!email) return;
    try { localStorage.setItem(KEYS.email, email); } catch { /* ignore */ }
    if (newPass) {
      if (newPass.length < 6) return;
      try { localStorage.setItem(KEYS.pass, newPass); } catch { /* ignore */ }
      $("#newPass").value = "";
    }
    toast("ایمیل و کد شخصی مدیر ذخیره شد.");
  });

  $("#exportBtn").addEventListener("click", () => {
    const data = JSON.stringify({ addons: getAllAddons() }, null, 2);
    const box = $("#exportBox");
    box.hidden = false;
    box.value = data;
    try {
      const blob = new Blob([data], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "addons.json";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    } catch { /* user can copy the text */ }
    toast("خروجی آماده شد.");
  });

  $("#importFile").addEventListener("change", (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!parsed || !Array.isArray(parsed.addons)) throw new Error("bad");
        state.published = parsed.addons;
        save(KEYS.addons, []);
        save(KEYS.deleted, []);
        await saveChanges();
      } catch {
        toast("فایل JSON درست نیست.");
      }
      e.target.value = "";
    };
    reader.readAsText(file);
  });

  $("#resetBtn").addEventListener("click", () => {
    if (!confirm("تغییرات محلی این مرورگر پاک شوند؟")) return;
    [KEYS.pass, KEYS.email, KEYS.addons, KEYS.deleted, KEYS.comments, KEYS.users].forEach((k) => {
      try { localStorage.removeItem(k); } catch { /* ignore */ }
    });
    try { sessionStorage.removeItem(KEYS.userAuth); } catch { /* ignore */ }
    loadPublished().then(() => {
      renderStats();
      renderAddonTable();
      renderComments();
      fillSettings();
      toast("تغییرات محلی پاک شدند.");
    });
  });

  /* ---------- Start ---------- */
  showView();
  resetAuthTabs("admin");
  loadPublished().then(() => {
    if (isAuthed()) { renderStats(); renderAddonTable(); renderComments(); }
    if (getUserAuth()) renderUserPanel(getUserAuth());
  });
})();
