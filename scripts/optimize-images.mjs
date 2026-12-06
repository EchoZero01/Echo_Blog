#!/usr/bin/env node
/**
 * 图片瘦身：把 public 里的大图压到合适尺寸，顺便修「PNG 内容存成 .jpg」的格式错位。
 *
 * 用法：
 *   node scripts/optimize-images.mjs            # 处理并覆盖
 *   node scripts/optimize-images.mjs --dry      # 只报告，不写文件
 *
 * 规则：
 *   desktop-banner/*  宽 ≤ 1920，webp q86
 *   mobile-banner/*   宽 ≤ 1440，webp q86
 *   uploads/*         宽 ≤ 1920，按原格式（jpg → jpeg q85~90）
 *   posts/**cover-*   宽 ≤ 1400，webp q86
 *   posts/** 其它图    宽 ≤ 1600，按原格式（jpeg q85 / webp q85 / png 压缩）
 *   本身不大、尺寸也达标的文件不动。
 */
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import sharp from "sharp";

const dry = process.argv.includes("--dry");
const ROOT = path.resolve("public/assets");
const MIN_BYTES = 120 * 1024;

const extFormat = {
	".jpg": "jpeg",
	".jpeg": "jpeg",
	".png": "png",
	".webp": "webp",
};

function walk(dir, out = []) {
	for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
		const full = path.join(dir, entry.name);
		if (entry.isDirectory()) walk(full, out);
		else out.push(full);
	}
	return out;
}

function rule(file) {
	const rel = path.relative(ROOT, file).replace(/\\/g, "/");
	if (/^desktop-banner\//.test(rel)) return { width: 1920, quality: 86, format: "webp" };
	if (/^mobile-banner\//.test(rel)) return { width: 1440, quality: 86, format: "webp" };
	// 头像在卡片里显示约 120px，留 2 倍屏余量
	if (/^uploads\/avatar-/.test(rel)) return { width: 320, quality: 90 };
	// 首页横幅要铺满整屏，宽度和画质都别省
	if (/^uploads\/banner-/.test(rel)) return { width: 1920, quality: 86 };
	if (/^uploads\//.test(rel)) return { width: 1920, quality: 85 };
	// 站点图标只在导航栏显示 32~64px
	if (/^home\//.test(rel)) return { width: 128, quality: 92 };
	if (/^posts\/.*cover-/.test(rel)) {
		// 扩展名是 .jpg 就老老实实编成 JPEG，别把 webp 塞进 .jpg（会 MIME 错位）
		const ext = path.extname(rel).toLowerCase();
		return { width: 1400, quality: 86, ...(ext === ".webp" ? { format: "webp" } : {}) };
	}
	if (/^posts\//.test(rel)) return { width: 1600, quality: 85 };
	if (/^(music|home|anime)\//.test(rel)) return { width: 1200, quality: 82 };
	return null;
}

const files = walk(ROOT).filter((f) => extFormat[path.extname(f).toLowerCase()]);
let checked = 0;
let changed = 0;
let beforeTotal = 0;
let afterTotal = 0;

for (const file of files) {
	const cfg = rule(file);
	if (!cfg) continue;
	checked++;

	const before = fs.statSync(file).size;
	beforeTotal += before;

	// 先读进内存：避免 sharp 占着源文件句柄，Windows 下无法覆盖
	const input = fs.readFileSync(file);
	const meta = await sharp(input, { failOn: "none" }).metadata();
	const ext = path.extname(file).toLowerCase();
	const declared = extFormat[ext];

	// 文件实际格式和扩展名不一致时，按扩展名重新编码（修 MIME 错位）
	const needsFormatFix = meta.format !== declared;
	const tooWide = (meta.width || 0) > cfg.width;

	if (!needsFormatFix && !tooWide && before < MIN_BYTES) {
		afterTotal += before;
		continue;
	}

	let pipeline = sharp(input, { failOn: "none" }).rotate();
	if (tooWide) {
		pipeline = pipeline.resize({ width: cfg.width, withoutEnlargement: true });
	}

	const targetFormat = cfg.format || declared;
	if (targetFormat === "webp") {
		pipeline = pipeline.webp({ quality: cfg.quality, effort: 5 });
	} else if (targetFormat === "jpeg") {
		pipeline = pipeline.jpeg({ quality: cfg.quality, progressive: true, mozjpeg: true });
	} else {
		pipeline = pipeline.png({ compressionLevel: 9, palette: true });
	}

	const buf = await pipeline.toBuffer();
	const after = buf.length;

	// 收益太小就别重编码了：反复压同一个 jpg 会一点点掉画质
	if (!needsFormatFix && after >= before * 0.92) {
		afterTotal += before;
		continue;
	}

	if (!dry) {
		const tmp = `${file}.opt-tmp`;
		fs.writeFileSync(tmp, buf);
		fs.rmSync(file, { force: true });
		fs.renameSync(tmp, file);
	}
	afterTotal += after;
	changed++;
	const kb = (n) => `${Math.round(n / 1024)}KB`;
	console.log(
		`${dry ? "[dry] " : ""}${path.relative(ROOT, file)}  ${kb(before)} → ${kb(after)}` +
			(needsFormatFix ? `  (实际是 ${meta.format}，扩展名是 ${ext})` : ""),
	);
}

console.log(
	`\n共检查 ${checked} 张，处理 ${changed} 张；` +
		`总体积 ${(beforeTotal / 1024 / 1024).toFixed(1)}MB → ${(afterTotal / 1024 / 1024).toFixed(1)}MB`,
);
