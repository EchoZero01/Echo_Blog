#!/usr/bin/env node
/**
 * 把旧站「备份全部」导出的 ZIP 迁移成 Mizuki 文章（含图片、视频、链接卡片）。
 *
 * 旧站备份 ZIP 结构：
 *   notes.json          # { accounts, notes:[...], todos, emojis }
 *   media/<id>.<ext>    # 图片 / 视频
 *   emoji/<id>.<ext>
 *
 * 用法：
 *   1) 先把 ZIP 解压到一个目录（右键“全部解压缩”即可）
 *   2) node scripts/import-backup.mjs "C:\path\to\解压目录"
 *
 * 可选参数：
 *   --out <dir>      文章输出目录，默认 src/content/posts
 *   --assets <dir>   媒体输出目录，默认 public/assets/posts
 *   --limit <n>      最多导入多少篇
 *   --no-media       只导文字，不复制媒体
 *   --overwrite      覆盖已存在的同名文章（默认跳过，避免冲掉你在后台的修改）
 *   --no-wallpaper   不自动设置壁纸
 *
 * 规则：
 *   - 图片、视频都复制到 public/assets/posts/<slug>/ 下，用站内相对路径引用；
 *     构建时会由 rehype-base-path 自动补上 base（GitHub Pages 子路径也不会 404）。
 *   - 文章只有一张图时，同时把它作为该文章的封面（列表卡片用）。
 *   - 整份备份只有一张图时，把它设为站点壁纸（首页横幅），除非已有自定义壁纸。
 */
import fs from "node:fs";
import path from "node:path";
import process from "node:process";

const args = process.argv.slice(2);
const dirArg = args.find((a) => !a.startsWith("--"));
const opt = (name, fallback = "") => {
	const i = args.indexOf(`--${name}`);
	return i >= 0 && args[i + 1] && !args[i + 1].startsWith("--") ? args[i + 1] : fallback;
};
const flag = (name) => args.includes(`--${name}`);

if (!dirArg) {
	console.error(
		'用法: node scripts/import-backup.mjs "解压后的备份目录" [--out src/content/posts] [--assets public/assets/posts] [--overwrite] [--no-wallpaper]',
	);
	process.exit(1);
}

const srcDir = path.resolve(dirArg);
const notesFile = path.join(srcDir, "notes.json");
if (!fs.existsSync(notesFile)) {
	console.error(`找不到 notes.json：${notesFile}\n请确认解压的是「澪音全量备份-*.zip」。`);
	process.exit(1);
}

const outDir = path.resolve(opt("out", "src/content/posts"));
const assetsDir = path.resolve(opt("assets", "public/assets/posts"));
const settingsFile = path.resolve("src/site-settings.json");
const limit = Number(opt("limit", "0")) || Number.POSITIVE_INFINITY;
const noMedia = flag("no-media");
const overwrite = flag("overwrite");
const noWallpaper = flag("no-wallpaper");

fs.mkdirSync(outDir, { recursive: true });
if (!noMedia) fs.mkdirSync(assetsDir, { recursive: true });

const data = JSON.parse(fs.readFileSync(notesFile, "utf8"));
const notes = Array.isArray(data.notes) ? data.notes : [];
const now = Date.now();

const clean = (s) => String(s || "").replace(/\r\n/g, "\n").trim();

const oneLine = (s) =>
	clean(s)
		.replace(/[#>*_`[\]]/g, "")
		.replace(/\s+/g, " ")
		.trim();

const slugify = (title, date, i) => {
	const ascii = title
		.toLowerCase()
		.replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-")
		.replace(/^-+|-+$/g, "")
		.slice(0, 40);
	return `${date || "undated"}-${ascii || "thought"}-${String(i + 1).padStart(2, "0")}`;
};

const q = (v) =>
	String(v == null ? "" : v)
		.replace(/[\r\n]+/g, " ")
		.replace(/"/g, "'")
		.replace(/[{}]/g, "")
		.trim();

const assetsUrl = (slug, file) => `/assets/posts/${slug}/${file}`;

async function grabImage(url, dest) {
	if (!url || !/^https?:/i.test(url)) return "";
	try {
		const res = await fetch(url, {
			headers: { "User-Agent": "Mozilla/5.0", Referer: "https://www.bilibili.com/" },
			redirect: "follow",
		});
		if (!res.ok) return "";
		const buf = Buffer.from(await res.arrayBuffer());
		// 有的图床失败时返回极小的占位图，直接丢弃
		if (buf.length < 500) return "";
		fs.mkdirSync(path.dirname(dest), { recursive: true });
		fs.writeFileSync(dest, buf);
		return dest;
	} catch {
		return "";
	}
}

/**
 * 旧站把链接解析成了结构化数据（song / playlist / bili），
 * 这里转成 ::netease / ::bili 指令，由 Astro 构建时渲染成静态卡片。
 * 卡片封面尽量下载到本地（B 站图片有防盗链，远程直链在浏览器里会 403）。
 */
async function cardFromLink(link, slug) {
	const url = String(link.url || "");
	const b = link.bili;
	if (b && b.bvid) {
		let pic = q(b.pic);
		if (!noMedia && pic) {
			const local = await grabImage(pic, path.join(assetsDir, slug, `cover-bili-${q(b.bvid)}.jpg`));
			// 下载失败就别硬留远程链接：B 站会 403，卡片会露出破图；留空则显示占位块
			pic = local ? assetsUrl(slug, `cover-bili-${q(b.bvid)}.jpg`) : "";
		}
		return `\n\n::bili{bvid="${q(b.bvid)}" title="${q(link.title)}" pic="${pic}" owner="${q(b.owner)}" duration="${q(b.duration)}" url="${q(url)}"}\n`;
	}
	const s = link.song;
	if (s && s.id) {
		let cover = q(s.cover);
		if (!noMedia && cover) {
			const local = await grabImage(cover, path.join(assetsDir, slug, `cover-song-${q(s.id)}.jpg`));
			if (local) cover = assetsUrl(slug, `cover-song-${q(s.id)}.jpg`);
		}
		return `\n\n::netease{type="song" id="${q(s.id)}" title="${q(s.title || link.title)}" artist="${q(s.artist)}" album="${q(s.album)}" cover="${cover}" url="${q(url)}"}\n`;
	}
	const p = link.playlist;
	if (p && p.id) {
		let cover = (Array.isArray(p.songs) && p.songs[0] && p.songs[0].cover) || "";
		if (!noMedia && cover) {
			const local = await grabImage(cover, path.join(assetsDir, slug, `cover-playlist-${q(p.id)}.jpg`));
			if (local) cover = assetsUrl(slug, `cover-playlist-${q(p.id)}.jpg`);
		}
		return `\n\n::netease{type="playlist" id="${q(p.id)}" title="${q(p.name || link.title)}" count="${q(p.songCount)}" cover="${q(cover)}" url="${q(url)}"}\n`;
	}
	if (url) return `\n\n链接：[${oneLine(link.title) || url}](${url})\n`;
	return "";
}

const used = new Set();
const allImages = new Set();
let created = 0;
let skipped = 0;
let skippedLocked = 0;
let mediaCount = 0;

for (const [i, n] of notes.slice(0, limit).entries()) {
	// 时间胶囊：未到期且未解锁的跳过
	if (n.unlockAt && n.unlockAt > now && !n.unlockedAt) {
		skippedLocked++;
		continue;
	}

	const title = clean(n.title) || oneLine(n.body).slice(0, 30) || "无标题";
	const date = clean(n.createdAt).slice(0, 10) || new Date().toISOString().slice(0, 10);
	const tags = (Array.isArray(n.tags) ? n.tags : []).filter(Boolean).slice(0, 8);
	const slug = slugify(title, date, i);

	if (used.has(slug)) continue;
	used.add(slug);

	const targetFile = path.join(outDir, `${slug}.md`);
	const media = Array.isArray(n.media) ? n.media : [];

	// 先登记已有媒体：即使这篇文章之前导过、这次跳过，也要能统计「整份备份有几张图」
	for (const m of media) {
		if (!m || !m.file) continue;
		const isVideo = m.kind === "video" || /\.(mp4|webm|mov|m4v|ogv)$/i.test(m.file);
		if (isVideo) continue;
		const fileName = `${m.id || path.basename(m.file, path.extname(m.file))}${path.extname(m.file)}`;
		if (fs.existsSync(path.join(assetsDir, slug, fileName))) {
			allImages.add(assetsUrl(slug, fileName));
		}
	}

	if (fs.existsSync(targetFile) && !overwrite) {
		skipped++;
		continue;
	}

	const body = clean(n.body);
	let extra = "";

	const copiedImages = [];
	const copiedVideos = [];
	for (const m of media) {
		if (!m || !m.file) continue;
		const from = path.join(srcDir, m.file);
		if (!fs.existsSync(from)) continue;
		const isVideo = m.kind === "video" || /\.(mp4|webm|mov|m4v|ogv)$/i.test(m.file);
		if (noMedia) {
			extra += `\n\n> [${isVideo ? "视频" : "图片"}] ${m.name || ""}\n`;
			continue;
		}
		const dirOut = path.join(assetsDir, slug);
		fs.mkdirSync(dirOut, { recursive: true });
		const fileName = `${m.id || path.basename(m.file, path.extname(m.file))}${path.extname(m.file)}`;
		fs.copyFileSync(from, path.join(dirOut, fileName));
		const url = assetsUrl(slug, fileName);
		if (isVideo) {
			extra += `\n\n<video class="post-video" controls preload="metadata" playsinline src="${url}"></video>\n`;
			copiedVideos.push(url);
		} else {
			extra += `\n\n![](${url})\n`;
			copiedImages.push(url);
			allImages.add(url);
		}
		mediaCount++;
	}

	if (n.link) extra += await cardFromLink(n.link, slug);

	if (n.pinned) extra += "\n\n> 置顶于旧站\n";

	// 只有一张图 → 顺手当作这篇文章的封面，列表和分享卡更好看
	const onlyImage = copiedImages.length === 1 && copiedVideos.length === 0 ? copiedImages[0] : "";

	const desc = oneLine(body).slice(0, 90);
	const yaml = [
		"---",
		`title: "${title.replace(/"/g, '\\"')}"`,
		`published: ${date}`,
		`description: "${desc.replace(/"/g, '\\"')}"`,
		`tags: [${tags.map((t) => `"${String(t).replace(/"/g, '\\"')}"`).join(", ")}]`,
		`category: "${String(tags[0] || "想法").replace(/"/g, '\\"')}"`,
		...(onlyImage ? [`image: "${onlyImage}"`] : []),
		"draft: false",
		"---",
		"",
	].join("\n");

	fs.writeFileSync(targetFile, `${yaml}${body}${extra}\n`, "utf8");
	created++;
}

/* ---------------- 壁纸：整份备份只有一张图时，默认设为壁纸 ---------------- */

function applyWallpaper() {
	if (noWallpaper || noMedia) return "";
	if (allImages.size !== 1) return "";

	const wallpaper = [...allImages][0];
	let settings = {};
	try {
		settings = JSON.parse(fs.readFileSync(settingsFile, "utf8"));
	} catch {
		return "";
	}

	const isDemo = (list) =>
		Array.isArray(list) &&
		list.length > 0 &&
		list.every((item) => /\/assets\/(desktop|mobile)-banner\//.test(item));
	const userDesktop = Array.isArray(settings.bannerDesktop) && settings.bannerDesktop.length > 0;
	const userMobile = Array.isArray(settings.bannerMobile) && settings.bannerMobile.length > 0;
	const untouched =
		(!userDesktop || isDemo(settings.bannerDesktop)) && (!userMobile || isDemo(settings.bannerMobile));

	if (!untouched) return "";

	settings.bannerDesktop = [wallpaper];
	settings.bannerMobile = [wallpaper];
	fs.writeFileSync(settingsFile, `${JSON.stringify(settings, null, 2)}\n`, "utf8");
	return wallpaper;
}

const wallpaper = applyWallpaper();

console.log(
	`✅ 导入 ${created} 篇，复制媒体 ${mediaCount} 个` +
		(skipped ? `，跳过 ${skipped} 篇已存在（加 --overwrite 可覆盖）` : "") +
		(skippedLocked ? `，跳过 ${skippedLocked} 篇未解锁` : ""),
);
console.log(`   文章：${outDir}`);
if (!noMedia) console.log(`   媒体：${assetsDir}`);
if (wallpaper) console.log(`   壁纸：整份备份只有一张图，已设为首页壁纸 ${wallpaper}`);
else if (allImages.size > 1) console.log(`   壁纸：共 ${allImages.size} 张图，未自动设置（可在后台「形象素材」里选）`);
console.log("下一步：pnpm dev 检查效果，或在后台「发布上线」提交。");
