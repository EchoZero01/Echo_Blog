/**
 * 游戏记录：类型、状态说明和统计函数
 * ------------------------------------------------------------
 * 数据本身在 ./games.json（一个数组，一个游戏一项；关卡记录写在该游戏的 levels 里）。
 * 推荐用「博客管家」→「游戏记录」维护，也可以手动改 src/data/games.json。
 * 字段说明与示例：docs/相册与游戏记录-添加指南.md
 *
 * 页面：/games/ —— 会按年份自动分组、自动统计。
 */

import gamesRaw from "./games.json";

export type GameStatus = "playing" | "completed" | "shelved" | "wishlist" | "dropped";

/** 关卡（levels 数组里的一项）的通关状态 */
export type LevelStatus = "cleared" | "in-progress" | "dropped" | "todo";

/** 一个游戏下的一条关卡记录 */
export interface GameLevel {
	/** 关卡名，比如「第一章 · 被遗忘的城市」 */
	name: string;
	/** 难度：1–100 的数字，按 difficultyTiers 分档显示称号和颜色（100 是「离谱」） */
	difficulty?: number;
	/** 通关时长，单位：分钟（65 = 1 小时 5 分） */
	clearTime?: number;
	/** 死亡次数 */
	deaths?: number;
	/** 通关状态 */
	status: LevelStatus;
	/** 日期 YYYY-MM-DD（可选） */
	date?: string;
	/** 备注（可选） */
	note?: string;
	/** 这一关自己的封面小图（外链或 /assets/... 本地图，可选） */
	cover?: string;
	/** 这一关的 B 站视频链接（可选） */
	video?: string;
}

export interface GameRecord {
	/** 唯一标识，别和别的游戏重复 */
	id: string;
	/** 游戏名 */
	title: string;
	/** 原名（可选） */
	originalTitle?: string;
	/** 封面图地址（外链或 /assets/... 本地图都行） */
	cover?: string;
	status: GameStatus;
	/** 平台，比如 "PC · Steam" */
	platform?: string;
	/** 类型标签，比如 ["动作", "独立"] */
	genres?: string[];
	/** 个人评分 0–10（可选） */
	rating?: number;
	/** 游玩时长（小时，可选） */
	hours?: number;
	/** 开始日期 YYYY-MM-DD */
	startDate: string;
	/** 通关/搁置日期 YYYY-MM-DD（在玩就不填） */
	endDate?: string;
	/** 一句话介绍或感想 */
	description?: string;
	/** 值得记住的几个瞬间 */
	highlights?: string[];
	/** 外部链接（Steam / 官网 / 攻略等） */
	link?: { name: string; url: string };
	/** B 站视频链接（可选，实况 / 回顾） */
	video?: string;
	/** 关卡记录（可选）：一个游戏下可以记录多关 */
	levels?: GameLevel[];
}

/** 难度分档：分数从低到高，颜色从绿一路过渡到红；100 分单独是粉色 */
export interface DifficultyTier {
	label: string;
	min: number;
	max: number;
	color: string;
}

export const difficultyTiers: DifficultyTier[] = [
	{ label: "新手", min: 1, max: 9, color: "#15803d" },
	{ label: "简单", min: 10, max: 19, color: "#16a34a" },
	{ label: "中等", min: 20, max: 29, color: "#65a30d" },
	{ label: "进阶", min: 30, max: 39, color: "#ca8a04" },
	{ label: "挑战", min: 40, max: 49, color: "#d97706" },
	{ label: "历练", min: 50, max: 59, color: "#ea580c" },
	{ label: "受苦", min: 60, max: 69, color: "#dc2626" },
	{ label: "噩梦", min: 70, max: 79, color: "#b91c1c" },
	{ label: "地狱", min: 80, max: 89, color: "#991b1b" },
	{ label: "炼狱", min: 90, max: 99, color: "#7f1d1d" },
	{ label: "离谱", min: 100, max: 100, color: "#ec4899" },
];

/**
 * 把数据里的难度转成 1–100 的分数。
 * 兼容早期写成字符串的旧数据（"85" → 85）；填的不是数字（如 "困难"）就当没填，返回 undefined。
 */
export function getDifficultyScore(value: unknown): number | undefined {
	if (typeof value === "number") {
		return Number.isFinite(value) && value >= 1 && value <= 100 ? Math.round(value) : undefined;
	}
	if (typeof value === "string" && value.trim() !== "") {
		const n = Number(value);
		if (Number.isFinite(n) && n >= 1 && n <= 100) return Math.round(n);
	}
	return undefined;
}

/** 根据分数（1–100）拿到对应的难度档位（称号 + 颜色）；分数无效时返回 null */
export function getDifficultyTier(value: unknown): DifficultyTier | null {
	const score = getDifficultyScore(value);
	if (score === undefined) return null;
	return difficultyTiers.find((t) => score >= t.min && score <= t.max) || null;
}

export const gameStatusMeta: Record<GameStatus, { label: string; icon: string; color: string }> = {
	playing: { label: "在玩", icon: "material-symbols:play-circle-rounded", color: "#22c55e" },
	completed: { label: "已通关", icon: "material-symbols:emoji-events-rounded", color: "#f59e0b" },
	shelved: { label: "搁置", icon: "material-symbols:pause-circle-rounded", color: "#94a3b8" },
	wishlist: { label: "想玩", icon: "material-symbols:bookmark-rounded", color: "#8b5cf6" },
	dropped: { label: "弃坑", icon: "material-symbols:cancel-rounded", color: "#ef4444" },
};

export const gameLevelStatusMeta: Record<
	LevelStatus,
	{ label: string; icon: string; color: string }
> = {
	cleared: { label: "已通关", icon: "material-symbols:check-circle-rounded", color: "#22c55e" },
	"in-progress": {
		label: "挑战中",
		icon: "material-symbols:play-circle-rounded",
		color: "#3b82f6",
	},
	dropped: { label: "已放弃", icon: "material-symbols:cancel-rounded", color: "#ef4444" },
	todo: { label: "待挑战", icon: "material-symbols:radio-button-unchecked-rounded", color: "#94a3b8" },
};

/** 全部游戏记录：来自 src/data/games.json；现在是空数组，去加第一条吧。 */
export const gamesData: GameRecord[] = gamesRaw as unknown as GameRecord[];

/** 年 / 月 / 日 的锚点日期：有结束日期用结束日期，在玩中的用开始日期 */
function anchorDate(game: GameRecord): string {
	return game.endDate || game.startDate;
}

/** 把「分钟」格式化成好读的文字：65 → 1 小时 5 分，45 → 45 分钟 */
export function formatClearTime(minutes?: number): string {
	if (typeof minutes !== "number" || !Number.isFinite(minutes) || minutes <= 0) return "";
	const total = Math.round(minutes);
	const h = Math.floor(total / 60);
	const m = total % 60;
	if (h > 0 && m > 0) return `${h} 小时 ${m} 分`;
	if (h > 0) return `${h} 小时`;
	return `${m} 分钟`;
}

/** 统计一组关卡：总数、各状态数量、累计死亡、通关总时长（分钟） */
export function getLevelStats(levels?: GameLevel[]) {
	const list = Array.isArray(levels) ? levels : [];
	let cleared = 0;
	let inProgress = 0;
	let dropped = 0;
	let todo = 0;
	let deaths = 0;
	let clearMinutes = 0;
	let maxDifficulty = 0;
	for (const level of list) {
		if (level.status === "cleared") cleared++;
		else if (level.status === "in-progress") inProgress++;
		else if (level.status === "dropped") dropped++;
		else if (level.status === "todo") todo++;
		if (typeof level.deaths === "number") deaths += level.deaths;
		if (typeof level.clearTime === "number") clearMinutes += level.clearTime;
		const score = getDifficultyScore(level.difficulty);
		if (score !== undefined && score > maxDifficulty) maxDifficulty = score;
	}
	return { total: list.length, cleared, inProgress, dropped, todo, deaths, clearMinutes, maxDifficulty };
}

export function getGameStats() {
	const byStatus = Object.fromEntries(
		(Object.keys(gameStatusMeta) as GameStatus[]).map((s) => [
			s,
			gamesData.filter((g) => g.status === s).length,
		])
	) as Record<GameStatus, number>;

	const rated = gamesData.filter((g) => typeof g.rating === "number");
	const averageRating = rated.length
		? Math.round((rated.reduce((sum, g) => sum + (g.rating || 0), 0) / rated.length) * 10) / 10
		: 0;

	const levels = gamesData.reduce(
		(acc, g) => {
			const s = getLevelStats(g.levels);
			acc.totalLevels += s.total;
			acc.clearedLevels += s.cleared;
			acc.totalLevelDeaths += s.deaths;
			acc.totalClearMinutes += s.clearMinutes;
			return acc;
		},
		{ totalLevels: 0, clearedLevels: 0, totalLevelDeaths: 0, totalClearMinutes: 0 }
	);

	return {
		total: gamesData.length,
		completed: byStatus.completed,
		playing: byStatus.playing,
		totalHours: gamesData.reduce((sum, g) => sum + (g.hours || 0), 0),
		averageRating,
		byStatus,
		...levels,
	};
}

export function getGamesByYear(): { year: number; games: GameRecord[] }[] {
	const groups = new Map<number, GameRecord[]>();
	for (const game of gamesData) {
		// 在玩的游戏只出现在上方「现在在玩」区块，不重复进年份时间线
		if (game.status === "playing") continue;
		const year = Number(anchorDate(game).slice(0, 4));
		if (!groups.has(year)) groups.set(year, []);
		groups.get(year)!.push(game);
	}
	return [...groups.entries()]
		.sort((a, b) => b[0] - a[0])
		.map(([year, games]) => ({
			year,
			games: [...games].sort((a, b) => anchorDate(b).localeCompare(anchorDate(a))),
		}));
}

export function getGameAnchorDate(game: GameRecord): string {
	return anchorDate(game);
}

/**
 * 把视频字段整理成能点的链接（只写了 BV 号或 b23.tv 短链也能用）：
 *   "BV1xx411c7mD" → https://www.bilibili.com/video/BV1xx411c7mD
 *   "b23.tv/xxxx" / "bili2233.cn/xxxx" → 自动补 https://
 *   已经是 http(s) 链接的原样返回
 */
export function toVideoUrl(value: unknown): string | undefined {
	const raw = String(value ?? "").trim();
	if (!raw) return undefined;
	if (/^BV[0-9A-Za-z]{10}$/i.test(raw)) return `https://www.bilibili.com/video/${raw}`;
	if (/^(?:b23\.tv|bili2233\.cn)\//i.test(raw)) return `https://${raw}`;
	return raw;
}
