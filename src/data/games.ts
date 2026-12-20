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
	/** 难度设置：自由文字，比如 简单 / 普通 / 困难 / 极难 / 自定义 */
	difficulty?: string;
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
	/** 关卡记录（可选）：一个游戏下可以记录多关 */
	levels?: GameLevel[];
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
	for (const level of list) {
		if (level.status === "cleared") cleared++;
		else if (level.status === "in-progress") inProgress++;
		else if (level.status === "dropped") dropped++;
		else if (level.status === "todo") todo++;
		if (typeof level.deaths === "number") deaths += level.deaths;
		if (typeof level.clearTime === "number") clearMinutes += level.clearTime;
	}
	return { total: list.length, cleared, inProgress, dropped, todo, deaths, clearMinutes };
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
