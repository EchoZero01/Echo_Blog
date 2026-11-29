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

	if (n.link && n.link.url) {
		const label = oneLine(n.link.title) || n.link.url;
		extra += `\n\n链接：[${label}](${n.link.url})\n`;
	}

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
