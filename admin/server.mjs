#!/usr/bin/env node
/**
 * 澪音博客 · 本地后台
 * 启动：node admin/server.mjs   然后打开 http://127.0.0.1:4173
 *
 * 只监听本机，不需要登录；它直接读写本仓库的文件，并能执行 git commit/push。
 * 不要把端口暴露到公网。
 */
import http from "node:http";
import fs from "node:fs";
import sharp from "sharp";
import os from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import { runImport } from "../scripts/lib/import-core.mjs";
import { unzip } from "../scripts/lib/unzip.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");
const POSTS_DIR = path.join(ROOT, "src", "content", "posts");
const SETTINGS_FILE = path.join(ROOT, "src", "site-settings.json");
const PUBLIC_DIR = path.join(ROOT, "public");
const ADMIN_PUBLIC = path.join(HERE, "public");
const TRASH_DIR = path.join(HERE, "trash");
const PORT = Number(process.env.PORT || 4173);

const MIME = {
	".html": "text/html; charset=utf-8",
	".js": "text/javascript; charset=utf-8",
	".css": "text/css; charset=utf-8",
	".json": "application/json; charset=utf-8",
	".png": "image/png",
	".jpg": "image/jpeg",
	".jpeg": "image/jpeg",
	".webp": "image/webp",
	".gif": "image/gif",
	".svg": "image/svg+xml",
};

/* ---------------- 基础工具 ---------------- */

function sendJson(res, code, data) {
	const body = JSON.stringify(data);
	res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
	res.end(body);
}

function readBody(req, limit = 25 * 1024 * 1024) {
	return new Promise((resolve, reject) => {
		const chunks = [];
		let size = 0;
		req.on("data", (c) => {
			size += c.length;
			if (size > limit) {
				reject(new Error("请求体太大，超出上限"));
				req.destroy();
				return;
			}
			chunks.push(c);
		});
		req.on("end", () => {
			try {
				const raw = Buffer.concat(chunks).toString("utf8");
				resolve(raw ? JSON.parse(raw) : {});
			} catch (e) {
				reject(new Error("JSON 解析失败"));
			}
		});
		req.on("error", reject);
	});
}

function safeName(name) {
	return String(name || "")
		.replace(/[\\/:*?"<>|\s]+/g, "-")
		.replace(/^-+|-+$/g, "")
		.slice(0, 60);
}

function postPath(raw) {
	const name = path.basename(String(raw || ""));
	if (!name || !name.endsWith(".md")) throw new Error("文章文件名不合法");
	return assertInside(POSTS_DIR, path.join(POSTS_DIR, name));
}

function assertInside(base, target) {
	const rel = path.relative(base, target);
	if (rel.startsWith("..") || path.isAbsolute(rel)) throw new Error("非法路径");
	return target;
}

function readJson(file, fallback) {
	try {
		return JSON.parse(fs.readFileSync(file, "utf8"));
	} catch {
		return fallback;
	}
}

/* ---------------- frontmatter ---------------- */

function parseValue(raw) {
	const v = raw.trim();
	if (v.startsWith('"') || v.startsWith("[")) {
		try {
			return JSON.parse(v.replace(/,\s*\]$/, "]"));
		} catch {
			/* fall through */
		}
	}
	if (v === "true") return true;
	if (v === "false") return false;
	return v;
}

function parsePost(raw) {
	const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
	const data = {};
	if (!m) return { data, body: raw };
	for (const line of m[1].split(/\r?\n/)) {
		const idx = line.indexOf(":");
		if (idx < 0) continue;
		const key = line.slice(0, idx).trim();
		if (!key || key.startsWith("#")) continue;
		data[key] = parseValue(line.slice(idx + 1));
	}
	return { data, body: raw.slice(m[0].length).replace(/^\n+/, "") };
}

function q(v) {
	return JSON.stringify(String(v ?? ""));
}

function stringifyPost(data, body) {
	const lines = ["---"];
	const order = [
		"title",
		"published",
		"updated",
		"description",
		"image",
		"tags",
		"category",
		"draft",
		"pinned",
		"legacyId",
	];
	for (const key of order) {
		const v = data[key];
		if (v === undefined || v === null || v === "") continue;
		if (key === "tags") {
			const tags = Array.isArray(v) ? v : [];
			if (tags.length) lines.push(`tags: ${JSON.stringify(tags)}`);
			continue;
		}
		if (typeof v === "boolean") lines.push(`${key}: ${v}`);
		else if (key === "published" || key === "updated") lines.push(`${key}: ${String(v)}`);
		else lines.push(`${key}: ${q(v)}`);
	}
	lines.push("---", "");
	return lines.join("\n") + body.replace(/^\n+/, "").replace(/\s+$/, "") + "\n";
}

function listPosts() {
	return fs
		.readdirSync(POSTS_DIR)
		.filter((f) => f.endsWith(".md"))
		.map((file) => {
			const full = path.join(POSTS_DIR, file);
			const { data } = parsePost(fs.readFileSync(full, "utf8"));
			return {
				file,
				title: data.title || file.replace(/\.md$/, ""),
				published: String(data.published || ""),
				category: data.category || "",
				tags: Array.isArray(data.tags) ? data.tags : [],
				draft: data.draft === true,
				pinned: data.pinned === true,
				image: data.image || "",
				description: data.description || "",
				mtime: fs.statSync(full).mtimeMs,
			};
		})
		.sort((a, b) => String(b.published).localeCompare(String(a.published)) || b.mtime - a.mtime);
}

/* ---------------- 图片上传 ---------------- */

async function saveUpload(kind, name, dataUrl, slug) {
	const m = String(dataUrl || "").match(/^data:image\/([a-zA-Z0-9+]+);base64,(.+)$/);
	if (!m) throw new Error("不是有效的图片数据");
	let ext = m[1] === "jpeg" ? "jpg" : m[1].replace("+xml", "");
	const buf = Buffer.from(m[2], "base64");
	if (buf.length > 20 * 1024 * 1024) throw new Error("图片超过 20MB");

	// 上传即压缩：手机拍的 4MB 原图会变成几百 KB，避免「传一张图整站变慢」
	let outBuf = buf;
	if (ext !== "gif") {
		const limit = kind === "avatar" ? 320 : kind === "banner" ? 1920 : 1400;
		const quality = kind === "avatar" ? 90 : 86;
		try {
			outBuf = await sharp(buf, { failOn: "none" })
				.rotate()
				.resize({ width: limit, withoutEnlargement: true })
				.webp({ quality, effort: 5 })
				.toBuffer();
			ext = "webp";
		} catch {
			outBuf = buf;
		}
	}

	const base = safeName(String(name || "image").replace(/\.[^.]+$/, ""));
	const stamp = Date.now();
	let dir;
	let file;
	if (kind === "avatar") {
		dir = path.join(PUBLIC_DIR, "assets", "uploads");
		file = `avatar-${stamp}.${ext}`;
	} else if (kind === "banner") {
		dir = path.join(PUBLIC_DIR, "assets", "uploads");
		file = `banner-${stamp}-${base}.${ext}`;
	} else {
		dir = path.join(PUBLIC_DIR, "assets", "posts", safeName(slug || "post"));
		file = `cover-${stamp}-${base}.${ext}`;
	}
	fs.mkdirSync(dir, { recursive: true });
	fs.writeFileSync(path.join(dir, file), outBuf);
	return "/" + path.relative(PUBLIC_DIR, path.join(dir, file)).split(path.sep).join("/");
}

/* ---------------- git ---------------- */

function runNodeScript(script) {
	return new Promise((resolve) => {
		execFile(
			"node",
			[script],
			{ cwd: ROOT, windowsHide: true, maxBuffer: 4 * 1024 * 1024 },
			(err, stdout, stderr) => {
				resolve({ ok: !err, out: (stdout || "").trim(), err: (stderr || "").trim() });
			},
		);
	});
}

function git(args) {	return new Promise((resolve) => {
		execFile("git", ["-c", "core.quotepath=false", ...args], { cwd: ROOT, windowsHide: true, maxBuffer: 10 * 1024 * 1024 }, (err, stdout, stderr) => {
			resolve({ ok: !err, code: err ? err.code : 0, out: (stdout || "").trim(), err: (stderr || "").trim() });
		});
	});
}

async function gitStatus() {
	const branch = await git(["rev-parse", "--abbrev-ref", "HEAD"]);
	const status = await git(["status", "--porcelain"]);
	const files = status.out ? status.out.split(/\r?\n/).filter(Boolean) : [];
	return { branch: branch.out || "?", dirty: files.length, files: files.slice(0, 40) };
}

/* ---------------- 路由 ---------------- */

async function api(req, res, url) {
	const p = url.pathname;

	if (p === "/api/health") return sendJson(res, 200, { ok: true, root: ROOT });

	if (p === "/api/posts" && req.method === "GET") return sendJson(res, 200, { posts: listPosts() });

	if (p === "/api/post" && req.method === "GET") {
		const full = postPath(url.searchParams.get("file"));
		if (!fs.existsSync(full)) return sendJson(res, 404, { error: "文章不存在" });
		const { data, body } = parsePost(fs.readFileSync(full, "utf8"));
		return sendJson(res, 200, { file: path.basename(full), data, body });
	}

	if (p === "/api/post" && req.method === "DELETE") {
		const full = postPath(url.searchParams.get("file"));
		if (!fs.existsSync(full)) return sendJson(res, 404, { error: "文章不存在" });
		fs.mkdirSync(TRASH_DIR, { recursive: true });
		const dest = path.join(TRASH_DIR, `${Date.now()}-${path.basename(full)}`);
		fs.renameSync(full, dest);
		return sendJson(res, 200, { ok: true, trash: path.relative(ROOT, dest) });
	}

	if (p === "/api/post" && req.method === "POST") {
		const body = await readBody(req);
		const title = String(body.title || "").trim();
		if (!title) return sendJson(res, 400, { error: "标题不能为空" });
		const date = String(body.published || "").trim() || new Date().toISOString().slice(0, 10);
		if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return sendJson(res, 400, { error: "日期格式应为 YYYY-MM-DD" });

		const tags = (Array.isArray(body.tags) ? body.tags : String(body.tags || "").split(/[,，\s]+/))
			.map((t) => String(t).replace(/^#/, "").trim())
			.filter(Boolean);

		const data = {
			title,
			published: date,
			description: String(body.description || "").trim(),
			image: String(body.image || "").trim(),
			tags,
			category: String(body.category || "").trim(),
			draft: !!body.draft,
			pinned: !!body.pinned,
		};
		if (body.legacyId) data.legacyId = String(body.legacyId);

		let filename = String(body.file || "").trim();
		if (!/^[^/\\]+\.md$/.test(filename)) {
			const base = `${date}-${safeName(title) || "post"}`;
			filename = base + ".md";
			let n = 2;
			while (fs.existsSync(path.join(POSTS_DIR, filename))) filename = `${base}-${n++}.md`;
		}
		const full = assertInside(POSTS_DIR, path.join(POSTS_DIR, filename));
		fs.mkdirSync(POSTS_DIR, { recursive: true });
		fs.writeFileSync(full, stringifyPost(data, String(body.body || "")), "utf8");
		return sendJson(res, 200, { ok: true, file: filename });
	}

	if (p === "/api/settings" && req.method === "GET") {
		return sendJson(res, 200, readJson(SETTINGS_FILE, {}));
	}

	if (p === "/api/settings" && req.method === "POST") {
		const body = await readBody(req);
		const current = readJson(SETTINGS_FILE, {});
		const allowed = [
			"title",
			"subtitle",
			"navbarTitle",
			"heroTitle",
			"heroSubtitles",
			"themeHue",
			"profileName",
			"profileBio",
			"avatar",
			"announcementTitle",
			"announcementContent",
			"bannerDesktop",
			"bannerMobile",
			"music",
			"socialLinks",
			"siteStartDate",
		];
		const next = { ...current };
		for (const key of allowed) {
			if (body[key] !== undefined) next[key] = body[key];
		}
		next.themeHue = Math.max(0, Math.min(360, Number(next.themeHue) || 0));
		// 社交链接做一次清洗：只保留 name / icon / url 三个字段
		if (Array.isArray(next.socialLinks)) {
			next.socialLinks = next.socialLinks
				.map((item) => ({
					name: String(item?.name || "").trim(),
					icon: String(item?.icon || "material-symbols:link").trim(),
					url: String(item?.url || "").trim(),
				}))
				.filter((item) => item.url || item.name);
		} else {
			next.socialLinks = [];
		}
		if (typeof next.siteStartDate !== "string") next.siteStartDate = "";
		fs.writeFileSync(SETTINGS_FILE, JSON.stringify(next, null, 2) + "\n", "utf8");
		return sendJson(res, 200, { ok: true, settings: next });
	}

	if (p === "/api/upload" && req.method === "POST") {
		const body = await readBody(req);
		const urlPath = await saveUpload(body.kind, body.name, body.data, body.slug);
		return sendJson(res, 200, { ok: true, url: urlPath });
	}

	// 从旧站「备份全部」的 ZIP 直接导入文章 + 图片 + 视频 + 链接卡片
	if (p === "/api/import-backup" && req.method === "POST") {
		let body;
		try {
			body = await readBody(req, 300 * 1024 * 1024);
		} catch (err) {
			return sendJson(res, 400, { error: String(err.message || err) });
		}

		const base64 = String(body.data || "").replace(/^data:[^,]+,/, "");
		if (!base64) return sendJson(res, 400, { error: "没有收到压缩包内容" });
		const buf = Buffer.from(base64, "base64");
		if (buf.length < 100) return sendJson(res, 400, { error: "压缩包是空的" });

		const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "lingyin-import-"));
		try {
			const files = unzip(buf);
			const notesEntry = files.find((f) => /(^|\/)notes\.json$/i.test(f.name));
			if (!notesEntry) {
				return sendJson(res, 400, {
					error: "压缩包里没有 notes.json，请确认勾选的是旧站「备份全部」导出的 ZIP",
				});
			}

			// ZIP 里的文件可能包在一层文件夹里（澪音全量备份-xxx/notes.json）
			const prefix = notesEntry.name.replace(/notes\.json$/i, "");
			let written = 0;
			for (const file of files) {
				const rel = file.name.replace(/\\/g, "/");
				if (prefix && !rel.startsWith(prefix)) continue;
				const sub = prefix ? rel.slice(prefix.length) : rel;
				if (!sub) continue;
				const dest = path.resolve(tmp, sub);
				if (!dest.startsWith(tmp + path.sep)) continue; // 防目录穿越
				fs.mkdirSync(path.dirname(dest), { recursive: true });
				fs.writeFileSync(dest, file.data);
				written++;
			}
			if (!written) return sendJson(res, 400, { error: "压缩包解压后是空的" });

			const report = await runImport({
				srcDir: tmp,
				outDir: POSTS_DIR,
				assetsDir: path.join(PUBLIC_DIR, "assets", "posts"),
				settingsFile: SETTINGS_FILE,
				overwrite: body.overwrite === true,
				noMedia: body.noMedia === true,
				noWallpaper: body.noWallpaper === true,
			});

			// 新导入的是原图，顺手压一遍（和 scripts/optimize-images.mjs 同一套规则）
			if (body.optimize !== false && report.mediaCount > 0) {
				const opt = await runNodeScript("scripts/optimize-images.mjs");
				const last = opt.out.split("\n").filter(Boolean).pop() || "";
				report.optimize = opt.ok ? last : `压缩失败：${opt.err.split("\n")[0] || "未知错误"}`;
			}

			return sendJson(res, 200, { ok: true, ...report });
		} catch (err) {
			return sendJson(res, 500, { error: String(err.message || err) });
		} finally {
			fs.rmSync(tmp, { recursive: true, force: true });
		}
	}

	if (p === "/api/status" && req.method === "GET") return sendJson(res, 200, await gitStatus());

	if (p === "/api/publish" && req.method === "POST") {
		const body = await readBody(req);
		const message = String(body.message || "").trim() || "content: 更新博客";
		const log = [];
		const add = await git(["add", "-A"]);
		log.push("$ git add -A", add.err || add.out || "ok");
		const status = await git(["status", "--porcelain"]);
		if (!status.out) return sendJson(res, 200, { ok: true, log: ["没有需要发布的变化"], nothing: true });

		const commit = await git(["commit", "-m", message]);
		log.push(`$ git commit -m ${JSON.stringify(message)}`, commit.out || commit.err);
		if (!commit.ok && !/nothing to commit/i.test(commit.out + commit.err)) {
			return sendJson(res, 500, { ok: false, log, error: "提交失败" });
		}
		const push = await git(["push"]);
		log.push("$ git push", push.out || push.err || "ok");
		return sendJson(res, push.ok ? 200 : 500, {
			ok: push.ok,
			log,
			error: push.ok ? "" : "推送失败，请检查 Git 凭据或网络",
		});
	}

	return sendJson(res, 404, { error: "not found" });
}

/* ---------------- 静态文件 ---------------- */

function serveStatic(req, res, url) {
	let rel = decodeURIComponent(url.pathname);
	if (rel === "/") rel = "/index.html";
	// 站点素材（头像、壁纸、文章图片）来自仓库 public/
	const isAsset = rel.startsWith("/assets/") || rel.startsWith("/favicon");
	const base = isAsset ? PUBLIC_DIR : ADMIN_PUBLIC;
	const full = path.resolve(base, "." + rel);
	if (!full.startsWith(base + path.sep) || !fs.existsSync(full) || !fs.statSync(full).isFile()) {
		res.writeHead(404);
		res.end("not found");
		return;
	}
	res.writeHead(200, {
		"Content-Type": MIME[path.extname(full).toLowerCase()] || "application/octet-stream",
		"Cache-Control": "no-store",
	});
	fs.createReadStream(full).pipe(res);
}

const server = http.createServer(async (req, res) => {
	const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
	try {
		if (url.pathname.startsWith("/api/")) return await api(req, res, url);
		serveStatic(req, res, url);
	} catch (e) {
		sendJson(res, 500, { error: e.message || String(e) });
	}
});

server.listen(PORT, "127.0.0.1", () => {
	console.log("");
	console.log("  澪音博客 · 本地后台");
	console.log(`  http://127.0.0.1:${PORT}`);
	console.log(`  仓库：${ROOT}`);
	console.log("  关闭这个窗口即可停止。");
	console.log("");
});
