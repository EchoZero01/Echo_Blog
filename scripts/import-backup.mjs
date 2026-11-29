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
 * 也可以在「博客管家 → 导入旧站」里直接拖 ZIP，不用命令行。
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
import { runImport } from "./lib/import-core.mjs";

const args = process.argv.slice(2);
const dirArg = args.find((a) => !a.startsWith("--"));
const opt = (name, fallback = "") => {
	const i = args.indexOf(`--${name}`);
	return i >= 0 && args[i + 1] && !args[i + 1].startsWith("--") ? args[i + 1] : fallback;
};
const flag = (name) => args.includes(`--${name}`);
const only = opt("only", "");

if (!dirArg) {
	console.error(
		'用法: node scripts/import-backup.mjs "解压后的备份目录" [--out src/content/posts] [--assets public/assets/posts] [--overwrite] [--no-wallpaper]',
	);
	process.exit(1);
}

const srcDir = path.resolve(dirArg);
if (!fs.existsSync(path.join(srcDir, "notes.json"))) {
	console.error(
		`找不到 notes.json：${path.join(srcDir, "notes.json")}\n请确认解压的是「澪音全量备份-*.zip」。`,
	);
	process.exit(1);
}

const outDir = path.resolve(opt("out", "src/content/posts"));
const assetsDir = path.resolve(opt("assets", "public/assets/posts"));
const settingsFile = path.resolve("src/site-settings.json");

const report = await runImport({
	srcDir,
	outDir,
	assetsDir,
	settingsFile,
	limit: Number(opt("limit", "0")) || Number.POSITIVE_INFINITY,
	noMedia: flag("no-media"),
	overwrite: flag("overwrite"),
	noWallpaper: flag("no-wallpaper"),
	only,
	log: (msg) => console.log(`✅ ${msg}`),
});

console.log(`   文章：${outDir}`);
if (!report.mediaCount && !flag("no-media")) console.log("   （这次没有新的媒体文件）");
if (report.wallpaper) {
	console.log(`   壁纸：整份备份只有一张图，已设为首页壁纸 ${report.wallpaper}`);
} else if (report.imageCount > 1) {
	console.log(`   壁纸：共 ${report.imageCount} 张图，未自动设置（可在后台「形象素材」里选）`);
}
console.log("下一步：pnpm dev 检查效果，或在后台「发布上线」提交。");
