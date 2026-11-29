/// <reference types="mdast" />
import fs from "node:fs";
import path from "node:path";
import { h } from "hastscript";

/**
 * 旧站迁移用的「静态媒体卡片」：不请求任何 API，纯 HTML/CSS。
 *
 * 用法（Markdown 里直接写）：
 *   ::netease{type="song" id="123" title="歌名" artist="歌手" album="专辑" cover="https://..." lyrics="/assets/posts/x/lyric-1.txt"}
 *   ::netease{type="playlist" id="456" name="歌单名" count="30" cover="https://..." tracks="/assets/posts/x/playlist-1.json"}
 *   ::bili{bvid="BV1xx..." title="视频标题" pic="https://..." owner="UP主" duration="284"}
 *
 * tracks / lyrics 指向 public 下的静态文件，构建时读进来直接渲染成 HTML，
 * 所以曲目列表和歌词都不需要客户端 JS，也不依赖任何第三方接口。
 */

const esc = (v) => String(v == null ? "" : v);
const isLeaf = (children) => !Array.isArray(children) || children.length === 0;

const fileCache = new Map();

function readAsset(url) {
	const value = String(url || "").trim();
	if (!value || !value.startsWith("/")) return "";
	if (fileCache.has(value)) return fileCache.get(value);
	let text = "";
	try {
		text = fs.readFileSync(path.join(process.cwd(), "public", value), "utf8");
	} catch {
		text = "";
	}
	fileCache.set(value, text);
	return text;
}

function readJson(url) {
	const raw = readAsset(url);
	if (!raw) return null;
	try {
		return JSON.parse(raw);
	} catch {
		return null;
	}
}

function invalid(msg) {
	return h("div", { class: "media-card-error" }, msg);
}

function fmtDuration(sec) {
	const n = Number(sec);
	if (!n || Number.isNaN(n)) return "";
	const m = Math.floor(n / 60);
	const s = Math.round(n % 60);
	return `${m}:${String(s).padStart(2, "0")}`;
}

function platform(label, dot) {
	return h("span", { class: "mc-platform" }, [
		dot ? h("span", { class: "mc-dot" }) : null,
		label,
	]);
}

function coverImg(src, cls, _placeholder) {
	if (!src)
		return h(
			"span",
			{ class: `${cls} mc-cover--placeholder mc-netease-mark` },
			"♪",
		);
	return h("span", { class: cls }, [
		h("img", {
			src,
			alt: "",
			loading: "lazy",
			decoding: "async",
			referrerpolicy: "no-referrer",
			onerror: "this.style.display='none'",
		}),
	]);
}

/** 曲目列表里的一行 */
function trackRow(track) {
	const lyrics = String(track.lyrics || "").trim();
	const meta = [track.artist, track.album].filter(Boolean).join(" · ");

	return h("li", { class: "pl-row" }, [
		h("span", { class: "pl-n" }, String(track.n || "")),
		track.cover
			? h("span", { class: "pl-tcover" }, [
					h("img", {
						src: track.cover,
						alt: "",
						loading: "lazy",
						decoding: "async",
						referrerpolicy: "no-referrer",
						onerror: "this.style.display='none'",
					}),
				])
			: h("span", { class: "pl-tcover pl-tcover--empty" }, "♪"),
		h("span", { class: "pl-tmeta" }, [
			h("b", { class: "pl-ttitle" }, track.title || "未知曲目"),
			meta ? h("i", { class: "pl-tartist" }, meta) : null,
		]),
		h("span", { class: "pl-dur" }, fmtDuration(track.duration)),
		lyrics
			? h("details", { class: "pl-lyr" }, [
					h("summary", {}, "词"),
					h("pre", { class: "pl-lyric-text" }, lyrics),
				])
			: h("span", { class: "pl-lyr-none", title: "没有取到歌词" }, "—"),
	]);
}

/** 歌单卡片：封面 + 标题 + 曲目列表（前 10 首，其余折叠） */
function playlistCard(properties, tracks) {
	const title =
		esc(properties.title).trim() || esc(tracks.name).trim() || "网易云歌单";
	const cover = esc(properties.cover).trim();
	const url =
		esc(properties.url).trim() ||
		`https://music.163.com/#/playlist?id=${encodeURIComponent(esc(properties.id))}`;
	const list = Array.isArray(tracks.tracks) ? tracks.tracks : [];
	const count = list.length || Number(properties.count) || 0;

	const head = h("div", { class: "pl-head" }, [
		coverImg(cover, "pl-cover", "♪"),
		h("span", { class: "pl-info" }, [
			h("b", { class: "pl-title" }, title),
			h(
				"i",
				{ class: "pl-sub" },
				`网易云音乐 · 歌单${count ? ` · 共 ${count} 首` : ""}`,
			),
		]),
		h(
			"a",
			{
				class: "pl-open",
				href: url,
				target: "_blank",
				rel: "noopener noreferrer",
			},
			"打开歌单 ↗",
		),
	]);

	if (!list.length) {
		return h("div", { class: "pl-card" }, [head]);
	}

	const first = list.slice(0, 10);
	const rest = list.slice(10);

	return h("div", { class: "pl-card" }, [
		head,
		h("ol", { class: "pl-list" }, first.map(trackRow)),
		rest.length
			? h("details", { class: "pl-more" }, [
					h("summary", {}, `展开全部 ${list.length} 首`),
					h("ol", { class: "pl-list" }, rest.map(trackRow)),
				])
			: null,
	]);
}

export function NeteaseCardComponent(rawProps, children) {
	const properties = rawProps || {};
	if (!isLeaf(children))
		return invalid("netease 指令必须写成 ::netease{...} 形式");
	const type = properties.type === "playlist" ? "playlist" : "song";
	const id = esc(properties.id).trim();
	const title = esc(properties.title).trim();
	if (!id) return invalid("netease 卡片缺少 id");

	// 歌单：有 tracks 就渲染成曲目列表
	if (type === "playlist") {
		const tracks = properties.tracks ? readJson(properties.tracks) : null;
		if (tracks && Array.isArray(tracks.tracks))
			return playlistCard(properties, tracks);
	}

	if (!title) return invalid("netease 卡片缺少 title");

	const url =
		esc(properties.url).trim() ||
		(type === "playlist"
			? `https://music.163.com/#/playlist?id=${encodeURIComponent(id)}`
			: `https://music.163.com/#/song?id=${encodeURIComponent(id)}`);
	const cover = esc(properties.cover).trim();
	const artist = esc(properties.artist).trim();
	const album = esc(properties.album).trim();
	const count = esc(properties.count).trim();
	const lyrics = properties.lyrics ? readAsset(properties.lyrics).trim() : "";

	const meta =
		type === "playlist"
			? [count ? `${count} 首` : "", album].filter(Boolean).join(" · ")
			: [artist, album].filter(Boolean).join(" · ");

	const card = h(
		"a",
		{
			class: `media-card media-card--netease${type === "playlist" ? " is-playlist" : ""}`,
			href: url,
			target: "_blank",
			rel: "noopener noreferrer",
		},
		[
			cover
				? h("span", { class: "mc-cover" }, [
						h("img", {
							src: cover,
							alt: "",
							loading: "lazy",
							decoding: "async",
							referrerpolicy: "no-referrer",
							onerror: "this.style.display='none'",
						}),
					])
				: h(
						"span",
						{ class: "mc-cover mc-cover--placeholder mc-netease-mark" },
						"♪",
					),
			h("span", { class: "mc-body" }, [
				platform(
					type === "playlist" ? "网易云音乐 · 歌单" : "网易云音乐 · 单曲",
					true,
				),
				h("span", { class: "mc-title" }, title),
				meta ? h("span", { class: "mc-meta" }, meta) : null,
			]),
			h("span", { class: "mc-arrow", "aria-hidden": "true" }, "↗"),
		],
	);

	if (!lyrics) return card;

	return h("div", { class: "mc-with-lyric" }, [
		card,
		h("details", { class: "mc-lyric" }, [
			h("summary", {}, "查看歌词"),
			h("pre", { class: "pl-lyric-text" }, lyrics),
		]),
	]);
}

export function BiliCardComponent(rawProps, children) {
	const properties = rawProps || {};
	if (!isLeaf(children)) return invalid("bili 指令必须写成 ::bili{...} 形式");
	const bvid =
		esc(properties.bvid).trim() ||
		(esc(properties.url).match(/BV[0-9A-Za-z]+/) || [""])[0];
	const title = esc(properties.title).trim();
	if (!bvid || !title) return invalid("bili 卡片缺少 bvid 或 title");

	const url =
		esc(properties.url).trim() ||
		`https://www.bilibili.com/video/${encodeURIComponent(bvid)}/`;
	const pic = esc(properties.pic).trim();
	const owner = esc(properties.owner).trim();
	const dur = fmtDuration(properties.duration);
	const meta = [owner, dur].filter(Boolean).join(" · ");

	return h(
		"a",
		{
			class: "media-card media-card--bili",
			href: url,
			target: "_blank",
			rel: "noopener noreferrer",
		},
		[
			pic
				? h("span", { class: "mc-thumb" }, [
						h("img", {
							src: pic,
							alt: "",
							loading: "lazy",
							decoding: "async",
							referrerpolicy: "no-referrer",
							onerror: "this.style.display='none'",
						}),
						h("span", { class: "mc-play", "aria-hidden": "true" }, "▶"),
					])
				: h(
						"span",
						{ class: "mc-thumb mc-cover--placeholder mc-bili-mark" },
						"B",
					),
			h("span", { class: "mc-body" }, [
				platform("bilibili · 视频", true),
				h("span", { class: "mc-title" }, title),
				meta ? h("span", { class: "mc-meta" }, meta) : null,
			]),
			h("span", { class: "mc-arrow", "aria-hidden": "true" }, "↗"),
		],
	);
}
