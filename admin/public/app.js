const LIVE = "https://echozero01.github.io/Echo_Blog";
const state = { posts: [], settings: null, editingFile: "" };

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
