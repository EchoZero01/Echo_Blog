#!/usr/bin/env node
/**
 * 给已有文章补封面：正文第一张图 → 没有就用 B 站/网易云卡片的封面。
 *
 * 用法：node scripts/backfill-covers.mjs [--dry]
 */
import fs from "node:fs";
import path from "node:path";
import process from "node:process";

const dry = process.argv.includes("--dry");
const dir = path.resolve("src/content/posts");
const files = fs.readdirSync(dir).filter((f) => f.endsWith(".md"));

let changed = 0;

for (const file of files) {
	const full = path.join(dir, file);
	const text = fs.readFileSync(full, "utf8");
	const end = text.indexOf("\n---", 4);
	if (end < 0) continue;
	const front = text.slice(0, end);
	const body = text.slice(end);

	if (/^image:\s*\S/m.test(front)) continue;

	const img =
		(body.match(/!\[[^\]]*\]\((\/assets\/[^)\s]+)\)/) || [])[1] ||
		(body.match(/\b(?:pic|cover)="(\/assets\/[^"]+)"/) || [])[1] ||
		"";

	if (!img) continue;

	const next = front.replace(/\n(draft:|---)/, `\nimage: "${img}"\n$1`);
	if (dry) {
		console.log(`[dry] ${file}  ← ${img}`);
	} else {
		fs.writeFileSync(full, next + body, "utf8");
		console.log(`${file}  ← ${img}`);
	}
	changed++;
}

console.log(`\n${dry ? "将" : "已"}补封面 ${changed} 篇`);
