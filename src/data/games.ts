/**
 * 游戏记录数据
 * ------------------------------------------------------------
 * 想加游戏，就在下面的 gamesData 数组里照抄一条改内容即可
 * （字段含义见 GameRecord，全部可选字段不填也没关系）。
 * 页面：/games/ —— 会按年份自动分组，从晚到早排列。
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
	/** 开发商（可选） */
	developer?: string;
	/** 一句话介绍或感想 */
	description?: string;
	/** 值得记住的几个瞬间 */
	highlights?: string[];
	/** 外部链接（Steam / 官网 / 攻略等） */
	link?: { name: string; url: string };
	/** 是否在时间线里高亮显示 */
	featured?: boolean;
}

export const gameStatusMeta: Record<GameStatus, { label: string; icon: string; color: string }> = {
	playing: { label: "在玩", icon: "material-symbols:play-circle-rounded", color: "#22c55e" },
	completed: { label: "已通关", icon: "material-symbols:emoji-events-rounded", color: "#f59e0b" },
	shelved: { label: "搁置", icon: "material-symbols:pause-circle-rounded", color: "#94a3b8" },
	wishlist: { label: "想玩", icon: "material-symbols:bookmark-rounded", color: "#8b5cf6" },
	dropped: { label: "弃坑", icon: "material-symbols:cancel-rounded", color: "#ef4444" },
};

const steam = (appid: number) => ({
	cover: `https://cdn.cloudflare.steamstatic.com/steam/apps/${appid}/header.jpg`,
	link: { name: "Steam 商店页", url: `https://store.steampowered.com/app/${appid}/` },
});

export const gamesData: GameRecord[] = [
	{
		id: "stardew-valley",
		title: "星露谷物语",
		originalTitle: "Stardew Valley",
		...steam(413150),
		status: "completed",
		platform: "PC · Steam",
		genres: ["模拟经营", "像素", "农场"],
		rating: 9.2,
		hours: 126,
		startDate: "2025-11-08",
		endDate: "2026-02-14",
		developer: "ConcernedApe",
		description:
			"继承了爷爷的农场，也继承了一整座小镇的四季。每天种地、钓鱼、下矿，时间过得比现实还快。",
		highlights: ["把荒草长得比人高的农场，一点点种成了花海", "冬天夜里钓上第一条传说之鱼"],
		featured: true,
	},
	{
		id: "hollow-knight",
		title: "空洞骑士",
		originalTitle: "Hollow Knight",
		...steam(367520),
		status: "completed",
		platform: "PC · Steam",
		genres: ["类银河战士恶魔城", "动作"],
		rating: 9.5,
		hours: 58,
		startDate: "2026-03-01",
		endDate: "2026-04-20",
		developer: "Team Cherry",
		description:
			"在破败的圣巢里，一盏灯、一张地图、一段没有歌词的旋律，就讲完了一个王国的故事。",
		highlights: ["第一次打赢守望者骑士，手心全是汗", "在泪水之城停下脚步，只听竖琴"],
		featured: true,
	},
	{
		id: "hades",
		title: "哈迪斯",
		originalTitle: "Hades",
		...steam(1145360),
		status: "completed",
		platform: "PC · Steam",
		genres: ["Roguelike", "动作"],
		rating: 9.0,
		hours: 47,
		startDate: "2026-07-06",
		endDate: "2026-08-22",
		developer: "Supergiant Games",
		description:
			"每次逃出冥界都失败，但每一句台词、每一把武器的组合都不会让人烦。",
		highlights: ["用一局特别顺的组合打通了最后一次逃脱", "和扎格列欧斯一起听完了片尾"],
	},
	{
		id: "persona-5-royal",
		title: "女神异闻录5 皇家版",
		originalTitle: "Persona 5 Royal",
		...steam(1687950),
		status: "shelved",
		platform: "PC · Steam",
		genres: ["JRPG", "剧情"],
		rating: 9.0,
		hours: 35,
		startDate: "2026-05-02",
		developer: "ATLUS",
		description:
			"白天是高中生，晚上是怪盗。画风、音乐和一整座东京，撑起了一个很长很长的暑假。进度停在第三学期前。",
		highlights: ["鸭志田宫殿最后那段的音乐", "第一次在天鹅绒房间合出想要的面具"],
	},
	{
		id: "black-myth-wukong",
		title: "黑神话：悟空",
		originalTitle: "Black Myth: Wukong",
		...steam(2358720),
		status: "completed",
		platform: "PC · Steam",
		genres: ["动作", "角色扮演"],
		rating: 8.5,
		hours: 42,
		startDate: "2026-08-26",
		endDate: "2026-09-30",
		developer: "游戏科学",
		description: "走过黄土岭、小雷音寺，也走了一遍从小听到大的西游。",
		highlights: ["黄风岭的变招被磨了二十多次", "打完二郎神那口气终于松下来"],
	},
	{
		id: "celeste",
		title: "蔚蓝",
		originalTitle: "Celeste",
		...steam(504230),
		status: "playing",
		platform: "PC · Steam",
		genres: ["平台跳跃", "独立"],
		rating: 8.8,
		hours: 22,
		startDate: "2026-12-01",
		developer: "Maddy Makes Games",
		description: "山就在那里。死了一次又一次之后，反而慢慢敢按下那个跳跃键。",
		highlights: ["终于爬上第一章的塔顶"],
	},
	{
		id: "it-takes-two",
		title: "双人成行",
		originalTitle: "It Takes Two",
		...steam(1426210),
		status: "completed",
		platform: "PC · Steam",
		genres: ["合作", "冒险"],
		rating: 9.0,
		hours: 14,
		startDate: "2025-10-01",
		endDate: "2025-10-05",
		developer: "Hazelight Studios",
		description: "和一个朋友从头打到尾，每一章都会换一套新玩法。",
		highlights: ["吸尘器那关笑了很久"],
	},
	{
		id: "ori-will-of-the-wisps",
		title: "精灵与萤火意志",
		originalTitle: "Ori and the Will of the Wisps",
		...steam(986350),
		status: "completed",
		platform: "PC · Steam",
		genres: ["平台跳跃", "类银河战士恶魔城"],
		rating: 9.1,
		hours: 20,
		startDate: "2025-08-12",
		endDate: "2025-08-28",
		developer: "Moon Studios",
		description: "像一本会动的绘本，每一帧都能当壁纸。",
		highlights: ["第一次学会猛击，顺着敌人的子弹飞起来"],
	},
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
