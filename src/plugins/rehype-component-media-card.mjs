/// <reference types="mdast" />
import { h } from "hastscript";

/**
 * 旧站迁移用的「静态媒体卡片」：不请求任何 API，纯 HTML/CSS。
 *
 * 用法（Markdown 里直接写）：
 *   ::netease{type="song" id="123" title="歌名" artist="歌手" album="专辑" cover="https://..."}
 *   ::netease{type="playlist" id="456" title="歌单名" count="30" cover="https://..."}
 *   ::bili{bvid="BV1xx..." title="视频标题" pic="https://..." owner="UP主" duration="284"}
 */

const esc = (v) => String(v == null ? "" : v);
const isLeaf = (children) => !Array.isArray(children) || children.length === 0;

function invalid(msg) {
	return h("div", { class: "media-card-error" }, msg);
}

function fmtDuration(sec) {
	const n = Number(sec);
	if (!n || Number.isNaN(n)) return "";
	const m = Math.floor(n / 60);
	const s = n % 60;
	return `${m}:${String(s).padStart(2, "0")}`;
}

function platform(label, dot) {
	return h("span", { class: "mc-platform" }, [
		dot ? h("span", { class: "mc-dot" }) : null,
		label,
	]);
}

export function NeteaseCardComponent(properties, children) {
	if (!isLeaf(children))
		return invalid("netease 指令必须写成 ::netease{...} 形式");
	const type = properties.type === "playlist" ? "playlist" : "song";
	const id = esc(properties.id).trim();
	const title = esc(properties.title).trim();
	if (!id || !title) return invalid("netease 卡片缺少 id 或 title");

	const url =
		esc(properties.url).trim() ||
		(type === "playlist"
			? `https://music.163.com/#/playlist?id=${encodeURIComponent(id)}`
			: `https://music.163.com/#/song?id=${encodeURIComponent(id)}`);
	const cover = esc(properties.cover).trim();
	const artist = esc(properties.artist).trim();
	const album = esc(properties.album).trim();
	const count = esc(properties.count).trim();

	const meta =
		type === "playlist"
			? [count ? `${count} 首` : "", album].filter(Boolean).join(" · ")
			: [artist, album].filter(Boolean).join(" · ");

	return h(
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
}

export function BiliCardComponent(properties, children) {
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
