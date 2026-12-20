/**
 * 相册类型定义（外链 / 本地两种模式共用）
 *
 * 一个相册对应 public/images/albums/<文件夹>/info.json，
 * 字段说明见 docs/相册与游戏记录-实现思路.md。
 */

export interface PhotoSettings {
	aperture?: string;
	shutter?: string;
	iso?: string;
	focal?: string;
}

export interface Photo {
	/** 相册内唯一 id */
	id: string;
	/** 图片地址：外链模式是 https 链接，本地模式是 /images/albums/... */
	src: string;
	/** 缩略图地址（可选） */
	thumbnail?: string;
	alt?: string;
	title?: string;
	description?: string;
	tags?: string[];
	date?: string;
	location?: string;
	width?: number;
	height?: number;
	camera?: string;
	lens?: string;
	settings?: PhotoSettings;
}

export interface AlbumGroup {
	/** 文件夹名，同时是页面地址 /albums/<id>/ */
	id: string;
	title: string;
	description: string;
	cover: string;
	date: string;
	location: string;
	tags: string[];
	layout: "grid" | "masonry";
	columns: number;
	photos: Photo[];
}
