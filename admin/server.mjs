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
const ALBUMS_DIR = path.join(PUBLIC_DIR, "images", "albums");
const GAMES_FILE = path.join(ROOT, "src", "data", "games.json");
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
		const limit = kind === "avatar" ? 320 : kind === "banner" ? 1920 : kind === "game" ? 960 : 1400;
		const quality = kind === "avatar" ? 90 : kind === "game" ? 84 : 86;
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
	} else if (kind === "game") {
		dir = path.join(PUBLIC_DIR, "assets", "games", safeName(slug || "game"));
		file = `level-${stamp}-${base}.${ext}`;
	} else {
		dir = path.join(PUBLIC_DIR, "assets", "posts", safeName(slug || "post"));
		file = `cover-${stamp}-${base}.${ext}`;
	}
	fs.mkdirSync(dir, { recursive: true });
	fs.writeFileSync(path.join(dir, file), outBuf);
	return "/" + path.relative(PUBLIC_DIR, path.join(dir, file)).split(path.sep).join("/");
}

/* ---------------- 相册 ---------------- */

const ALBUM_ID_RE = /^[a-z0-9][a-z0-9_-]{0,59}$/;
const LOCAL_IMAGE_RE = /\.(jpe?g|png|gif|webp|avif|bmp|tiff?|svg)$/i;

function albumDir(rawId) {
	const id = String(rawId || "").trim();
	if (!id) throw new Error("缺少相册文件夹名");
	if (/[A-Z]/.test(id)) throw new Error("相册文件夹名不能用大写字母");
	if (!ALBUM_ID_RE.test(id)) throw new Error("相册文件夹名只能用英文小写、数字、- 和 _，且以字母或数字开头");
	return assertInside(ALBUMS_DIR, path.join(ALBUMS_DIR, id));
}

function listAlbums() {
	let entries = [];
	try {
		entries = fs.readdirSync(ALBUMS_DIR, { withFileTypes: true }).filter((d) => d.isDirectory());
	} catch {
		entries = [];
	}
	const albums = [];
	for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
		const id = entry.name;
		const dir = path.join(ALBUMS_DIR, id);
		const infoFile = path.join(dir, "info.json");
		let info = null;
		let error = "";
		if (!fs.existsSync(infoFile)) {
			error = "缺少 info.json";
		} else {
			try {
				info = JSON.parse(fs.readFileSync(infoFile, "utf8"));
			} catch {
				error = "info.json 不是合法的 JSON";
			}
		}
		const external = info && info.mode === "external";
		let photoCount = 0;
		if (external) {
			photoCount = Array.isArray(info.photos) ? info.photos.length : 0;
			if (!info.cover) error = error || "缺少封面 cover（这本相册不会显示）";
		} else if (info) {
			try {
				photoCount = fs.readdirSync(dir).filter((f) => LOCAL_IMAGE_RE.test(f) && f !== "cover.jpg").length;
			} catch {
				photoCount = 0;
			}
		}
		albums.push({
			id,
			mode: external ? "external" : "local",
			editable: external && !error,
			info: info && typeof info === "object" ? info : {},
			photoCount,
			error,
		});
	}
	return albums;
}

function normalizeAlbum(rawId, raw) {
	const id = String(rawId || "").trim();
	albumDir(id); // 校验文件夹名
	if (!raw || typeof raw !== "object") throw new Error("相册内容不合法");
	const title = String(raw.title || "").trim();
	if (!title) throw new Error("相册名不能为空");
	const cover = String(raw.cover || "").trim();
	if (!cover) throw new Error("封面地址（cover）不能为空");
	if (!/^(https?:\/\/|\/)/i.test(cover)) throw new Error("封面地址要以 http://、https:// 或 / 开头");
	const photosIn = Array.isArray(raw.photos) ? raw.photos : [];
	if (photosIn.length === 0) throw new Error("至少要有一张照片");
	if (photosIn.length > 500) throw new Error("一次最多 500 张照片");
	const photos = photosIn.map((item, i) => {
		const src = String(typeof item === "string" ? item : item?.src || "").trim();
		if (!src) throw new Error(`第 ${i + 1} 张照片缺少图片地址`);
		if (!/^(https?:\/\/|\/)/i.test(src)) throw new Error(`第 ${i + 1} 张照片的地址要以 http://、https:// 或 / 开头`);
		const photo = { src };
		const title1 = String(item?.title || "").trim();
		const alt = String(item?.alt || "").trim();
		if (title1) photo.title = title1;
		if (alt) photo.alt = alt;
		return photo;
	});
	const date = String(raw.date || "").trim();
	if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("日期格式应为 YYYY-MM-DD");
	const description = String(raw.description || "").trim();
	const location = String(raw.location || "").trim();
	const tags = (Array.isArray(raw.tags) ? raw.tags : String(raw.tags || "").split(/[,，]/))
		.map((t) => String(t).trim())
		.filter(Boolean);
	const columns = Number(raw.columns);
	const out = { mode: "external", title };
	if (description) out.description = description;
	if (date) out.date = date;
	if (location) out.location = location;
	if (tags.length) out.tags = tags;
	out.layout = raw.layout === "masonry" ? "masonry" : "grid";
	out.columns = [2, 3, 4].includes(columns) ? columns : 3;
	if (raw.hidden === true) out.hidden = true;
	out.cover = cover;
	out.photos = photos;
	return out;
}

/* ---------------- 游戏记录 ---------------- */

const GAME_STATUSES = ["playing", "completed", "shelved", "wishlist", "dropped"];
const LEVEL_STATUSES = ["cleared", "in-progress", "dropped", "todo"];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function readGamesFile() {
	if (!fs.existsSync(GAMES_FILE)) return [];
	const raw = fs.readFileSync(GAMES_FILE, "utf8").trim();
	if (!raw) return [];
	let data;
	try {
		data = JSON.parse(raw);
	} catch {
		throw new Error("src/data/games.json 不是合法的 JSON，请先修好它");
	}
	if (!Array.isArray(data)) throw new Error("src/data/games.json 的内容应该是一个数组");
	return data;
}

function gameSlug(raw) {
	return String(raw || "")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "")
		.slice(0, 50);
}

function toNumber(value, label, { min = 0, max = Infinity } = {}) {
	if (value === "" || value === null || value === undefined) return undefined;
	const n = typeof value === "number" ? value : Number(String(value).trim());
	if (!Number.isFinite(n)) throw new Error(`${label}必须是数字`);
	if (n < min || n > max) throw new Error(`${label}要在 ${min} 到 ${max} 之间`);
	return n;
}

function normalizeGames(input) {
	if (!Array.isArray(input)) throw new Error("游戏数据应该是一个数组");
	const used = new Set();
	const out = [];
	input.forEach((g, i) => {
		const where = `第 ${i + 1} 个游戏`;
		if (!g || typeof g !== "object") throw new Error(`${where}的格式不对`);
		const title = String(g.title || "").trim();
		if (!title) throw new Error(`${where}缺少游戏名`);
		const label = `${where}「${title}」`;
		const status = String(g.status || "").trim();
		if (!GAME_STATUSES.includes(status)) throw new Error(`${label}的状态只能填 ${GAME_STATUSES.join(" / ")}`);
		const startDate = String(g.startDate || "").trim();
		if (!DATE_RE.test(startDate)) throw new Error(`${label}的开始日期格式应为 YYYY-MM-DD`);
		const endDate = String(g.endDate || "").trim();
		if (endDate && !DATE_RE.test(endDate)) throw new Error(`${label}的结束日期格式应为 YYYY-MM-DD`);

		let id = String(g.id || "").trim();
		if (!id) id = gameSlug(title) || `game-${i + 1}`;
		if (!/^[a-z0-9][a-z0-9_-]{0,59}$/.test(id)) throw new Error(`${label}的标识只能用英文小写、数字、- 和 _`);
		if (used.has(id)) {
			let n = 2;
			while (used.has(`${id}-${n}`)) n++;
			id = `${id}-${n}`;
		}
		used.add(id);

		const game = { id, title };
		const originalTitle = String(g.originalTitle || "").trim();
		if (originalTitle) game.originalTitle = originalTitle;
		game.status = status;
		const platform = String(g.platform || "").trim();
		if (platform) game.platform = platform;
		const genres = (Array.isArray(g.genres) ? g.genres : String(g.genres || "").split(/[,，]/))
			.map((x) => String(x).trim())
			.filter(Boolean);
		if (genres.length) game.genres = genres;
		const rating = toNumber(g.rating, `${label}的评分`, { min: 0, max: 10 });
		if (rating !== undefined) game.rating = rating;
		const hours = toNumber(g.hours, `${label}的游玩时长`, { min: 0, max: 1000000 });
		if (hours !== undefined) game.hours = hours;
		game.startDate = startDate;
		if (endDate) game.endDate = endDate;
		const description = String(g.description || "").trim();
		if (description) game.description = description;
		const highlights = (Array.isArray(g.highlights) ? g.highlights : String(g.highlights || "").split(/\r?\n/))
			.map((x) => String(x).trim())
			.filter(Boolean);
		if (highlights.length) game.highlights = highlights;
		const cover = String(g.cover || "").trim();
		if (cover) game.cover = cover;
		let video = String(g.video || "").trim();
		if (video) {
			if (/^BV[0-9A-Za-z]{10}$/i.test(video)) video = `https://www.bilibili.com/video/${video}`;
			else if (/^(?:b23\.tv|bili2233\.cn)\//i.test(video)) video = `https://${video}`;
			if (!/^https?:\/\//i.test(video)) throw new Error(`${label}的视频链接要以 http:// 或 https:// 开头`);
			game.video = video;
		}
		if (g.link && typeof g.link === "object") {
			const url = String(g.link.url || "").trim();
			const name = String(g.link.name || "").trim();
			if (url) {
				if (!/^(https?:\/\/|\/)/i.test(url)) throw new Error(`${label}的链接地址要以 http://、https:// 或 / 开头`);
				game.link = { name: name || "外部链接", url };
			} else if (name) {
				throw new Error(`${label}填了链接名称，但没填链接地址`);
			}
		}
		if (Array.isArray(g.levels) && g.levels.length > 0) {
			game.levels = g.levels.map((lv, j) => {
				const lvLabel = `${label}的第 ${j + 1} 个关卡`;
				if (!lv || typeof lv !== "object") throw new Error(`${lvLabel}格式不对`);
				const name = String(lv.name || "").trim();
				if (!name) throw new Error(`${lvLabel}缺少关卡名`);
				const lvStatus = String(lv.status || "").trim();
				if (!LEVEL_STATUSES.includes(lvStatus)) {
					throw new Error(`${lvLabel}的通关状态只能填 ${LEVEL_STATUSES.join(" / ")}`);
				}
				const level = { name };
				const difficulty = toNumber(lv.difficulty, `${lvLabel}的难度`, { min: 1, max: 100 });
				if (difficulty !== undefined) level.difficulty = Math.round(difficulty);
				const clearTime = toNumber(lv.clearTime, `${lvLabel}的通关时长`, { min: 0, max: 1000000 });
				if (clearTime !== undefined) level.clearTime = clearTime;
				const deaths = toNumber(lv.deaths, `${lvLabel}的死亡次数`, { min: 0, max: 100000000 });
				if (deaths !== undefined) level.deaths = deaths;
				level.status = lvStatus;
				const date = String(lv.date || "").trim();
				if (date) {
					if (!DATE_RE.test(date)) throw new Error(`${lvLabel}的日期格式应为 YYYY-MM-DD`);
					level.date = date;
				}
				const note = String(lv.note || "").trim();
				if (note) level.note = note;
				const lvCover = String(lv.cover || "").trim();
				if (lvCover) level.cover = lvCover;
				let lvVideo = String(lv.video || "").trim();
				if (lvVideo) {
					if (/^BV[0-9A-Za-z]{10}$/i.test(lvVideo)) lvVideo = `https://www.bilibili.com/video/${lvVideo}`;
					else if (/^(?:b23\.tv|bili2233\.cn)\//i.test(lvVideo)) lvVideo = `https://${lvVideo}`;
					if (!/^https?:\/\//i.test(lvVideo)) throw new Error(`${lvLabel}的视频链接要以 http:// 或 https:// 开头`);
					level.video = lvVideo;
				}
				return level;
			});
		}
		out.push(game);
	});
	return out;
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

	/* -------- 相册 -------- */

	if (p === "/api/albums" && req.method === "GET") {
		return sendJson(res, 200, { albums: listAlbums() });
	}

	if (p === "/api/album" && req.method === "GET") {
		try {
			const dir = albumDir(url.searchParams.get("id"));
			const info = readJson(path.join(dir, "info.json"), null);
			if (!info) return sendJson(res, 404, { error: "相册不存在" });
			return sendJson(res, 200, { id: path.basename(dir), info });
		} catch (e) {
			return sendJson(res, 400, { error: String(e.message || e) });
		}
	}

	if (p === "/api/album" && req.method === "POST") {
		try {
			const body = await readBody(req);
			const id = String(body.id || "").trim();
			const info = normalizeAlbum(id, body.info);
			const dir = albumDir(id);
			fs.mkdirSync(dir, { recursive: true });
			fs.writeFileSync(path.join(dir, "info.json"), JSON.stringify(info, null, 2) + "\n", "utf8");
			return sendJson(res, 200, { ok: true, id, info });
		} catch (e) {
			return sendJson(res, 400, { error: String(e.message || e) });
		}
	}

	if (p === "/api/album" && req.method === "DELETE") {
		try {
			const dir = albumDir(url.searchParams.get("id"));
			if (!fs.existsSync(dir)) return sendJson(res, 404, { error: "相册不存在" });
			const trashRoot = path.join(TRASH_DIR, "albums");
			fs.mkdirSync(trashRoot, { recursive: true });
			const dest = path.join(trashRoot, `${Date.now()}-${path.basename(dir)}`);
			fs.renameSync(dir, dest);
			return sendJson(res, 200, { ok: true, trash: path.relative(ROOT, dest) });
		} catch (e) {
			return sendJson(res, 400, { error: String(e.message || e) });
		}
	}

	/* -------- 游戏记录 -------- */

	if (p === "/api/games" && req.method === "GET") {
		try {
			return sendJson(res, 200, { games: readGamesFile() });
		} catch (e) {
			return sendJson(res, 500, { error: String(e.message || e), games: [] });
		}
	}

	if (p === "/api/games" && req.method === "POST") {
		try {
			const body = await readBody(req);
			const games = normalizeGames(body.games);
			fs.mkdirSync(path.dirname(GAMES_FILE), { recursive: true });
			fs.writeFileSync(GAMES_FILE, JSON.stringify(games, null, 2) + "\n", "utf8");
			return sendJson(res, 200, { ok: true, games });
		} catch (e) {
			return sendJson(res, 400, { error: String(e.message || e) });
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
