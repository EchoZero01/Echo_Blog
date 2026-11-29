import I18nKey from "@i18n/i18nKey";
import { i18n } from "@i18n/translation";

export function pathsEqual(path1: string, path2: string) {
	const normalizedPath1 = path1.replace(/^\/|\/$/g, "").toLowerCase();
	const normalizedPath2 = path2.replace(/^\/|\/$/g, "").toLowerCase();
	return normalizedPath1 === normalizedPath2;
}

function joinUrl(...parts: string[]): string {
	const joined = parts.join("/");
	return joined.replace(/\/+/g, "/");
}

export function getPostUrlBySlug(slug: string): string {
	return url(`/posts/${slug}/`);
}

export function getTagUrl(tag: string): string {
	if (!tag) return url("/archive/");
	return url(`/archive/?tag=${encodeURIComponent(tag.trim())}`);
}

export function getCategoryUrl(category: string | null): string {
	if (
		!category ||
		category.trim() === "" ||
		category.trim().toLowerCase() === i18n(I18nKey.uncategorized).toLowerCase()
	)
		return url("/archive/?uncategorized=true");
	return url(`/archive/?category=${encodeURIComponent(category.trim())}`);
}

export function getDir(path: string): string {
	const lastSlashIndex = path.lastIndexOf("/");
	if (lastSlashIndex < 0) {
		return "/";
	}
	return path.substring(0, lastSlashIndex + 1);
}

export function url(path: string) {
	const value = String(path ?? "");
	const base = import.meta.env.BASE_URL || "/";

	// 外链 / 协议相对 / 锚点 原样返回
	if (value.startsWith("//") || value.startsWith("#")) return value;
	if (/^[a-z][a-z0-9+.-]*:/i.test(value)) return value;

	// 已经带了 base 的路径不要重复拼接（/Echo_Blog/ 部署时尤其重要）
	const trimmedBase = base.replace(/\/$/, "");
	if (
		trimmedBase &&
		(value === trimmedBase || value.startsWith(`${trimmedBase}/`))
	) {
		return value;
	}

	return joinUrl("", base, value);
}
