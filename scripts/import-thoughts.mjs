#!/usr/bin/env node
/**
 * 把旧站「导出文稿」生成的 Markdown 迁移成 Mizuki 文章。
 *
 * 旧站导出格式（index.html → exportMarkdown）：
 *   # 澪音 · 想法导出 · 账户
 *   > 导出时间：...
 *   > 共 N 则想法
 *   ---
 *   ## 标题
 *   *2026-11-28*
 *   #标签1 #标签2
 *   正文...
 *   > [图片]
 *   ---
 *
 * 用法：
 *   node scripts/import-thoughts.mjs "C:\path\澪音文稿-20261128-2130.md"
 *   node scripts/import-thoughts.mjs <file> --category 随笔 --limit 50
 */
import fs from "node:fs";
import path from "node:path";
import process from "node:process";

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith("--"));
const opt = (name, fallback = "") => {
	const i = args.indexOf(`--${name}`);
	return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};

if (!file) {
	console.error("用法: node scripts/import-thoughts.mjs <导出的 .md 文件> [--category 想法] [--limit 100]");
	process.exit(1);
}

const category = opt("category", "想法");
const limit = Number(opt("limit", "0")) || Infinity;
const outDir = path.resolve("src/content/posts");
fs.mkdirSync(outDir, { recursive: true });

const raw = fs.readFileSync(path.resolve(file), "utf8").replace(/\r\n/g, "\n");
// 跳过导出头，按二级标题切分
const body = raw.replace(/^[\s\S]*?\n---\n/, "");
const chunks = body.split(/\n(?=##\s+)/).filter((c) => c.trim().startsWith("## "));

const used = new Set();
const slug = (title, date, i) => {
	const ascii = title
		.toLowerCase()
		.replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-")
		.replace(/^-+|-+$/g, "")
		.slice(0, 40);
	const base = `${date || "undated"}-${ascii || "thought"}-${String(i + 1).padStart(2, "0")}`;
	let s = base;
	let n = 2;
	while (used.has(s)) s = `${base}-${n++}`;
	used.add(s);
	return s;
};

let created = 0;
let skipped = 0;
chunks.slice(0, limit).forEach((chunk, i) => {
	const lines = chunk.split("\n");
	const title = lines[0].replace(/^##\s+/, "").trim() || "无标题";

	// 跳过时间胶囊未解锁的内容
	if (chunk.includes("🔒 未解锁内容")) {
		skipped++;
		return;
	}

	let date = "";
	const tagSet = new Set();
	const kept = [];
	for (const line of lines.slice(1)) {
		const t = line.trim();
		const dm = t.match(/^\*(\d{4}-\d{2}-\d{2})\*$/);
		if (dm && !date) {
			date = dm[1];
			continue;
		}
		if (/^#[\w\u4e00-\u9fa5]/.test(t) && t.split(/\s+/).every((w) => w.startsWith("#"))) {
			t.split(/\s+/).forEach((w) => {
				const tag = w.replace(/^#/, "").trim();
				if (tag) tagSet.add(tag);
			});
			continue;
		}
		if (t === "---") continue;
		// 保留链接，丢掉占位符
		if (/^>\s*\[(图片|视频)/.test(t)) continue;
		kept.push(line);
	}

	const text = kept.join("\n").trim();
	const desc =
		text
			.split("\n")
			.map((l) => l.replace(/^[#>\-*\s]+/, "").trim())
			.find((l) => l.length > 0)
			?.slice(0, 90) || "";

	const tags = [...tagSet].slice(0, 8);
	const yamlTags = `[${tags.map((t) => `"${t.replace(/"/g, '\\"')}"`).join(", ")}]`;
	const safeTitle = title.replace(/"/g, '\\"');
	const id = slug(title, date, i);

	const frontmatter = [
		"---",
		`title: "${safeTitle}"`,
		`published: ${date || new Date().toISOString().slice(0, 10)}`,
		`description: "${desc.replace(/"/g, '\\"')}"`,
		`tags: ${yamlTags}`,
		`category: "${(tags[0] || category).replace(/"/g, '\\"')}"`,
		"draft: false",
		"---",
		"",
	].join("\n");

	const target = path.join(outDir, `${id}.md`);
	fs.writeFileSync(target, frontmatter + text + "\n", "utf8");
	created++;
});

console.log(`✅ 已生成 ${created} 篇文章到 src/content/posts/` + (skipped ? `（跳过 ${skipped} 篇未解锁内容）` : ""));
console.log("下一步：pnpm dev 预览，确认无误后 pnpm build。");
