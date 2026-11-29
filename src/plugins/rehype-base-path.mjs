/**
 * rehype-base-path
 *
 * 把 Markdown 里的根路径资源（`/assets/...`）自动补上 `base` 前缀。
 *
 * 为什么需要它：
 *   GitHub Pages 项目站的地址是 https://user.github.io/Echo_Blog/，
 *   构建时 base 为 `/Echo_Blog/`。但 Markdown 里写的 `![](/assets/a.jpg)`
 *   不会被 Astro 改写，浏览器会去请求 https://user.github.io/assets/a.jpg，
 *   于是图片、视频、卡片封面全部 404 —— 旧站迁移过来的内容最容易踩这个坑。
 *
 * 处理范围：
 *   - <img|video|source|audio|iframe|track> 的 src / poster
 *   - <a> 的 href（站内链接）
 * 已经是 `//cdn...`、`http(s)://`、`#hash`、`mailto:` 的地址保持原样。
 */

import { visit } from "unist-util-visit";

const SRC_TAGS = new Set([
	"img",
	"video",
	"source",
	"audio",
	"iframe",
	"track",
	"embed",
]);

function normalizeBase(raw) {
	const value = String(raw || "/").trim();
	const trimmed = value.replace(/^\/+/, "").replace(/\/+$/, "");
	return trimmed ? `/${trimmed}` : "";
}

export function rehypeBasePath(options = {}) {
	const rawBase =
		options.base ??
		(typeof import.meta !== "undefined" && import.meta.env?.BASE_URL) ??
		process.env.BASE_PATH ??
		"/";
	const base = normalizeBase(rawBase);

	// base 为根目录时不需要任何处理
	if (!base) {
		return () => {};
	}

	const rewrite = (value) => {
		if (typeof value !== "string" || !value.startsWith("/")) return value;
		if (value.startsWith("//")) return value; // 协议相对地址
		if (value === base || value.startsWith(`${base}/`)) return value;
		return `${base}${value}`;
	};

	return (tree) => {
		visit(tree, "element", (node) => {
			const props = node.properties || {};
			const tag = node.tagName;

			if (SRC_TAGS.has(tag)) {
				if (props.src) props.src = rewrite(props.src);
				if (props.poster) props.poster = rewrite(props.poster);
			}

			// 正文图片默认懒加载，避免一进文章就把所有大图拉下来
			if (tag === "img") {
				if (!props.loading) props.loading = "lazy";
				if (!props.decoding) props.decoding = "async";
			}

			if (tag === "a" && props.href) {
				props.href = rewrite(props.href);
			}
		});

		// Markdown 里直接写的 HTML（例如迁移视频用的 <video src="/assets/...">）
		// 会以 raw 节点原样输出，这里同样补一遍 base。
		visit(tree, "raw", (node) => {
			if (typeof node.value !== "string" || !node.value.includes("/")) return;
			node.value = node.value.replace(
				/\b(src|href|poster)\s*=\s*(["'])(\/[^"']*)\2/gi,
				(match, attr, quote, value) => {
					const next = rewrite(value);
					return next === value ? match : `${attr}=${quote}${next}${quote}`;
				},
			);
			// 视频默认不预加载：几百 KB～几 MB 的文件等用户点播放再拉
			node.value = node.value.replace(/<video\b([^>]*)>/gi, (match, attrs) => {
				if (/\bpreload\s*=\s*["']none["']/i.test(attrs)) return match;
				if (/\bpreload\s*=\s*["'][^"']*["']/i.test(attrs)) {
					return `<video${attrs.replace(/\bpreload\s*=\s*["'][^"']*["']/i, 'preload="none"')}>`;
				}
				return `<video${attrs} preload="none">`;
			});
		});
	};
}

export default rehypeBasePath;
