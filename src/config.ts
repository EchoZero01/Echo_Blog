import siteSettings from "./site-settings.json";
import type {
	AnnouncementConfig,
	CommentConfig,
	ExpressiveCodeConfig,
	FooterConfig,
	FullscreenWallpaperConfig,
	LicenseConfig,
	MusicPlayerConfig,
	NavBarConfig,
	ProfileConfig,
	SakuraConfig,
	SidebarLayoutConfig,
	SiteConfig,
} from "./types/config";
import { LinkPreset } from "./types/config";

// 由 admin/ 后台维护的站点设置（src/site-settings.json）
const SETTINGS = siteSettings as Record<string, any>;

// 移除i18n导入以避免循环依赖

// 定义站点语言
const SITE_LANG = "zh_CN"; // 语言代码，例如：'en', 'zh_CN', 'ja' 等。

export const siteConfig: SiteConfig = {
	title: SETTINGS.title || "澪音",
	subtitle: SETTINGS.subtitle || "EchoZero 的想法档案馆",
	// 「站点统计」组件用它计算运行天数；留空则自动取最早一篇文章的日期
	siteStartDate: SETTINGS.siteStartDate || "",

	lang: SITE_LANG,

	themeColor: {
		hue: SETTINGS.themeHue ?? 210, // 主题色的默认色相，范围从 0 到 360。例如：红色：0，青色：200，蓝绿色：250，粉色：345
		fixed: false, // 对访问者隐藏主题色选择器
	},

	// 特色页面开关配置(关闭不在使用的页面有助于提升SEO,关闭后直接在顶部导航删除对应的页面就行)
	featurePages: {
		anime: false, // 番剧页面开关
		diary: false, // 日记页面开关
		friends: true, // 友链页面开关
		projects: true, // 项目页面开关
		skills: false, // 技能页面开关
		timeline: true, // 时间线页面开关
		albums: true, // 相册页面开关
		games: true, // 游戏记录页面开关
	},

	// 顶栏标题配置
	navbarTitle: {
		// 顶栏标题文本
		text: SETTINGS.navbarTitle || "澪音",
		// 顶栏标题图标路径，默认使用 public/assets/home/home.png
		icon: "assets/home/home.png?v=2",
	},

	bangumi: {
		userId: "your-bangumi-id", // 在此处设置你的Bangumi用户ID，可以设置为 "sai" 测试
	},

	anime: {
		mode: "local", // 番剧页面模式："bangumi" 使用Bangumi API，"local" 使用本地配置
	},

	// 文章列表布局配置
	postListLayout: {
		// 默认布局模式："list" 列表模式（单列布局），"grid" 网格模式（双列布局）
		defaultMode: "grid",
		// 是否允许用户切换布局
		allowSwitch: true,
	},

	banner: {
		enable: true, // 是否启动Banner壁纸模式

		// 支持单张图片或图片数组，当数组长度 > 1 时自动启用轮播
		src: {
			desktop:
				Array.isArray(SETTINGS.bannerDesktop) && SETTINGS.bannerDesktop.length
					? SETTINGS.bannerDesktop
					: [
							"/assets/desktop-banner/d1.webp",
							"/assets/desktop-banner/d2.webp",
							"/assets/desktop-banner/d3.webp",
							"/assets/desktop-banner/d4.webp",
							"/assets/desktop-banner/d5.webp",
							"/assets/desktop-banner/d6.webp",
							"/assets/desktop-banner/d7.webp",
							"/assets/desktop-banner/d8.webp",
						], // 桌面横幅图片
			mobile:
				Array.isArray(SETTINGS.bannerMobile) && SETTINGS.bannerMobile.length
					? SETTINGS.bannerMobile
					: [
							"/assets/mobile-banner/m1.webp",
							"/assets/mobile-banner/m2.webp",
							"/assets/mobile-banner/m3.webp",
							"/assets/mobile-banner/m4.webp",
							"/assets/mobile-banner/m5.webp",
							"/assets/mobile-banner/m6.webp",
							"/assets/mobile-banner/m7.webp",
							"/assets/mobile-banner/m8.webp",
						], // 移动横幅图片
		}, // 使用本地横幅图片

		position: "center", // 等同于 object-position，仅支持 'top', 'center', 'bottom'。默认为 'center'

		carousel: {
			enable: true, // 为 true 时：为多张图片启用轮播。为 false 时：从数组中随机显示一张图片

			interval: 6, // 轮播间隔时间（秒）
		},

		waves: {
			enable: true, // 是否启用水波纹效果(这个功能比较吃性能)
			performanceMode: false, // 性能模式：减少动画复杂度(性能提升40%)
			mobileDisable: false, // 移动端禁用
		},

		// PicFlow API支持(智能图片API)
		imageApi: {
			enable: false, // 启用图片API
			url: "http://domain.com/api_v2.php?format=text&count=4", // API地址，返回每行一个图片链接的文本
		},
		// 这里需要使用PicFlow API的Text返回类型,所以我们需要format=text参数
		// 项目地址:https://github.com/matsuzaka-yuki/PicFlow-API
		// 请自行搭建API

		homeText: {
			enable: true, // 在主页显示自定义文本
			title: SETTINGS.heroTitle || "思无定式，落字成痕。", // 主页横幅主标题

			subtitle:
				Array.isArray(SETTINGS.heroSubtitles) && SETTINGS.heroSubtitles.length
					? SETTINGS.heroSubtitles
					: [
							"归于空寂，尚有余音。",
							"把想到的，都留在这里。",
							"EchoZero 的私人档案馆",
						],
			typewriter: {
				enable: true, // 启用副标题打字机效果

				speed: 100, // 打字速度（毫秒）
				deleteSpeed: 50, // 删除速度（毫秒）
				pauseTime: 2000, // 完全显示后的暂停时间（毫秒）
			},
		},

		credit: {
			enable: false, // 显示横幅图片来源文本

			text: "Describe", // 要显示的来源文本
			url: "", // （可选）原始艺术品或艺术家页面的 URL 链接
		},

		navbar: {
			transparentMode: "semifull", // 导航栏透明模式："semi" 半透明加圆角，"full" 完全透明，"semifull" 动态透明
		},
	},
	toc: {
		enable: true, // 启用目录功能
		depth: 3, // 目录深度，1-6，1 表示只显示 h1 标题，2 表示显示 h1 和 h2 标题，依此类推
	},
	generateOgImages: false, // 启用生成OpenGraph图片功能,注意开启后要渲染很长时间，不建议本地调试的时候开启
	favicon: [
		// 留空以使用默认 favicon
		// {
		//   src: '/favicon/icon.png',    // 图标文件路径
		//   theme: 'light',              // 可选，指定主题 'light' | 'dark'
		//   sizes: '32x32',              // 可选，图标大小
		// }
	],

	// 字体配置
	font: {
		zenMaruGothic: {
			// 字体文件 3.8MB（TTF），会把首屏带宽吃光；系统字体栈在中文下几乎看不出差别
			enable: false,
		},
		hanalei: {
			enable: false, // 启用 Hanalei 字体作为全局字体，适合中文去使用
		},
	},
	showLastModified: true, // 控制“上次编辑”卡片显示的开关
};
export const fullscreenWallpaperConfig: FullscreenWallpaperConfig = {
	enable: true, // 启用全屏壁纸功能,非Banner模式下生效
	src: {
		desktop: [
			"/assets/desktop-banner/d1.webp",
			"/assets/desktop-banner/d2.webp",
			"/assets/desktop-banner/d3.webp",
			"/assets/desktop-banner/d4.webp",
			"/assets/desktop-banner/d5.webp",
			"/assets/desktop-banner/d6.webp",
			"/assets/desktop-banner/d7.webp",
			"/assets/desktop-banner/d8.webp",
		], // 桌面横幅图片
		mobile: [
			"/assets/mobile-banner/m1.webp",
			"/assets/mobile-banner/m2.webp",
			"/assets/mobile-banner/m3.webp",
			"/assets/mobile-banner/m4.webp",
			"/assets/mobile-banner/m5.webp",
			"/assets/mobile-banner/m6.webp",
			"/assets/mobile-banner/m7.webp",
			"/assets/mobile-banner/m8.webp",
		], // 移动横幅图片
	}, // 使用本地横幅图片
	position: "center", // 壁纸位置，等同于 object-position
	carousel: {
		enable: true, // 启用轮播
		interval: 1, // 轮播间隔时间（秒）
	},
	zIndex: -1, // 层级，确保壁纸在背景层
	opacity: 0.8, // 壁纸透明度
	blur: 1, // 背景模糊程度
};

// 站内链接补 base：GitHub Pages 项目站部署在 /Echo_Blog/ 下，写死 /about/ 会 404
const BASE_URL = import.meta.env.BASE_URL || "/";
const withBase = (value: string) => {
	const link = String(value || "");
	if (!link.startsWith("/") || link.startsWith("//")) return link;
	const base = BASE_URL.replace(/\/$/, "");
	if (!base || link === base || link.startsWith(`${base}/`)) return link;
	return `${base}${link}`;
};

// 递归给导航链接补 base（含下拉子项）；LinkPreset 是数字枚举，原样保留
const withBaseLink = (link: any): any =>
	typeof link === "number"
		? link
		: {
				...link,
				url: withBase(link?.url ?? "/"),
				...(Array.isArray(link?.children)
					? { children: link.children.map((child: any) => withBaseLink(child)) }
					: {}),
			};

export const navBarConfig: NavBarConfig = {
	links: [
		LinkPreset.Home,
		LinkPreset.Archive,
		{
			name: "关于",
			url: "/about/",
			icon: "material-symbols:person",
			children: [LinkPreset.About, LinkPreset.Friends],
		},
		{
			name: "更多",
			url: "#",
			icon: "material-symbols:more-horiz",
			children: [
				{
					name: "项目",
					url: "/projects/",
					icon: "material-symbols:work",
				},
				{
					name: "时间线",
					url: "/timeline/",
					icon: "material-symbols:timeline",
				},
				{
					name: "相册",
					url: "/albums/",
					icon: "material-symbols:photo-library",
				},
				{
					name: "游戏记录",
					url: "/games/",
					icon: "material-symbols:sports-esports",
				},
			],
		},
	].map(withBaseLink) as NavBarConfig["links"],
};

const DEFAULT_PROFILE_LINKS: ProfileConfig["links"] = [
	{
		name: "RSS",
		icon: "material-symbols:rss-feed",
		url: withBase("/rss.xml"),
	},
	{
		name: "友链",
		icon: "material-symbols:link",
		url: withBase("/friends/"),
	},
	{
		name: "关于",
		icon: "material-symbols:info",
		url: withBase("/about/"),
	},
];

// 社交链接：在「博客管家 → 站点设置 → 社交链接」里维护，写入 site-settings.json
const SOCIAL_LINKS: ProfileConfig["links"] = Array.isArray(SETTINGS.socialLinks)
	? SETTINGS.socialLinks
			.filter((item: any) => item && (item.url || item.name))
			.map((item: any) => ({
				name: String(item.name || item.url || "链接").trim(),
				icon: String(item.icon || "material-symbols:link").trim(),
				url: withBase(String(item.url || "#").trim()),
			}))
	: [];

export const profileConfig: ProfileConfig = {
	avatar: SETTINGS.avatar || "/assets/avatar-ling.png", // 相对于 /src 目录。如果以 '/' 开头，则相对于 /public 目录
	name: SETTINGS.profileName || "澪音",
	bio: SETTINGS.profileBio || "归于空寂，尚有余音。",
	typewriter: {
		enable: true, // 启用个人简介打字机效果
		speed: 80, // 打字速度（毫秒）
	},
	links: SOCIAL_LINKS.length > 0 ? SOCIAL_LINKS : DEFAULT_PROFILE_LINKS,
};

export const licenseConfig: LicenseConfig = {
	enable: true,
	name: "CC BY-NC-SA 4.0",
	url: "https://creativecommons.org/licenses/by-nc-sa/4.0/",
};

// 文章底部的「分享」卡片（生成海报 / 复制链接）。
// enable 设为 false 就整块不显示。海报在浏览器里用 canvas 现画，二维码用 qrcode 现算，不依赖外部服务。
export const shareConfig = {
	enable: true,
};

export const expressiveCodeConfig: ExpressiveCodeConfig = {
	// 注意：某些样式（如背景颜色）已被覆盖，请参阅 astro.config.mjs 文件。
	// 请选择深色主题，因为此博客主题目前仅支持深色背景
	theme: "github-dark",
};

export const commentConfig: CommentConfig = {
	enable: false, // 启用评论功能。当设置为 false 时，评论组件将不会显示在文章区域。
	twikoo: {
		envId: "https://twikoo.vercel.app",
		lang: "zh-CN", // 设置 Twikoo 评论系统语言
	},
};

export const announcementConfig: AnnouncementConfig = {
	title: SETTINGS.announcementTitle || "公告", // 公告标题
	content:
		SETTINGS.announcementContent ||
		"此地收留无定式的思绪与不肯散去的余音。慢慢写，慢慢看。", // 公告内容
	closable: true, // 允许用户关闭公告
	link: {
		enable: true, // 启用链接
		text: "关于这里", // 链接文本
		url: "/about/", // 链接 URL
		external: false, // 内部链接
	},
};

const MUSIC = SETTINGS.music || {};

export const musicPlayerConfig: MusicPlayerConfig = {
	enable: MUSIC.enable ?? true, // 启用音乐播放器功能
	mode: MUSIC.mode || "meting", // "meting" 在线歌单 / "local" 本地歌单
	// 主题自带默认接口在部分网络下不可达，这里换成实测可用的公益镜像；
	// 若你自己部署了 Meting，替换成自己的地址即可。
	meting_api:
		MUSIC.meting_api ||
		"https://api.injahow.cn/meting/?server=:server&type=:type&id=:id&auth=:auth&r=:r",
	id: MUSIC.id || "14164869977", // 网易云歌单 ID
	server: MUSIC.server || "netease", // 音乐平台
	type: MUSIC.type || "playlist", // 类型：playlist / song / album
	auth: MUSIC.auth || "", // 可选鉴权
};

export const footerConfig: FooterConfig = {
	enable: true, // 是否启用Footer HTML注入功能
};

// 直接编辑 FooterConfig.html 文件来添加备案号等自定义内容

/**
 * 侧边栏布局配置
 * 用于控制侧边栏组件的显示、排序、动画和响应式行为
 */
export const sidebarLayoutConfig: SidebarLayoutConfig = {
	// 是否启用侧边栏功能
	enable: true,

	// 侧边栏位置：左侧或右侧
	position: "left",

	// 侧边栏组件配置列表
	components: [
		{
			// 组件类型：用户资料组件
			type: "profile",
			// 是否启用该组件
			enable: true,
			// 组件显示顺序（数字越小越靠前）
			order: 1,
			// 组件位置："top" 表示固定在顶部
			position: "top",
			// CSS 类名，用于应用样式和动画
			class: "onload-animation",
			// 动画延迟时间（毫秒），用于错开动画效果
			animationDelay: 0,
		},
		{
			// 组件类型：公告组件
			type: "announcement",
			// 是否启用该组件（现在通过统一配置控制）
			enable: true,
			// 组件显示顺序
			order: 2,
			// 组件位置："top" 表示固定在顶部
			position: "top",
			// CSS 类名
			class: "onload-animation",
			// 动画延迟时间
			animationDelay: 50,
		},
		{
			// 组件类型：分类组件
			type: "categories",
			// 是否启用该组件
			enable: true,
			// 组件显示顺序
			order: 3,
			// 组件位置："sticky" 表示粘性定位，可滚动
			position: "sticky",
			// CSS 类名
			class: "onload-animation",
			// 动画延迟时间
			animationDelay: 150,
			// 响应式配置
			responsive: {
				// 折叠阈值：当分类数量超过5个时自动折叠
				collapseThreshold: 5,
			},
		},
		{
			// 组件类型：标签组件
			type: "tags",
			// 是否启用该组件
			enable: true,
			// 组件显示顺序
			order: 5,
			// 组件位置："sticky" 表示粘性定位
			position: "sticky",
			// CSS 类名
			class: "onload-animation",
			// 动画延迟时间
			animationDelay: 250,
			// 响应式配置
			responsive: {
				// 折叠阈值：当标签数量超过20个时自动折叠
				collapseThreshold: 20,
			},
		},
		{
			// 组件类型：站点统计（文章/分类/标签/字数/运行天数/最后更新）
			type: "site-stats",
			enable: true,
			order: 6,
			// "right" = 放到右侧栏（桌面宽屏显示；窄屏时会回到左侧栏底部）
			position: "right",
			class: "onload-animation",
			animationDelay: 300,
		},
		{
			// 组件类型：日历（高亮有文章的日子，可翻月）
			type: "calendar",
			enable: true,
			order: 7,
			// "right" = 放到右侧栏（桌面宽屏显示；窄屏时会回到左侧栏底部）
			position: "right",
			class: "onload-animation",
			animationDelay: 350,
		},
	],

	// 默认动画配置
	defaultAnimation: {
		// 是否启用默认动画
		enable: true,
		// 基础延迟时间（毫秒）
		baseDelay: 0,
		// 递增延迟时间（毫秒），每个组件依次增加的延迟
		increment: 50,
	},

	// 响应式布局配置
	responsive: {
		// 断点配置（像素值）
		breakpoints: {
			// 移动端断点：屏幕宽度小于768px
			mobile: 768,
			// 平板端断点：屏幕宽度小于1024px
			tablet: 1024,
			// 桌面端断点：屏幕宽度小于1280px
			desktop: 1280,
		},
		// 不同设备的布局模式
		//hidden:不显示侧边栏(桌面端)   drawer:抽屉模式(移动端不显示)   sidebar:显示侧边栏
		layout: {
			// 移动端：抽屉模式
			mobile: "sidebar",
			// 平板端：显示侧边栏
			tablet: "sidebar",
			// 桌面端：显示侧边栏
			desktop: "sidebar",
		},
	},
};

export const sakuraConfig: SakuraConfig = {
	enable: false, // 默认关闭樱花特效
	sakuraNum: 21, // 樱花数量
	limitTimes: -1, // 樱花越界限制次数，-1为无限循环
	size: {
		min: 0.5, // 樱花最小尺寸倍数
		max: 1.1, // 樱花最大尺寸倍数
	},
	opacity: {
		min: 0.3, // 樱花最小不透明度
		max: 0.9, // 樱花最大不透明度
	},
	speed: {
		horizontal: {
			min: -1.7, // 水平移动速度最小值
			max: -1.2, // 水平移动速度最大值
		},
		vertical: {
			min: 1.5, // 垂直移动速度最小值
			max: 2.2, // 垂直移动速度最大值
		},
		rotation: 0.03, // 旋转速度
		fadeSpeed: 0.03, // 消失速度，不应大于最小不透明度
	},
	zIndex: 100, // 层级，确保樱花在合适的层级显示
};

// Pio 看板娘配置
// 看板娘：大肥鱼（Cubism 3，oh-my-live2d 引擎）
// 模型 19MB（moc3 16.5MB 无法再压 + 纹理 2.6MB），所以默认不自动加载：
// 左下角有一个「召唤看板娘」按钮，点了才下载；点过之后会记住，下次自动出现。
// 想让所有访客一进来就看到，把 autoLoad 改成 true（代价是每次首屏多下 19MB）。
export const modelLive2DConfig = {
	enable: false, // 总开关
	autoLoad: true, // true = 页面加载完自动出现
	mobileDisplay: false, // 手机上不显示
	position: "left" as "left" | "right", // 左右停靠（右边留给音乐播放器）
	modelName: "ATRI",
	modelPath: "/pio/models/atri/atri.model3.json", // public 下的路径
	scale: 0.18, // 模型缩放，越大越占地方（0.18 全身+气泡都不挡）
	positionXY: [0, 12] as [number, number], // 模型在舞台里的偏移
	stageWidth: 320,
	stageHeight: 430,
	primaryColor: "#33a6dc", // 状态条、菜单的主色
	showStatusBar: false, // 底部那条状态栏
	aboutLink: "/about/", // 菜单里「关于看板娘」跳到哪
	tips: ["欢迎来澪音～", "今天也要好好写", "摸鱼中…", "别戳啦～"],
};

export const pioConfig: import("./types/config").PioConfig = {
	enable: true, // 启用看板娘
	models: ["/pio/models/pio/model.json"], // 默认模型路径（public/pio/models 下）
	position: "left", // 左边，右边留给音乐播放器
	width: 280, // 默认宽度
	height: 250, // 默认高度
	mode: "draggable", // 可拖拽
	hiddenOnMobile: true, // 手机上隐藏，别挡内容
	dialog: {
		welcome: "欢迎来到澪音的小站～", // 欢迎词
		touch: [
			"摸头要收费的哦",
			"嘿嘿，痒痒的",
			"今天也要好好写东西呀",
			"别戳啦，我在发呆呢",
		], // 触摸提示
		home: "点这里回到首页～", // 首页提示
		skin: ["想看我换衣服吗？", "这件新衣服好看吗～"], // 换装提示
		close: "那我去睡了，晚安～", // 关闭提示
		link: "/about/", // 关于链接
	},
};

// 导出所有配置的统一接口
export const widgetConfigs = {
	profile: profileConfig,
	announcement: announcementConfig,
	music: musicPlayerConfig,
	layout: sidebarLayoutConfig,
	sakura: sakuraConfig,
	fullscreenWallpaper: fullscreenWallpaperConfig,
	pio: pioConfig, // 添加 pio 配置
} as const;

export const umamiConfig = {
	enabled: false, // 是否显示Umami统计
	apiKey: import.meta.env.UMAMI_API_KEY || "api_xxxxxxxx", // API密钥优先从环境变量读取，否则使用配置文件中的值
	baseUrl: "https://api.umami.is", // Umami Cloud API地址
	scripts: `
<script defer src="XXXX.XXX" data-website-id="ABCD1234"></script>
  `.trim(), // 上面填你要插入的Script,不用再去Layout中插入
} as const;
