const LIVE = "https://echozero-blog.cc.cd";
const state = { posts: [], settings: null, editingFile: "", albums: [], games: [], editingAlbum: "", editingGame: "" };

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

async function api(path, opts = {}) {
  const res = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...opts,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `请求失败 (${res.status})`);
  return data;
}

let toastTimer = null;
function toast(msg, type = "ok") {
  const el = $("#toast");
  el.textContent = msg;
  el.className = "toast" + (type === "error" ? " error" : "");
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), 2600);
}

function today() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function slugify(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/[^\w\u4e00-\u9fa5]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

function esc(s) {
  return String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}

/* ---------------- 标签页 ---------------- */

$("#nav").addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-tab]");
  if (!btn) return;
  activateTab(btn.dataset.tab);
});

function activateTab(name) {
  const btn = $(`#nav button[data-tab="${name}"]`);
  if (!btn) return;
  $$("#nav button").forEach((b) => b.classList.toggle("on", b === btn));
  $$(".tab").forEach((t) => t.classList.toggle("on", t.id === "tab-" + name));
  if (name === "publish") loadStatus();
  if (name === "albums") loadAlbums();
  if (name === "games") loadGames();
  history.replaceState(null, "", "#" + name);
}

/* ---------------- 文章 ---------------- */

async function loadPosts() {
  try {
    const { posts } = await api("/api/posts");
    state.posts = posts;
    renderPosts();
  } catch (e) {
    toast(e.message, "error");
  }
}

function renderPosts() {
  const kw = $("#search").value.trim().toLowerCase();
  const list = state.posts.filter((p) => {
    if (!kw) return true;
    return (p.title + " " + p.category + " " + p.tags.join(" ")).toLowerCase().includes(kw);
  });
  const host = $("#postList");
  if (!list.length) {
    host.innerHTML = '<div class="card muted">没有匹配的文章。</div>';
    return;
  }
  host.innerHTML = list
    .map((p) => {
      const tags = p.tags.map((t) => `<span class="tag">#${esc(t)}</span>`).join("");
      const badges = [
        p.draft ? '<span class="badge draft">草稿</span>' : "",
        p.pinned ? '<span class="badge">置顶</span>' : "",
      ].join("");
      const slug = p.file.replace(/\.md$/, "");
      return `<div class="post-row">
        <div class="post-main">
          <div class="post-title">${esc(p.title)}</div>
          <div class="post-meta">
            <span>${esc(p.published || "无日期")}</span>
            ${p.category ? `<span>· ${esc(p.category)}</span>` : ""}
            ${tags}
            ${badges}
          </div>
        </div>
        <div class="post-actions">
          <button class="btn small" data-open="${esc(p.file)}">编辑</button>
          <a class="btn small" href="${LIVE}/posts/${encodeURIComponent(slug)}/" target="_blank" rel="noopener">查看</a>
          <button class="btn small danger" data-del="${esc(p.file)}">删除</button>
        </div>
      </div>`;
    })
    .join("");
}

$("#postList").addEventListener("click", async (e) => {
  const open = e.target.closest("[data-open]");
  const del = e.target.closest("[data-del]");
  if (open) return openEditor(open.dataset.open);
  if (del) {
    if (!confirm(`删除《${del.dataset.del}》？\n文件会移到 admin/trash/，可以恢复。`)) return;
    try {
      await api("/api/post?file=" + encodeURIComponent(del.dataset.del), { method: "DELETE" });
      toast("已删除（可在 admin/trash 找回）");
      loadPosts();
    } catch (err) {
      toast(err.message, "error");
    }
  }
});

$("#search").addEventListener("input", renderPosts);
$("#refreshPosts").addEventListener("click", loadPosts);

function showEditor(show) {
  $("#editor").hidden = !show;
  document.body.style.overflow = show ? "hidden" : "";
}

$("#newPost").addEventListener("click", () => {
  state.editingFile = "";
  $("#editorTitle").textContent = "新建文章";
  $("#e-title").value = "";
  $("#e-date").value = today();
  $("#e-category").value = "随笔";
  $("#e-tags").value = "";
  $("#e-desc").value = "";
  $("#e-body").value = "";
  $("#e-draft").checked = false;
  $("#e-pinned").checked = false;
  $("#e-file").textContent = "";
  setCover("");
  showEditor(true);
  $("#e-title").focus();
});

async function openEditor(file) {
  try {
    const { data, body } = await api("/api/post?file=" + encodeURIComponent(file));
    state.editingFile = file;
    $("#editorTitle").textContent = "编辑文章";
    $("#e-title").value = data.title || "";
    $("#e-date").value = String(data.published || today()).slice(0, 10);
    $("#e-category").value = data.category || "";
    $("#e-tags").value = Array.isArray(data.tags) ? data.tags.join(", ") : "";
    $("#e-desc").value = data.description || "";
    $("#e-body").value = body || "";
    $("#e-draft").checked = data.draft === true;
    $("#e-pinned").checked = data.pinned === true;
    $("#e-file").textContent = "文件：" + file;
    setCover(data.image || "");
    showEditor(true);
  } catch (e) {
    toast(e.message, "error");
  }
}

function setCover(url) {
  const img = $("#e-coverPreview");
  img.dataset.url = url || "";
  img.src = url || "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='68'%3E%3Crect width='100%25' height='100%25' fill='%23eef3fb'/%3E%3Ctext x='50%25' y='55%25' font-size='11' fill='%238b98ab' text-anchor='middle'%3E封面%3C/text%3E%3C/svg%3E";
}

function readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(fr.result);
    fr.onerror = reject;
    fr.readAsDataURL(file);
  });
}

$("#pickCover").addEventListener("click", () => $("#e-coverFile").click());
$("#clearCover").addEventListener("click", () => setCover(""));
$("#e-coverFile").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const data = await readFileAsDataURL(file);
    const slug = state.editingFile ? state.editingFile.replace(/\.md$/, "") : (today() + "-" + (slugify($("#e-title").value) || "draft"));
    const r = await api("/api/upload", { method: "POST", body: JSON.stringify({ kind: "cover", name: file.name, data, slug }) });
    setCover(r.url);
    toast("封面上传成功");
  } catch (err) {
    toast(err.message, "error");
  } finally {
    e.target.value = "";
  }
});

$("#savePost").addEventListener("click", async () => {
  const payload = {
    file: state.editingFile,
    title: $("#e-title").value.trim(),
    published: $("#e-date").value,
    category: $("#e-category").value.trim(),
    tags: $("#e-tags").value.split(/[,，\s]+/).filter(Boolean),
    description: $("#e-desc").value.trim(),
    image: $("#e-coverPreview").dataset.url || "",
    body: $("#e-body").value,
    draft: $("#e-draft").checked,
    pinned: $("#e-pinned").checked,
  };
  if (!payload.title) return toast("标题不能为空", "error");
  try {
    await api("/api/post", { method: "POST", body: JSON.stringify(payload) });
    toast("已保存");
    showEditor(false);
    loadPosts();
  } catch (e) {
    toast(e.message, "error");
  }
});

$$("[data-close]").forEach((b) => b.addEventListener("click", () => showEditor(false)));
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !$("#editor").hidden) showEditor(false);
});

/* ---------------- 导入旧站 ---------------- */

const importState = { name: "", data: "" };

const dropzone = $("#dropzone");
$("#pickZip").addEventListener("click", () => $("#zipFile").click());
$("#zipFile").addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (file) acceptZip(file);
  e.target.value = "";
});

for (const ev of ["dragenter", "dragover"]) {
  dropzone.addEventListener(ev, (e) => {
    e.preventDefault();
    dropzone.classList.add("over");
  });
}
for (const ev of ["dragleave", "drop"]) {
  dropzone.addEventListener(ev, (e) => {
    e.preventDefault();
    dropzone.classList.remove("over");
  });
}
dropzone.addEventListener("drop", (e) => {
  const file = e.dataTransfer?.files?.[0];
  if (file) acceptZip(file);
});

async function acceptZip(file) {
  if (!/\.zip$/i.test(file.name)) return toast("请选择旧站导出的 .zip 文件", "error");
  if (file.size > 200 * 1024 * 1024) return toast("压缩包超过 200MB，请先精简一下", "error");
  try {
    importState.data = await readFileAsDataURL(file);
    importState.name = file.name;
    $("#zipName").textContent = `${file.name}（${(file.size / 1024 / 1024).toFixed(1)} MB）`;
    $("#runImport").disabled = false;
    $("#importHint").textContent = "可以开始导入了";
  } catch (err) {
    toast(err.message || "读取失败", "error");
  }
}

$("#runImport").addEventListener("click", async () => {
  if (!importState.data) return toast("先选一个 ZIP", "error");
  const btn = $("#runImport");
  const log = $("#importLog");
  btn.disabled = true;
  btn.textContent = "导入中…";
  log.hidden = false;
  log.textContent = "正在解压并写入文件，图片多的话要等一会儿…";
  $("#importReport").hidden = true;

  try {
    const r = await api("/api/import-backup", {
      method: "POST",
      body: JSON.stringify({
        name: importState.name,
        data: importState.data,
        overwrite: $("#impOverwrite").checked,
        noMedia: $("#impNoMedia").checked,
        optimize: $("#impOptimize").checked,
      }),
    });
    log.textContent = `完成：新增 ${r.created} 篇，媒体 ${r.mediaCount} 个，卡片 ${r.cards} 个`;
    renderImportReport(r);
    loadPosts();
    toast(`已导入 ${r.created} 篇`);
  } catch (e) {
    log.textContent = e.message;
    toast(e.message, "error");
  } finally {
    btn.disabled = false;
    btn.textContent = "开始导入";
  }
});

function renderImportReport(r) {
  const host = $("#importReport");
  const pills = [
    `新增文章 ${r.created}`,
    r.skipped ? `跳过已存在 ${r.skipped}` : "",
    r.skippedLocked ? `未解锁跳过 ${r.skippedLocked}` : "",
    `图片/视频 ${r.mediaCount}`,
    r.cards ? `链接卡片 ${r.cards}` : "",
    r.wallpaper ? "已设为首页壁纸" : "",
  ].filter(Boolean);

  const list = Array.isArray(r.files) && r.files.length
    ? `<ul>${r.files.map((f) => `<li>${esc(f.date)} · ${esc(f.title)}</li>`).join("")}</ul>`
    : "";

  host.innerHTML =
    `<div class="sum">${pills.map((p) => `<span class="pill">${esc(p)}</span>`).join("")}</div>` +
    list +
    (r.created === 0
      ? '<p class="muted">这次没有新增文章。如果确实有新内容，勾选「覆盖同名文章」再导一次。</p>'
      : '<p class="muted">去「文章」看看，满意后在「发布上线」提交。</p>');
  host.hidden = false;
}

/* ---------------- 站点设置 ---------------- */

function fillSettings(s) {
  state.settings = s;
  $("#s-title").value = s.title || "";
  $("#s-subtitle").value = s.subtitle || "";
  $("#s-navbarTitle").value = s.navbarTitle || "";
  $("#s-themeHue").value = s.themeHue ?? 210;
  $("#s-profileName").value = s.profileName || "";
  $("#s-profileBio").value = s.profileBio || "";
  $("#s-siteStartDate").value = String(s.siteStartDate || "").slice(0, 10);
  $("#s-heroTitle").value = s.heroTitle || "";
  $("#s-heroSubtitles").value = (s.heroSubtitles || []).join("\n");
  $("#s-announcementTitle").value = s.announcementTitle || "";
  $("#s-announcementContent").value = s.announcementContent || "";
  const m = s.music || {};
  $("#s-musicEnable").checked = m.enable !== false;
  $("#s-musicId").value = m.id || "";
  $("#s-musicServer").value = m.server || "netease";
  $("#s-musicApi").value = m.meting_api || "";
  renderBanners();
  renderSocialLinks(s.socialLinks);
  $("#avatarPreview").src = s.avatar || "";
}

function collectSettings() {
  const old = state.settings || {};
  return {
    ...old,
    title: $("#s-title").value.trim(),
    subtitle: $("#s-subtitle").value.trim(),
    navbarTitle: $("#s-navbarTitle").value.trim(),
    themeHue: Number($("#s-themeHue").value) || 0,
    profileName: $("#s-profileName").value.trim(),
    profileBio: $("#s-profileBio").value.trim(),
    siteStartDate: $("#s-siteStartDate").value || "",
    heroTitle: $("#s-heroTitle").value.trim(),
    heroSubtitles: $("#s-heroSubtitles").value.split("\n").map((x) => x.trim()).filter(Boolean),
    announcementTitle: $("#s-announcementTitle").value.trim(),
    announcementContent: $("#s-announcementContent").value.trim(),
    music: {
      ...(old.music || {}),
      enable: $("#s-musicEnable").checked,
      id: $("#s-musicId").value.trim(),
      server: $("#s-musicServer").value,
      meting_api: $("#s-musicApi").value.trim(),
    },
    socialLinks: collectSocialLinks(),
  };
}

async function saveSettings(patch) {
  const payload = patch || collectSettings();
  const res = await api("/api/settings", { method: "POST", body: JSON.stringify(payload) });
  state.settings = res.settings;
  return res.settings;
}

/* ---------------- 社交链接 ---------------- */

const SOCIAL_PRESETS = {
  github: { name: "GitHub", icon: "fa6-brands:github", url: "https://github.com/EchoZero01" },
  bilibili: { name: "B 站", icon: "fa6-brands:bilibili", url: "https://space.bilibili.com/" },
  netease: { name: "网易云", icon: "simple-icons:neteasecloudmusic", url: "https://music.163.com/" },
  mail: { name: "邮箱", icon: "material-symbols:mail-outline-rounded", url: "mailto:hello@example.com" },
  x: { name: "X", icon: "fa6-brands:x-twitter", url: "https://x.com/" },
  zhihu: { name: "知乎", icon: "simple-icons:zhihu", url: "https://www.zhihu.com/" },
  rss: { name: "RSS", icon: "material-symbols:rss-feed", url: "/rss.xml" },
  about: { name: "关于", icon: "material-symbols:info", url: "/about/" },
};

// Iconify 的公开预览接口，仅用于后台预览，不影响构建
function iconPreviewUrl(icon) {
  const name = String(icon || "").trim();
  if (!/^[a-z0-9-]+:[a-z0-9-]+$/i.test(name)) return "";
  return `https://api.iconify.design/${name.replace(":", "/")}.svg`;
}

function createSocialRow(item = {}) {
  const row = document.createElement("div");
  row.className = "social-row";
  row.innerHTML = `
    <span class="social-icon"><img alt="" hidden></span>
    <input class="input" data-k="icon" placeholder="图标名，如 fa6-brands:github">
    <input class="input" data-k="name" placeholder="名称，如 GitHub">
    <input class="input" data-k="url" placeholder="链接，站内用 /about/">
    <button class="btn small danger" type="button" data-rm title="删除这条">×</button>`;
  row.querySelector('[data-k="icon"]').value = item.icon || "";
  row.querySelector('[data-k="name"]').value = item.name || "";
  row.querySelector('[data-k="url"]').value = item.url || "";
  return row;
}

function refreshSocialPreview(row) {
  const img = row.querySelector(".social-icon img");
  const value = row.querySelector('[data-k="icon"]').value.trim();
  const src = iconPreviewUrl(value);
  if (!src) {
    img.hidden = true;
    img.removeAttribute("src");
    return;
  }
  img.hidden = false;
  img.onerror = () => {
    img.hidden = true;
  };
  img.src = src;
}

function renderSocialLinks(list) {
  const host = $("#socialLinks");
  host.innerHTML = "";
  const items = Array.isArray(list) ? list : [];
  if (!items.length) {
    host.innerHTML = '<p class="muted social-empty">还没有社交链接，点右上角「添加一条」，或用下面的快捷按钮。</p>';
    return;
  }
  items.forEach((item) => {
    const row = createSocialRow(item);
    host.appendChild(row);
    refreshSocialPreview(row);
  });
}

function collectSocialLinks() {
  return $$("#socialLinks .social-row")
    .map((row) => ({
      icon: row.querySelector('[data-k="icon"]').value.trim(),
      name: row.querySelector('[data-k="name"]').value.trim(),
      url: row.querySelector('[data-k="url"]').value.trim(),
    }))
    .filter((item) => item.url || item.name)
    .map((item) => ({
      name: item.name || item.url,
      icon: item.icon || "material-symbols:link",
      url: item.url || "#",
    }));
}

/* ---- 图标名校验：拼错会让整站构建失败，保存前先问一下 Iconify ---- */

const ICON_SETS = ["fa6-brands", "fa6-solid", "fa6-regular", "simple-icons", "material-symbols", "mdi"];
const iconCache = new Map();

async function iconExists(icon) {
  const name = String(icon || "").trim();
  if (!/^[a-z0-9-]+:[a-z0-9-]+$/i.test(name)) return false;
  const set = name.split(":")[0];
  if (!ICON_SETS.includes(set)) return false;
  if (iconCache.has(name)) return iconCache.get(name);
  const ok = await fetch(`https://api.iconify.design/${name.replace(":", "/")}.svg?height=1`)
    .then((r) => r.ok)
    .catch(() => true); // 网络不通时不拦人
  iconCache.set(name, ok);
  return ok;
}

async function validateSocialIcons() {
  const rows = $$("#socialLinks .social-row");
  const bad = [];
  for (const row of rows) {
    const input = row.querySelector('[data-k="icon"]');
    const value = input.value.trim();
    if (!value) continue;
    const ok = await iconExists(value);
    row.classList.toggle("invalid", !ok);
    input.title = ok ? "" : "图标不存在，换个名字试试";
    if (!ok) bad.push(value);
  }
  return bad;
}

$("#addSocial").addEventListener("click", () => {
  const host = $("#socialLinks");
  const empty = host.querySelector(".social-empty");
  if (empty) empty.remove();
  const row = createSocialRow();
  host.appendChild(row);
  row.querySelector('[data-k="icon"]').focus();
});

$("#socialLinks").addEventListener("input", (e) => {
  const row = e.target.closest(".social-row");
  if (row && e.target.matches('[data-k="icon"]')) {
    refreshSocialPreview(row);
    row.classList.remove("invalid");
  }
});

// 图标名填完就查一次，错了立刻标红
$("#socialLinks").addEventListener(
  "blur",
  (e) => {
    if (!e.target.matches('[data-k="icon"]')) return;
    const row = e.target.closest(".social-row");
    const value = e.target.value.trim();
    if (!value) return;
    iconExists(value).then((ok) => {
      row.classList.toggle("invalid", !ok);
      e.target.title = ok ? "" : "图标不存在，换个名字试试";
    });
  },
  true,
);

$("#socialLinks").addEventListener("click", (e) => {
  const rm = e.target.closest("[data-rm]");
  if (!rm) return;
  rm.closest(".social-row").remove();
  if (!$("#socialLinks").querySelector(".social-row")) {
    $("#socialLinks").innerHTML = '<p class="muted social-empty">还没有社交链接，点右上角「添加一条」，或用下面的快捷按钮。</p>';
  }
});

$$(".preset-row [data-preset]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const preset = SOCIAL_PRESETS[btn.dataset.preset];
    if (!preset) return;
    const host = $("#socialLinks");
    const empty = host.querySelector(".social-empty");
    if (empty) empty.remove();
    const row = createSocialRow(preset);
    host.appendChild(row);
    refreshSocialPreview(row);
    toast(`已添加「${preset.name}」，记得改成你自己的地址`);
    host.lastElementChild.querySelector('[data-k="url"]').focus();
  });
});

$("#saveSite").addEventListener("click", async () => {
  try {
    const bad = await validateSocialIcons();
    if (bad.length) {
      return toast(`图标不存在：${bad.join("、")}，改好再保存（拼错会导致线上构建失败）`, "error");
    }
    await saveSettings();
    toast("站点设置已保存，发布后生效");
  } catch (e) {
    toast(e.message, "error");
  }
});

/* ---------------- 形象 ---------------- */

function renderBanners() {
  const s = state.settings || {};
  const draw = (host, list, key) => {
    host.innerHTML = (list || [])
      .map(
        (url, i) => `<div class="banner-item">
          <img src="${esc(url)}" alt="">
          <button data-rm="${key}:${i}" title="移除">×</button>
        </div>`,
      )
      .join("");
  };
  draw($("#bannerDesktop"), s.bannerDesktop, "bannerDesktop");
  draw($("#bannerMobile"), s.bannerMobile, "bannerMobile");
}

$("#bannerDesktop").addEventListener("click", (e) => removeBanner(e));
$("#bannerMobile").addEventListener("click", (e) => removeBanner(e));

async function removeBanner(e) {
  const btn = e.target.closest("[data-rm]");
  if (!btn) return;
  const [key, idx] = btn.dataset.rm.split(":");
  const next = { ...(state.settings || {}) };
  next[key] = (next[key] || []).filter((_, i) => i !== Number(idx));
  try {
    await saveSettings(next);
    fillSettings(state.settings);
    toast("已移除，发布后生效");
  } catch (err) {
    toast(err.message, "error");
  }
}

async function uploadImages(files, kind, key) {
  if (!files.length) return;
  const urls = [];
  for (const file of files) {
    const data = await readFileAsDataURL(file);
    const r = await api("/api/upload", { method: "POST", body: JSON.stringify({ kind, name: file.name, data }) });
    urls.push(r.url);
  }
  const next = { ...(state.settings || {}) };
  next[key] = [...(next[key] || []), ...urls];
  await saveSettings(next);
  fillSettings(state.settings);
  toast(`已添加 ${urls.length} 张，发布后生效`);
}

$("#pickAvatar").addEventListener("click", () => $("#avatarFile").click());
$("#avatarFile").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const data = await readFileAsDataURL(file);
    const r = await api("/api/upload", { method: "POST", body: JSON.stringify({ kind: "avatar", name: file.name, data }) });
    await saveSettings({ ...(state.settings || {}), avatar: r.url });
    fillSettings(state.settings);
    toast("头像已更新，发布后生效");
  } catch (err) {
    toast(err.message, "error");
  } finally {
    e.target.value = "";
  }
});

$("#pickBanner").addEventListener("click", () => $("#bannerFile").click());
$("#pickBannerM").addEventListener("click", () => $("#bannerMFile").click());
$("#bannerFile").addEventListener("change", (e) => uploadImages([...e.target.files], "banner", "bannerDesktop").catch((err) => toast(err.message, "error")));
$("#bannerMFile").addEventListener("change", (e) => uploadImages([...e.target.files], "banner", "bannerMobile").catch((err) => toast(err.message, "error")));

$("#saveLook").addEventListener("click", async () => {
  try {
    await saveSettings();
    toast("形象设置已保存");
  } catch (e) {
    toast(e.message, "error");
  }
});

/* ---------------- 发布 ---------------- */

async function loadStatus() {
  const host = $("#gitStatus");
  try {
    const st = await api("/api/status");
    if (!st.dirty) {
      host.innerHTML = `<b>没有未提交的改动</b><div class="muted">分支：${esc(st.branch)}</div>`;
      return;
    }
    host.innerHTML = `<b>${st.dirty} 个文件有改动</b>
      <div class="muted">分支：${esc(st.branch)}</div>
      <ul class="files">${st.files.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>`;
  } catch (e) {
    host.textContent = e.message;
  }
}

$("#refreshStatus").addEventListener("click", loadStatus);

$("#publish").addEventListener("click", async () => {
  const btn = $("#publish");
  btn.disabled = true;
  btn.textContent = "发布中…";
  try {
    const r = await api("/api/publish", { method: "POST", body: JSON.stringify({ message: $("#commitMsg").value.trim() }) });
    const log = $("#publishLog");
    log.hidden = false;
    log.textContent = (r.log || []).join("\n\n");
    toast(r.nothing ? "没有需要发布的变化" : "已推送，1–2 分钟后线上更新");
    loadStatus();
  } catch (e) {
    const log = $("#publishLog");
    log.hidden = false;
    log.textContent = e.message;
    toast(e.message, "error");
  } finally {
    btn.disabled = false;
    btn.textContent = "提交并发布";
  }
});

/* ---------------- 相册 ---------------- */

function albumPublicUrl(id) {
  return `${LIVE}/albums/${encodeURIComponent(id)}/`;
}

async function loadAlbums() {
  const host = $("#albumList");
  if (!host) return;
  try {
    const { albums } = await api("/api/albums");
    state.albums = albums || [];
    renderAlbums();
  } catch (e) {
    host.innerHTML = `<div class="card muted">${esc(e.message)}</div>`;
    toast(e.message, "error");
  }
}

function renderAlbums() {
  const host = $("#albumList");
  if (!state.albums.length) {
    host.innerHTML =
      '<div class="card muted">还没有相册。点右上角「新建相册」创建第一本吧；外链图片地址怎么写见 docs/相册与游戏记录-添加指南.md。</div>';
    return;
  }
  host.innerHTML = state.albums
    .map((a) => {
      const info = a.info || {};
      const local = a.mode !== "external";
      const cover = info.cover
        ? `<img class="thumb" src="${esc(info.cover)}" alt="" loading="lazy">`
        : `<span class="thumb thumb-empty">册</span>`;
      const badges = [
        local ? '<span class="badge">本地模式 · 只读</span>' : "",
        info.hidden ? '<span class="badge">隐藏</span>' : "",
        a.error ? `<span class="badge warn">${esc(a.error)}</span>` : "",
      ].join("");
      return `<div class="post-row">
        ${cover}
        <div class="post-main">
          <div class="post-title">${esc(info.title || a.id)}</div>
          <div class="post-meta">
            <span>/albums/${esc(a.id)}/</span>
            <span>${a.photoCount} 张</span>
            ${info.date ? `<span>${esc(info.date)}</span>` : ""}
            ${info.layout ? `<span>${esc(info.layout)} · ${esc(info.columns || 3)} 列</span>` : ""}
            ${badges}
          </div>
        </div>
        <div class="post-actions">
          <button class="btn small" data-album-edit="${esc(a.id)}" ${a.editable ? "" : "disabled"}>编辑</button>
          <a class="btn small" href="${albumPublicUrl(a.id)}" target="_blank" rel="noopener">查看</a>
          <button class="btn small danger" data-album-del="${esc(a.id)}">删除</button>
        </div>
      </div>`;
    })
    .join("");
}

function showAlbumEditor(show) {
  $("#albumEditor").hidden = !show;
  document.body.style.overflow = show ? "hidden" : "";
}

function albumPhotoRow(photo = {}) {
  const row = document.createElement("div");
  row.className = "photo-row";
  row.innerHTML = `<span class="photo-no">1</span>
    <input class="input ph-src" placeholder="图片地址 https://..." value="${esc(photo.src || "")}" spellcheck="false">
    <input class="input ph-title" placeholder="标题（可选）" value="${esc(photo.title || "")}">
    <input class="input ph-alt" placeholder="替代文字 alt（可选）" value="${esc(photo.alt || "")}">
    <button class="btn small danger" type="button" data-remove-photo title="删除这张">×</button>`;
  row.querySelector("[data-remove-photo]").addEventListener("click", () => {
    row.remove();
    renumberAlbumPhotos();
  });
  return row;
}

function renumberAlbumPhotos() {
  $$("#albumPhotos .photo-row").forEach((row, i) => {
    row.querySelector(".photo-no").textContent = String(i + 1);
  });
}

function syncAlbumCoverPreview() {
  const v = $("#a-cover").value.trim();
  const img = $("#a-coverPreview");
  if (v) img.src = v;
  else img.removeAttribute("src");
  $("#albumIdPreview").textContent = $("#a-id").value.trim() || "…";
}

function openAlbumEditor(id) {
  const album = id ? state.albums.find((a) => a.id === id) : null;
  state.editingAlbum = album ? album.id : "";
  const info = album?.info || {};
  $("#albumEditorTitle").textContent = album ? `编辑相册 · ${info.title || album.id}` : "新建相册";
  $("#a-id").value = album ? album.id : "";
  $("#a-id").readOnly = !!album;
  $("#a-title").value = info.title || "";
  $("#a-desc").value = info.description || "";
  $("#a-date").value = info.date || "";
  $("#a-location").value = info.location || "";
  $("#a-tags").value = Array.isArray(info.tags) ? info.tags.join(", ") : "";
  $("#a-layout").value = info.layout === "masonry" ? "masonry" : "grid";
  const cols = Number(info.columns);
  $("#a-columns").value = String([2, 3, 4].includes(cols) ? cols : 3);
  $("#a-hidden").checked = !!info.hidden;
  $("#a-cover").value = info.cover || "";
  const host = $("#albumPhotos");
  host.innerHTML = "";
  const photos = Array.isArray(info.photos) ? info.photos : [];
  photos.forEach((p) => host.appendChild(albumPhotoRow(p)));
  if (!photos.length) host.appendChild(albumPhotoRow({}));
  renumberAlbumPhotos();
  syncAlbumCoverPreview();
  showAlbumEditor(true);
}

$("#newAlbum").addEventListener("click", () => openAlbumEditor(null));
$("#refreshAlbums").addEventListener("click", loadAlbums);
$$("[data-album-close]").forEach((el) => el.addEventListener("click", () => showAlbumEditor(false)));
$("#addAlbumPhoto").addEventListener("click", () => {
  $("#albumPhotos").appendChild(albumPhotoRow({}));
  renumberAlbumPhotos();
});
$("#a-cover").addEventListener("input", syncAlbumCoverPreview);
$("#a-id").addEventListener("input", () => {
  $("#albumIdPreview").textContent = $("#a-id").value.trim() || "…";
});

$("#albumList").addEventListener("click", async (e) => {
  const edit = e.target.closest("[data-album-edit]");
  const del = e.target.closest("[data-album-del]");
  if (edit) return openAlbumEditor(edit.dataset.albumEdit);
  if (del) {
    const id = del.dataset.albumDel;
    if (!confirm(`删除相册「${id}」？\n整个文件夹会移到 admin/trash/albums/，可以找回。`)) return;
    try {
      await api("/api/album?id=" + encodeURIComponent(id), { method: "DELETE" });
      toast("已删除（可在 admin/trash/albums 找回）");
      loadAlbums();
    } catch (err) {
      toast(err.message, "error");
    }
  }
});

$("#saveAlbum").addEventListener("click", async () => {
  const id = state.editingAlbum || $("#a-id").value.trim();
  const info = {
    title: $("#a-title").value.trim(),
    description: $("#a-desc").value.trim(),
    date: $("#a-date").value,
    location: $("#a-location").value.trim(),
    tags: $("#a-tags")
      .value.split(/[,，]/)
      .map((x) => x.trim())
      .filter(Boolean),
    layout: $("#a-layout").value,
    columns: Number($("#a-columns").value),
    hidden: $("#a-hidden").checked,
    cover: $("#a-cover").value.trim(),
    photos: $$("#albumPhotos .photo-row").map((row) => ({
      src: row.querySelector(".ph-src").value.trim(),
      title: row.querySelector(".ph-title").value.trim(),
      alt: row.querySelector(".ph-alt").value.trim(),
    })),
  };
  try {
    await api("/api/album", { method: "POST", body: JSON.stringify({ id, info }) });
    showAlbumEditor(false);
    toast("相册已保存，记得去「发布上线」");
    loadAlbums();
  } catch (err) {
    toast(err.message, "error");
  }
});

/* ---------------- 游戏记录 ---------------- */

const GAME_STATUS = {
  playing: { label: "在玩", color: "#22c55e" },
  completed: { label: "已通关", color: "#f59e0b" },
  shelved: { label: "搁置", color: "#94a3b8" },
  wishlist: { label: "想玩", color: "#8b5cf6" },
  dropped: { label: "弃坑", color: "#ef4444" },
};
const LEVEL_STATUS = {
  cleared: { label: "已通关", color: "#22c55e" },
  "in-progress": { label: "挑战中", color: "#3b82f6" },
  dropped: { label: "已放弃", color: "#ef4444" },
  todo: { label: "待挑战", color: "#94a3b8" },
};
const LEVEL_STATUS_OPTIONS = ["cleared", "in-progress", "dropped", "todo"];

// 难度分档（和 src/data/games.ts 的 difficultyTiers 保持一致：1–100 的数字，100 是「离谱」）
const DIFFICULTY_TIERS = [
  { min: 1, max: 9, label: "新手", color: "#15803d" },
  { min: 10, max: 19, label: "简单", color: "#16a34a" },
  { min: 20, max: 29, label: "中等", color: "#65a30d" },
  { min: 30, max: 39, label: "进阶", color: "#ca8a04" },
  { min: 40, max: 49, label: "挑战", color: "#d97706" },
  { min: 50, max: 59, label: "历练", color: "#ea580c" },
  { min: 60, max: 69, label: "受苦", color: "#dc2626" },
  { min: 70, max: 79, label: "噩梦", color: "#b91c1c" },
  { min: 80, max: 89, label: "地狱", color: "#991b1b" },
  { min: 90, max: 99, label: "炼狱", color: "#7f1d1d" },
  { min: 100, max: 100, label: "离谱", color: "#ec4899" },
];
function difficultyTier(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 1 || n > 100) return null;
  return DIFFICULTY_TIERS.find((t) => n >= t.min && n <= t.max) || null;
}
const BLANK_COVER =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='68'%3E%3Crect width='100%25' height='100%25' fill='%23eef3fb'/%3E%3Ctext x='50%25' y='55%25' font-size='11' fill='%238b98ab' text-anchor='middle'%3E封面%3C/text%3E%3C/svg%3E";

function fmtMinutes(min) {
  const t = Math.round(Number(min) || 0);
  if (t <= 0) return "";
  const h = Math.floor(t / 60);
  const m = t % 60;
  if (h > 0 && m > 0) return `${h} 小时 ${m} 分`;
  if (h > 0) return `${h} 小时`;
  return `${m} 分钟`;
}

async function saveGames(games) {
  const r = await api("/api/games", { method: "POST", body: JSON.stringify({ games }) });
  state.games = r.games || games;
  renderGames();
}

async function loadGames() {
  const host = $("#gameList");
  if (!host) return;
  try {
    const r = await api("/api/games");
    state.games = r.games || [];
    renderGames();
  } catch (e) {
    state.games = [];
    host.innerHTML = `<div class="card muted">读取失败：${esc(e.message)}</div>`;
    toast(e.message, "error");
  }
}

function gameLevelsBrief(game) {
  const levels = Array.isArray(game.levels) ? game.levels : [];
  if (!levels.length) return "";
  const cleared = levels.filter((lv) => lv.status === "cleared").length;
  return `关卡 ${levels.length} 条 · 已通关 ${cleared} 条`;
}

function renderGames() {
  const host = $("#gameList");
  if (!state.games.length) {
    host.innerHTML =
      '<div class="card muted">还没有游戏记录。点右上角「新建游戏」添加第一款吧；一个游戏下可以加任意多个关卡记录。</div>';
    return;
  }
  host.innerHTML = state.games
    .map((g, i) => {
      const st = GAME_STATUS[g.status] || { label: g.status, color: "#94a3b8" };
      const cover = g.cover
        ? `<img class="thumb" src="${esc(g.cover)}" alt="" loading="lazy">`
        : `<span class="thumb thumb-empty">游</span>`;
      const meta = [
        `<span class="badge" style="color:${st.color};border-color:${st.color}66">${esc(st.label)}</span>`,
      ];
      if (g.startDate) meta.push(`<span>${esc(g.startDate)}${g.endDate ? " → " + esc(g.endDate) : ""}</span>`);
      if (typeof g.rating === "number") meta.push(`<span>★ ${g.rating}</span>`);
      if (typeof g.hours === "number") meta.push(`<span>${g.hours} 小时</span>`);
      if (g.platform) meta.push(`<span>${esc(g.platform)}</span>`);
      const brief = gameLevelsBrief(g);
      if (brief) meta.push(`<span class="lv-brief">${esc(brief)}</span>`);
      return `<div class="post-row" data-game-idx="${i}">
        ${cover}
        <div class="post-main">
          <div class="post-title">${esc(g.title)}${
            g.originalTitle ? ` <span class="muted">· ${esc(g.originalTitle)}</span>` : ""
          }</div>
          <div class="post-meta">${meta.join("")}</div>
        </div>
        <div class="post-actions">
          <button class="btn small" data-game-move="-1" title="上移" ${i === 0 ? "disabled" : ""}>↑</button>
          <button class="btn small" data-game-move="1" title="下移" ${
            i === state.games.length - 1 ? "disabled" : ""
          }>↓</button>
          <button class="btn small" data-game-edit="${i}">编辑</button>
          <a class="btn small" href="${LIVE}/games/" target="_blank" rel="noopener">查看</a>
          <button class="btn small danger" data-game-del="${i}">删除</button>
        </div>
      </div>`;
    })
    .join("");
}

function showGameEditor(show) {
  $("#gameEditor").hidden = !show;
  document.body.style.overflow = show ? "hidden" : "";
}

function levelRow(level = {}) {
  const el = document.createElement("div");
  el.className = "level-edit";
  const status = level.status || "cleared";
  const num = (v) => (typeof v === "number" && Number.isFinite(v) ? String(v) : "");
  const options = LEVEL_STATUS_OPTIONS.map(
    (k) => `<option value="${k}" ${status === k ? "selected" : ""}>${LEVEL_STATUS[k].label}（${k}）</option>`
  ).join("");
  el.innerHTML = `<div class="level-edit-head">
      <b>关卡 <span class="lv-no">1</span></b>
      <span class="spacer"></span>
      <button class="btn small" type="button" data-lv-move="-1" title="上移">↑</button>
      <button class="btn small" type="button" data-lv-move="1" title="下移">↓</button>
      <button class="btn small danger" type="button" data-lv-remove title="删除这一关">×</button>
    </div>
    <div class="grid2">
      <label>关卡名 *<input class="input lv-name" value="${esc(level.name || "")}" placeholder="第一章 · 被遗忘的城市"></label>
      <label>难度（1–100 的数字）
        <span class="lv-diff-wrap">
          <input class="input lv-difficulty" type="number" min="1" max="100" step="1" placeholder="85" value="${esc(
            typeof level.difficulty === "number" ? String(level.difficulty) : level.difficulty || ""
          )}">
          <span class="lv-diff-badge" hidden></span>
        </span>
        <span class="lv-diff-quick" aria-label="快捷难度">
          ${[10, 20, 30, 40, 50, 60, 70, 80, 90, 100]
            .map((n) => `<button class="lv-diff-preset" type="button" data-diff="${n}" title="设为 ${n}">${n}</button>`)
            .join("")}
        </span>
      </label>
    </div>
    <div class="grid4">
      <label>通关状态<select class="input lv-status">${options}</select></label>
      <label>通关时长（分钟）<input class="input lv-time" type="number" min="0" step="1" value="${num(
        level.clearTime
      )}"></label>
      <label>死亡次数<input class="input lv-deaths" type="number" min="0" step="1" value="${num(
        level.deaths
      )}"></label>
      <label>日期<input class="input lv-date" type="date" value="${esc(level.date || "")}"></label>
    </div>
    <label>备注<input class="input lv-note" value="${esc(level.note || "")}" placeholder="草莓没拿全"></label>
    <div class="lv-extra">
      <label>这一关的封面（可空，外链或上传）</label>
      <div class="lv-cover-row">
        <img class="cover lv-cover-img" alt="" src="${esc(level.cover || BLANK_COVER)}">
        <input class="input lv-cover" value="${esc(level.cover || "")}" placeholder="https://.../cover.jpg">
        <button class="btn small lv-cover-pick" type="button">上传封面</button>
        <input class="lv-cover-file" type="file" accept="image/*" hidden>
      </div>
      <label>B 站视频链接（可空）<input class="input lv-video" value="${esc(level.video || "")}" placeholder="https://www.bilibili.com/video/BV..."></label>
    </div>`;
  return el;
}

function levelDraftFromRow(row) {
  const numVal = (sel) => {
    const v = row.querySelector(sel).value.trim();
    return v === "" ? undefined : Number(v);
  };
  const draft = {
    name: row.querySelector(".lv-name").value.trim(),
    difficulty: numVal(".lv-difficulty"),
    clearTime: numVal(".lv-time"),
    deaths: numVal(".lv-deaths"),
    status: row.querySelector(".lv-status").value,
    date: row.querySelector(".lv-date").value,
    note: row.querySelector(".lv-note").value.trim(),
  };
  const cover = row.querySelector(".lv-cover").value.trim();
  if (cover) draft.cover = cover;
  const video = row.querySelector(".lv-video").value.trim();
  if (video) draft.video = video;
  return draft;
}

function refreshLevelsUi() {
  const rows = $$("#gameLevels .level-edit");
  rows.forEach((row, i) => {
    row.querySelector(".lv-no").textContent = String(i + 1);
    const badge = row.querySelector(".lv-diff-badge");
    const score = Number(row.querySelector(".lv-difficulty").value);
    const tier = difficultyTier(score);
    if (tier) {
      badge.hidden = false;
      badge.textContent = `${tier.label} · ${Math.round(score)}`;
      badge.style.color = tier.color;
      badge.style.background = tier.color + "1f";
      badge.style.borderColor = tier.color + "55";
    } else {
      badge.hidden = true;
      badge.textContent = "";
    }
    const coverUrl = row.querySelector(".lv-cover").value.trim();
    row.querySelector(".lv-cover-img").src = coverUrl || BLANK_COVER;
  });
  const levels = rows.map(levelDraftFromRow);
  const total = levels.length;
  const cleared = levels.filter((lv) => lv.status === "cleared").length;
  const deaths = levels.reduce((sum, lv) => sum + (Number(lv.deaths) || 0), 0);
  const minutes = levels.reduce((sum, lv) => sum + (Number(lv.clearTime) || 0), 0);
  $("#levelSummary").textContent = total
    ? `共 ${total} 关 · 已通关 ${cleared} 关 · 累计死亡 ${deaths} 次 · 通关时长 ${fmtMinutes(minutes) || "0 分钟"}`
    : "还没有关卡记录。点右上角「＋ 添加关卡」可以给这个游戏加关卡。";
}

function syncGameCoverPreview() {
  const v = $("#g-cover").value.trim();
  const img = $("#g-coverPreview");
  if (v) img.src = v;
  else img.removeAttribute("src");
}

function openGameEditor(index) {
  const game = index === null || index === undefined ? null : state.games[index];
  state.editingGame = game ? String(index) : "";
  const g = game || { status: "completed", startDate: today() };
  $("#gameEditorTitle").textContent = game ? `编辑游戏 · ${game.title}` : "新建游戏";
  $("#g-title").value = g.title || "";
  $("#g-originalTitle").value = g.originalTitle || "";
  $("#g-id").value = g.id || "";
  $("#g-id").readOnly = !!game;
  $("#g-status").value = g.status || "completed";
  $("#g-platform").value = g.platform || "";
  $("#g-startDate").value = g.startDate || today();
  $("#g-endDate").value = g.endDate || "";
  $("#g-rating").value = typeof g.rating === "number" ? String(g.rating) : "";
  $("#g-hours").value = typeof g.hours === "number" ? String(g.hours) : "";
  $("#g-genres").value = Array.isArray(g.genres) ? g.genres.join(", ") : "";
  $("#g-cover").value = g.cover || "";
  $("#g-linkName").value = g.link?.name || "";
  $("#g-linkUrl").value = g.link?.url || "";
  $("#g-video").value = g.video || "";
  $("#g-desc").value = g.description || "";
  $("#g-highlights").value = Array.isArray(g.highlights) ? g.highlights.join("\n") : "";
  const host = $("#gameLevels");
  host.innerHTML = "";
  (Array.isArray(g.levels) ? g.levels : []).forEach((lv) => host.appendChild(levelRow(lv)));
  refreshLevelsUi();
  syncGameCoverPreview();
  showGameEditor(true);
}

$("#newGame").addEventListener("click", () => openGameEditor(null));
$("#refreshGames").addEventListener("click", loadGames);
$$("[data-game-close]").forEach((el) => el.addEventListener("click", () => showGameEditor(false)));
$("#g-cover").addEventListener("input", syncGameCoverPreview);
$("#addLevel").addEventListener("click", () => {
  $("#gameLevels").appendChild(levelRow({ status: "cleared" }));
  refreshLevelsUi();
});
$("#gameLevels").addEventListener("input", refreshLevelsUi);
$("#gameLevels").addEventListener("change", refreshLevelsUi);
$("#gameLevels").addEventListener("click", (e) => {
  const remove = e.target.closest("[data-lv-remove]");
  const move = e.target.closest("[data-lv-move]");
  if (!remove && !move) return;
  const row = e.target.closest(".level-edit");
  if (!row) return;
  if (remove) {
    row.remove();
  } else if (move) {
    const dir = Number(move.dataset.lvMove);
    const sibling = dir < 0 ? row.previousElementSibling : row.nextElementSibling;
    if (sibling) {
      if (dir < 0) sibling.before(row);
      else sibling.after(row);
    }
  }
  refreshLevelsUi();
});

$("#gameLevels").addEventListener("click", (e) => {
  const preset = e.target.closest(".lv-diff-preset");
  if (preset) {
    const row = preset.closest(".level-edit");
    row.querySelector(".lv-difficulty").value = preset.dataset.diff;
    refreshLevelsUi();
    return;
  }
  const pick = e.target.closest(".lv-cover-pick");
  if (!pick) return;
  const fileInput = pick.closest(".level-edit").querySelector(".lv-cover-file");
  if (fileInput) fileInput.click();
});
$("#gameLevels").addEventListener("change", async (e) => {
  const input = e.target.closest(".lv-cover-file");
  if (!input || !input.files || !input.files[0]) return;
  const file = input.files[0];
  const row = input.closest(".level-edit");
  try {
    const data = await readFileAsDataURL(file);
    const slug = $("#g-id").value.trim() || slugify($("#g-title").value.trim()) || "game";
    const r = await api("/api/upload", { method: "POST", body: JSON.stringify({ kind: "game", name: file.name, data, slug }) });
    row.querySelector(".lv-cover").value = r.url;
    refreshLevelsUi();
    toast("关卡封面上传成功");
  } catch (err) {
    toast(err.message, "error");
  } finally {
    input.value = "";
  }
});

$("#gameList").addEventListener("click", async (e) => {
  const edit = e.target.closest("[data-game-edit]");
  const del = e.target.closest("[data-game-del]");
  const move = e.target.closest("[data-game-move]");
  if (edit) return openGameEditor(Number(edit.dataset.gameEdit));
  if (move) {
    const i = Number(move.closest("[data-game-idx]").dataset.gameIdx);
    const j = i + Number(move.dataset.gameMove);
    if (j < 0 || j >= state.games.length) return;
    const next = [...state.games];
    [next[i], next[j]] = [next[j], next[i]];
    try {
      await saveGames(next);
      toast("顺序已保存");
    } catch (err) {
      toast(err.message, "error");
    }
    return;
  }
  if (del) {
    const i = Number(del.dataset.gameDel);
    const game = state.games[i];
    if (!game) return;
    if (!confirm(`删除游戏记录「${game.title}」？\n这会直接改写 src/data/games.json（该游戏下的关卡记录也会一起删掉）。`)) return;
    try {
      await saveGames(state.games.filter((_, idx) => idx !== i));
      toast("已删除");
    } catch (err) {
      toast(err.message, "error");
    }
  }
});

$("#saveGame").addEventListener("click", async () => {
  const numOrUndef = (sel) => {
    const v = $(sel).value.trim();
    return v === "" ? undefined : Number(v);
  };
  const game = {
    title: $("#g-title").value.trim(),
    originalTitle: $("#g-originalTitle").value.trim(),
    status: $("#g-status").value,
    platform: $("#g-platform").value.trim(),
    genres: $("#g-genres")
      .value.split(/[,，]/)
      .map((x) => x.trim())
      .filter(Boolean),
    rating: numOrUndef("#g-rating"),
    hours: numOrUndef("#g-hours"),
    startDate: $("#g-startDate").value,
    endDate: $("#g-endDate").value,
    description: $("#g-desc").value.trim(),
    highlights: $("#g-highlights")
      .value.split(/\r?\n/)
      .map((x) => x.trim())
      .filter(Boolean),
    cover: $("#g-cover").value.trim(),
    video: $("#g-video").value.trim(),
    levels: $$("#gameLevels .level-edit").map(levelDraftFromRow),
  };
  const id = $("#g-id").value.trim();
  if (id) game.id = id;
  const linkName = $("#g-linkName").value.trim();
  const linkUrl = $("#g-linkUrl").value.trim();
  if (linkName || linkUrl) game.link = { name: linkName, url: linkUrl };
  const games = [...state.games];
  if (state.editingGame !== "") games[Number(state.editingGame)] = game;
  else games.push(game);
  try {
    await saveGames(games);
    showGameEditor(false);
    toast("游戏记录已保存，记得去「发布上线」");
  } catch (err) {
    toast(err.message, "error");
  }
});

/* ---------------- 启动 ---------------- */

(async function init() {
  await loadPosts();
  try {
    const s = await api("/api/settings");
    fillSettings(s);
  } catch (e) {
    toast(e.message, "error");
  }
  // 支持直接打开某个标签页，例如 http://127.0.0.1:4173/#site
  const tab = (location.hash || "").replace("#", "");
  if (tab) activateTab(tab);
})();
