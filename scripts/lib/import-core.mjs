/**
 * 旧站备份导入的核心逻辑（命令行脚本和博客管家共用）。
 *
 * 输入一个「解压后的备份目录」（里面应该有 notes.json + media/ + emoji/），
 * 输出 Markdown 文章 + 复制媒体资源，并返回一份可展示的报告。
 */
import fs from "node:fs";
import path from "node:path";

const clean = (s) => String(s || "").replace(/\r\n/g, "\n").trim();

const oneLine = (s) =>
	clean(s)
		.replace(/[#>*_`[\]]/g, "")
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

const isVideoFile = (m) =>
	m.kind === "video" || /\.(mp4|webm|mov|m4v|ogv)$/i.test(m.file || "");

/**
 * @param {object} opts
 * @param {string} opts.srcDir         解压后的备份目录
 * @param {string} opts.outDir         文章输出目录
 * @param {string} opts.assetsDir      媒体输出目录
 * @param {string} opts.settingsFile   site-settings.json
 * @param {number} [opts.limit]
 * @param {boolean} [opts.noMedia]
 * @param {boolean} [opts.overwrite]
 * @param {boolean} [opts.noWallpaper]
 * @param {(msg: string) => void} [opts.log]
 */
export async function runImport(opts) {
	const {
		srcDir,
		outDir,
		assetsDir,
		settingsFile,
		limit = Number.POSITIVE_INFINITY,
		noMedia = false,
		overwrite = false,
		noWallpaper = false,
		only = "",
		log = () => {},
	} = opts;

	const notesFile = path.join(srcDir, "notes.json");
	if (!fs.existsSync(notesFile)) {
		throw new Error(`找不到 notes.json：${notesFile}`);
	}

	fs.mkdirSync(outDir, { recursive: true });
	if (!noMedia) fs.mkdirSync(assetsDir, { recursive: true });

	const data = JSON.parse(fs.readFileSync(notesFile, "utf8"));
	const notes = Array.isArray(data.notes) ? data.notes : [];
	const now = Date.now();

	const assetsUrl = (slug, file) => `/assets/posts/${slug}/${file}`;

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

	async function fetchLyric(id) {
		if (!id) return "";
		try {
			const res = await fetch(
				`https://music.163.com/api/song/lyric?id=${encodeURIComponent(id)}&lv=-1&kv=-1&tv=-1`,
				{ headers: { "User-Agent": "Mozilla/5.0", Referer: "https://music.163.com/" } },
			);
			if (!res.ok) return "";
			const data = await res.json();
			const raw = (data && data.lrc && data.lrc.lyric) || "";
			return raw
				.split("\n")
				.map((line) => line.replace(/\[\d{1,2}:\d{2}(?:[.:]\d{1,3})?\]/g, "").trim())
				.filter(Boolean)
				.join("\n");
		} catch {
			return "";
		}
	}

	async function cardFromLink(link, slug) {
		const url = String(link.url || "");
		const b = link.bili;
		if (b && b.bvid) {
			let pic = q(b.pic);
			if (!noMedia && pic) {
				const name = `cover-bili-${q(b.bvid)}.jpg`;
				const local = await grabImage(pic, path.join(assetsDir, slug, name));
				pic = local ? assetsUrl(slug, name) : "";
			}
			return {
				cover: pic,
				text: `\n\n::bili{bvid="${q(b.bvid)}" title="${q(link.title)}" pic="${pic}" owner="${q(b.owner)}" duration="${q(b.duration)}" url="${q(url)}"}\n`,
			};
		}
		const s = link.song;
		if (s && s.id) {
			let cover = q(s.cover);
			if (!noMedia && cover) {
				const name = `cover-song-${q(s.id)}.jpg`;
				const local = await grabImage(cover, path.join(assetsDir, slug, name));
				if (local) cover = assetsUrl(slug, name);
			}
			let lyricsAttr = "";
			if (!noMedia) {
				const lyric = await fetchLyric(s.id);
				if (lyric) {
					const name = `lyric-${q(s.id)}.txt`;
					fs.mkdirSync(path.join(assetsDir, slug), { recursive: true });
					fs.writeFileSync(path.join(assetsDir, slug, name), lyric, "utf8");
					lyricsAttr = ` lyrics="${assetsUrl(slug, name)}"`;
				}
			}
			return {
				// 网易云封面不当作文章封面（方图铺在文章顶部太夸张），只给 B 站封面和正文图片
				cover: "",
				text: `\n\n::netease{type="song" id="${q(s.id)}" title="${q(s.title || link.title)}" artist="${q(s.artist)}" album="${q(s.album)}" cover="${cover}" url="${q(url)}"${lyricsAttr}}\n`,
			};
		}
		const p = link.playlist;
		if (p && p.id) {
			const songs = Array.isArray(p.songs) ? p.songs : [];
			let cover = (songs[0] && songs[0].cover) || "";
			if (!noMedia && cover) {
				const name = `cover-playlist-${q(p.id)}.jpg`;
				const local = await grabImage(cover, path.join(assetsDir, slug, name));
				if (local) cover = assetsUrl(slug, name);
			}

			// 曲目列表 + 歌词单独存 JSON，卡片在构建时读取渲染
			let tracksAttr = "";
			if (!noMedia && songs.length) {
				const tracks = [];
				for (let i = 0; i < songs.length; i++) {
					const song = songs[i] || {};
					tracks.push({
						n: i + 1,
						id: String(song.id || ""),
						title: String(song.title || ""),
						artist: String(song.artist || ""),
						album: String(song.album || ""),
						duration: Number(song.duration) || 0,
						cover: String(song.cover || ""),
						lyrics: await fetchLyric(song.id),
					});
					log(`  抓歌词 ${i + 1}/${songs.length}`);
				}
				const fileName = `playlist-${q(p.id)}.json`;
				fs.mkdirSync(path.join(assetsDir, slug), { recursive: true });
				fs.writeFileSync(
					path.join(assetsDir, slug, fileName),
					JSON.stringify(
						{ id: String(p.id), name: String(p.name || link.title || ""), tracks },
						null,
						1,
					),
					"utf8",
				);
				tracksAttr = ` tracks="${assetsUrl(slug, fileName)}"`;
			}

			return {
				// 网易云封面不当作文章封面（方图铺在文章顶部太夸张），只给 B 站封面和正文图片
				cover: "",
				text: `\n\n::netease{type="playlist" id="${q(p.id)}" title="${q(p.name || link.title)}" count="${q(p.songCount || songs.length)}" cover="${q(cover)}" url="${q(url)}"${tracksAttr}}\n`,
			};
		}
		if (url) return { cover: "", text: `\n\n链接：[${oneLine(link.title) || url}](${url})\n` };
		return { cover: "", text: "" };
	}

	const used = new Set();
	const allImages = new Set();
	const createdFiles = [];
	let created = 0;
	let skipped = 0;
	let skippedLocked = 0;
	let mediaCount = 0;
	let cards = 0;

	for (const [i, n] of notes.slice(0, limit).entries()) {
		if (n.unlockAt && n.unlockAt > now && !n.unlockedAt) {
			skippedLocked++;
			continue;
		}

		const title = clean(n.title) || oneLine(n.body).slice(0, 30) || "无标题";
		const date = clean(n.createdAt).slice(0, 10) || new Date().toISOString().slice(0, 10);
		const tags = (Array.isArray(n.tags) ? n.tags : []).filter(Boolean).slice(0, 8);
		const slug = slugify(title, date, i);

		if (only && !(`${title}\n${clean(n.body)}`.includes(only))) continue;
		if (used.has(slug)) continue;
		used.add(slug);

		const targetFile = path.join(outDir, `${slug}.md`);
		const media = Array.isArray(n.media) ? n.media : [];

		// 先登记已有媒体：即使这篇之前导过、这次跳过，也要能统计「整份备份有几张图」
		for (const m of media) {
			if (!m || !m.file) continue;
			if (isVideoFile(m)) continue;
			const fileName = `${m.id || path.basename(m.file, path.extname(m.file))}${path.extname(m.file)}`;
			if (fs.existsSync(path.join(assetsDir, slug, fileName))) {
				allImages.add(assetsUrl(slug, fileName));
			}
		}

		if (fs.existsSync(targetFile) && !overwrite) {
			skipped++;
			continue;
		}

		const body = clean(n.body);
		let extra = "";
		let cardCover = "";

		const copiedImages = [];
		const copiedVideos = [];
		for (const m of media) {
			if (!m || !m.file) continue;
			const from = path.join(srcDir, m.file);
			if (!fs.existsSync(from)) continue;
			const video = isVideoFile(m);
			if (noMedia) {
				extra += `\n\n> [${video ? "视频" : "图片"}] ${m.name || ""}\n`;
				continue;
			}
			const dirOut = path.join(assetsDir, slug);
			fs.mkdirSync(dirOut, { recursive: true });
			const fileName = `${m.id || path.basename(m.file, path.extname(m.file))}${path.extname(m.file)}`;
			fs.copyFileSync(from, path.join(dirOut, fileName));
			const url = assetsUrl(slug, fileName);
			if (video) {
				extra += `\n\n<video class="post-video" controls preload="none" playsinline src="${url}"></video>\n`;
				copiedVideos.push(url);
			} else {
				extra += `\n\n![](${url})\n`;
				copiedImages.push(url);
				allImages.add(url);
			}
			mediaCount++;
		}

		if (n.link) {
			const card = await cardFromLink(n.link, slug);
			if (card.text.includes("::")) cards++;
			extra += card.text;
			cardCover = card.cover || "";
		}

		if (n.pinned) extra += "\n\n> 置顶于旧站\n";

		// 封面规则：优先用正文里的第一张图；没有图就用链接卡片的封面（B 站/网易云）
		const coverImage = copiedImages[0] || cardCover || "";

		const desc = oneLine(body).slice(0, 90);
		const yamlText = [
			"---",
			`title: "${title.replace(/"/g, '\\"')}"`,
			`published: ${date}`,
			`description: "${desc.replace(/"/g, '\\"')}"`,
			`tags: [${tags.map((t) => `"${String(t).replace(/"/g, '\\"')}"`).join(", ")}]`,
			`category: "${String(tags[0] || "想法").replace(/"/g, '\\"')}"`,
			...(coverImage ? [`image: "${coverImage}"`] : []),
			"draft: false",
			"---",
			"",
		].join("\n");

		fs.writeFileSync(targetFile, `${yamlText}${body}${extra}\n`, "utf8");
		createdFiles.push({ file: `${slug}.md`, title, date });
		created++;
	}

	/* -------- 壁纸：整份备份只有一张图时，默认设为首页壁纸 -------- */

	let wallpaper = "";
	if (!noWallpaper && !noMedia && allImages.size === 1) {
		const candidate = [...allImages][0];
		try {
			const settings = JSON.parse(fs.readFileSync(settingsFile, "utf8"));
			const isDemo = (list) =>
				Array.isArray(list) &&
				list.length > 0 &&
				list.every((item) => /\/assets\/(desktop|mobile)-banner\//.test(item));
			const userDesktop = Array.isArray(settings.bannerDesktop) && settings.bannerDesktop.length > 0;
			const userMobile = Array.isArray(settings.bannerMobile) && settings.bannerMobile.length > 0;
			const untouched =
				(!userDesktop || isDemo(settings.bannerDesktop)) &&
				(!userMobile || isDemo(settings.bannerMobile));

			if (untouched) {
				settings.bannerDesktop = [candidate];
				settings.bannerMobile = [candidate];
				fs.writeFileSync(settingsFile, `${JSON.stringify(settings, null, 2)}\n`, "utf8");
				wallpaper = candidate;
			}
		} catch {
			wallpaper = "";
		}
	}

	log(
		`导入 ${created} 篇，媒体 ${mediaCount} 个` +
			(skipped ? `，跳过 ${skipped} 篇已存在` : "") +
			(skippedLocked ? `，跳过 ${skippedLocked} 篇未解锁` : ""),
	);

	return {
		totalNotes: notes.length,
		created,
		skipped,
		skippedLocked,
		mediaCount,
		cards,
		wallpaper,
		imageCount: allImages.size,
		files: createdFiles,
	};
}

export default runImport;
