#!/usr/bin/env node
/**
 * 把旧站「备份全部」导出的 ZIP 迁移成 Mizuki 文章（含图片）。
 *
 * 旧站备份 ZIP 结构：
 *   notes.json          # { accounts, notes:[...], todos, emojis }
 *   media/<id>.<ext>    # 图片/视频
 *   emoji/<id>.<ext>
 *
 * 用法：
 *   1) 先把 ZIP 解压到一个目录（右键“全部解压缩”即可）
 *   2) node scripts/import-backup.mjs "C:\path\to\解压目录"
 *
 * 可选参数：
 *   --out <dir>      文章输出目录，默认 src/content/posts
 *   --assets <dir>   图片输出目录，默认 public/assets/posts
 *   --limit <n>      最多导入多少篇
 *   --no-media       只导文字，不复制图片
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
	console.error('用法: node scripts/import-backup.mjs "解压后的备份目录" [--out src/content/posts] [--assets public/assets/posts]');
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
const limit = Number(opt("limit", "0")) || Number.POSITIVE_INFINITY;
const noMedia = flag("no-media");

fs.mkdirSync(outDir, { recursive: true });
if (!noMedia) fs.mkdirSync(assetsDir, { recursive: true });

const data = JSON.parse(fs.readFileSync(notesFile, "utf8"));
const notes = Array.isArray(data.notes) ? data.notes : [];
const now = Date.now();

const clean = (s) =>
	String(s || "")
		.replace(/\r\n/g, "\n")
		.trim();

const oneLine = (s) =>
	clean(s)
		.replace(/[#>*_`\[\]]/g, "")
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

/**
 * 旧站把链接解析成了结构化数据（song / playlist / bili），
 * 这里转成 ::netease / ::bili 指令，由 Astro 构建时渲染成静态卡片。
 * 普通网页链接仍然输出一行 Markdown。
 */
async function grabImage(url, dest) {
	if (!url || !/^https?:/i.test(url)) return "";
	try {
		const res = await fetch(url, {
			headers: { "User-Agent": "Mozilla/5.0", Referer: "https://www.bilibili.com/" },
			redirect: "follow",
		});
		if (!res.ok) return "";
		const buf = Buffer.from(await res.arrayBuffer());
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
 * 卡片封面会尽量下载到本地（B 站图片有防盗链，远程直链在浏览器里会 403）。
 * 普通网页链接仍然输出一行 Markdown。
 */
async function cardFromLink(link, slug) {
	const url = String(link.url || "");
	const b = link.bili;
	if (b && b.bvid) {
		let pic = q(b.pic);
		if (!noMedia && pic) {
			const local = await grabImage(pic, path.join(assetsDir, slug, `cover-bili-${q(b.bvid)}.jpg`));
			if (local) pic = `/assets/posts/${slug}/cover-bili-${q(b.bvid)}.jpg`;
		}
		return `\n\n::bili{bvid="${q(b.bvid)}" title="${q(link.title)}" pic="${pic}" owner="${q(b.owner)}" duration="${q(b.duration)}" url="${q(url)}"}\n`;
	}
	const s = link.song;
	if (s && s.id) {
		let cover = q(s.cover);
		if (!noMedia && cover) {
			const local = await grabImage(cover, path.join(assetsDir, slug, `cover-song-${q(s.id)}.jpg`));
			if (local) cover = `/assets/posts/${slug}/cover-song-${q(s.id)}.jpg`;
		}
		return `\n\n::netease{type="song" id="${q(s.id)}" title="${q(s.title || link.title)}" artist="${q(s.artist)}" album="${q(s.album)}" cover="${cover}" url="${q(url)}"}\n`;
	}
	const p = link.playlist;
	if (p && p.id) {
		let cover = (Array.isArray(p.songs) && p.songs[0] && p.songs[0].cover) || "";
		if (!noMedia && cover) {
			const local = await grabImage(cover, path.join(assetsDir, slug, `cover-playlist-${q(p.id)}.jpg`));
			if (local) cover = `/assets/posts/${slug}/cover-playlist-${q(p.id)}.jpg`;
		}
		return `\n\n::netease{type="playlist" id="${q(p.id)}" title="${q(p.name || link.title)}" count="${q(p.songCount)}" cover="${q(cover)}" url="${q(url)}"}\n`;
	}
	if (url) return `\n\n链接：[${oneLine(link.title) || url}](${url})\n`;
	return "";
}

const used = new Set();
let created = 0;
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

	let body = clean(n.body);
	let extra = "";

	const media = Array.isArray(n.media) ? n.media : [];
	const copied = [];
	for (const m of media) {
		if (!m || !m.file) continue;
		const from = path.join(srcDir, m.file);
		if (!fs.existsSync(from)) continue;
		if (noMedia) {
			extra += `\n\n> [${m.kind === "video" ? "视频" : "图片"}] ${m.name || ""}\n`;
			continue;
		}
		const dirOut = path.join(assetsDir, slug);
		fs.mkdirSync(dirOut, { recursive: true });
		const target = path.join(dirOut, path.basename(m.file));
		fs.copyFileSync(from, target);
		const url = `/assets/posts/${slug}/${path.basename(m.file)}`;
		if (m.kind === "video") {
			extra += `\n\n<video controls preload="metadata" src="${url}"></video>\n`;
		} else {
			extra += `\n\n![](${url})\n`;
		}
		copied.push(url);
		mediaCount++;
	}

	if (n.link) extra += await cardFromLink(n.link, slug);

	if (n.pinned) extra += "\n\n> 置顶于旧站\n";

	const desc = oneLine(body).slice(0, 90);
	const yaml = [
		"---",
		`title: "${title.replace(/"/g, '\\"')}"`,
		`published: ${date}`,
		`description: "${desc.replace(/"/g, '\\"')}"`,
		`tags: [${tags.map((t) => `"${String(t).replace(/"/g, '\\"')}"`).join(", ")}]`,
		`category: "${String(tags[0] || "想法").replace(/"/g, '\\"')}"`,
		"draft: false",
		"---",
		"",
	].join("\n");

	fs.writeFileSync(path.join(outDir, `${slug}.md`), `${yaml}${body}${extra}\n`, "utf8");
	created++;
}

console.log(`✅ 导入 ${created} 篇，复制媒体 ${mediaCount} 个` + (skippedLocked ? `，跳过 ${skippedLocked} 篇未解锁` : ""));
console.log(`   文章：${outDir}`);
if (!noMedia) console.log(`   图片：${assetsDir}`);
console.log("下一步：pnpm dev 检查，然后 git add/commit/push。");
