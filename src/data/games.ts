/**
 * 游戏记录数据
 * ------------------------------------------------------------
 * 想加游戏，就在下面的 gamesData 数组里照抄一条模板改内容即可
 * （字段含义见 GameRecord，带 ? 的字段不填也没关系）。
 * 页面：/games/ —— 会按年份自动分组，从晚到早排列。
 *
 * 详细步骤和常见问题请看：docs/相册与游戏记录-添加指南.md
 *
 * 模板（把 // 去掉就是一条记录，每条之间用英文逗号隔开）：
 *
 * 	{
 * 		id: "my-game",
 * 		title: "游戏名",
 * 		originalTitle: "Original Name",
 * 		status: "completed",
 * 		platform: "PC · Steam",
 * 		genres: ["动作", "独立"],
 * 		rating: 9.0,
 * 		hours: 30,
 * 		startDate: "2026-01-01",
 * 		endDate: "2026-01-20",
 * 		description: "一句话感想",
 * 		highlights: ["最难忘的瞬间"],
 * 		cover: "https://你的图床/封面.jpg",
 * 		link: { name: "Steam 商店页", url: "https://store.steampowered.com/app/123456/" },
 * 	},
 */

export type GameStatus = "playing" | "completed" | "shelved" | "wishlist" | "dropped";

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
}

export const gameStatusMeta: Record<GameStatus, { label: string; icon: string; color: string }> = {
	playing: { label: "在玩", icon: "material-symbols:play-circle-rounded", color: "#22c55e" },
	completed: { label: "已通关", icon: "material-symbols:emoji-events-rounded", color: "#f59e0b" },
	shelved: { label: "搁置", icon: "material-symbols:pause-circle-rounded", color: "#94a3b8" },
	wishlist: { label: "想玩", icon: "material-symbols:bookmark-rounded", color: "#8b5cf6" },
	dropped: { label: "弃坑", icon: "material-symbols:cancel-rounded", color: "#ef4444" },
};

/** 你的游戏记录：现在是空的，照上面的模板往里加吧。 */
export const gamesData: GameRecord[] = [
	// 在这里添加记录，例如：
	// {
	// 	id: "my-first-game",
	// 	title: "我的第一款游戏",
	// 	status: "completed",
	// 	platform: "PC · Steam",
	// 	startDate: "2026-01-01",
	// 	endDate: "2026-01-20",
	// 	rating: 9.0,
	// 	hours: 30,
	// },
];

/** 年 / 月 / 日 的锚点日期：有结束日期用结束日期，在玩中的用开始日期 */
function anchorDate(game: GameRecord): string {
	return game.endDate || game.startDate;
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

	return {
		total: gamesData.length,
		completed: byStatus.completed,
		playing: byStatus.playing,
		totalHours: gamesData.reduce((sum, g) => sum + (g.hours || 0), 0),
		averageRating,
		byStatus,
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
