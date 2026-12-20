# 澪音 · EchoZero｜Astro + Mizuki 正式站

这是**真正的 Mizuki 站**：Astro 5 + Mizuki v6.1，文章是 Markdown，构建产物是纯静态 HTML。
和之前那个「单文件本地想法站」是两套东西——旧站保留在桌面，作为本地工具；这里负责对外发布。

![首页](docs/preview-home.png)
![文章页](docs/preview-post.png)
![移动端](docs/preview-mobile.png)

---

## 看板娘（Live2D）

**当前用的是主题自带的 Pio 小模型**（Cubism 2.1，约 2MB，进站约 8 秒自动出现在左下角，手机不显示）。配置在 `src/config.ts` 的 `pioConfig`：

```ts
export const pioConfig: import("./types/config").PioConfig = {
	enable: true,                    // 总开关；关掉改 false
	models: ["/pio/models/pio/model.json"], // 可以放多个，会多出一个「换装」按钮
	position: "left",                // left / right
	width: 280,
	height: 250,
	mode: "draggable",               // draggable 可拖 / fixed 固定
	hiddenOnMobile: true,
	dialog: {
		welcome: "欢迎来到澪音的小站～",
		touch: ["摸头要收费的哦", "嘿嘿，痒痒的", "今天也要好好写东西呀", "别戳啦，我在发呆呢"],
		home: "点这里回到首页～",
		skin: ["想看我换衣服吗？", "这件新衣服好看吗～"],
		close: "那我去睡了，晚安～",
		link: "/about/",
	},
};
```

- 模型：`public/pio/models/pio/`（`model.json` + `model.moc` + textures + motions）
- 运行时：`public/pio/static/l2d.js`（Cubism 2.1 渲染）、`pio.js`（Paul_Pio 插件，负责气泡/按钮/触摸）、`pio.css`
- 组件：`src/components/widget/Pio.svelte`（等页面 load 之后用 `requestIdleCallback` 才加载脚本，不抢首屏）

想改互动，改的是 `dialog` 里的文案（最简单），或者 `public/pio/static/pio.js` 里的 `action.touch / buttons / welcome`；组件里 `new Paul_Pio(pioOptions)` 就是唯一入口。

### 另一个可用的模型：ATRI（当前关闭）

`modelLive2DConfig.enable` 现在是 `false`。它用 oh-my-live2d 引擎（Cubism 3），模型放在 `public/pio/models/atri/`，整包 1.4MB。想换回去：`pioConfig.enable = false`、`modelLive2DConfig.enable = true`。三个模型都留在仓库里，随时可以切。

### 为什么之前的大肥鱼没上

大肥鱼（DeepSeek-chan）是 Cubism 3，`dafeiyu.moc3` 一个文件 16.5MB，压完整包 19MB，从 Cloudflare 到国内只有 6–30KB/s，首次加载要 20 分钟，已下线。本地备份在 `D:\AI_project\_dafeiyu_raw`。

## 看板娘（Live2D / Pio）

已经打开，配置在 `src/config.ts` 的 `pioConfig`：

```ts
export const pioConfig = {
	enable: true,                 // 关掉就改 false
	models: ["/pio/models/pio/model.json"],
	position: "left",             // left / right
	width: 280,
	height: 250,
	mode: "draggable",            // draggable 可拖 / fixed 固定
	hiddenOnMobile: true,         // 手机上隐藏
	dialog: { welcome: "...", touch: [...], home: "...", skin: [...], close: "...", link: "/about/" },
};
```

- 模型放在 `public/pio/models/pio/`（`model.json` + `.moc` + `textures/` + `motions/`），换模型就是换这个目录并把 `models` 指向新的 `model.json`。
- 运行时 `l2d.js` / `pio.js` 在 `public/pio/static/`，样式 `pio.css` 也是本地文件，不走任何 CDN。
- 为了不抢首屏带宽，模型是**页面 load 之后 + 浏览器空闲时**才加载（约 2MB），所以首屏不会因为它变慢；`/pio/*` 在 Cloudflare 上缓存一周。
- 想彻底关掉：把 `enable` 改成 `false` 就行，资源不会加载。

## 1. 已经做好的定制

| 项目 | 现状 | 改哪里 |
| --- | --- | --- |
| 站名 / 副标题 | 澪音 / EchoZero 的想法档案馆 | `src/config.ts` → `siteConfig.title` / `subtitle` |
| 语言 | 简体中文（`zh_CN`） | `siteConfig.lang` |
| 主题色 | 蓝色（色相 210），访客可自选 | `siteConfig.themeColor.hue` / `fixed` |
| Hero 主标题 | 思无定式，落字成痕。 | `siteConfig.banner.homeText.title` |
| Hero 副标题 | 打字机轮播三句 | `siteConfig.banner.homeText.subtitle` |
| 头像 | 自绘「澪」蓝底头像 | `public/assets/avatar-ling.png` + `profileConfig.avatar` |
| 导航 | 主页 / 归档 / 关于（关于/友链）/ 更多（项目/时间线） | `navBarConfig.links` |
| 公告 | 「此地收留无定式的思绪……」 | `announcementConfig` |
| 页脚 | © 2026 澪音 + Astro/Mizuki 署名 | `src/FooterConfig.html` |
| 音乐 | Meting 在线歌单 14164869977 | `musicPlayerConfig` |
| 看板娘 | 已关闭 | `pioConfig.enable` |
| 示例文章 | 3 篇中文文章 | `src/content/posts/` |

> 主题自带的演示壁纸、文章封面、友链（Astro / Mizuki Docs）都是主题作者的示例素材，公开上线前建议换成自己的图片和链接。

---

## 2. 本地跑起来

### 环境

- **Node.js ≥ 20**（推荐 22 LTS；本机用 26 也能跑）
- **pnpm 9.14.4**（主题的 `preinstall` 强制要求 pnpm，用 npm 会直接失败）

```bash
# 没有 pnpm 的话，二选一
corepack enable
# 或
npm i -g pnpm@9.14.4
```

### 启动

```bash
cd mizuki-astro
pnpm install
pnpm dev            # http://localhost:4321
```

### 构建

```bash
pnpm build          # astro build + pagefind 搜索索引
pnpm preview        # 本地预览构建产物
```

产物在 `dist/`。

---

## 3. 目录结构

```text
mizuki-astro/
├─ src/
│  ├─ config.ts            # ★ 全站配置（站名/导航/资料卡/公告/音乐/侧栏）
│  ├─ site-settings.json   # ★ 博客管家维护的设置（标题/头像/壁纸/音乐）
│  ├─ FooterConfig.html    # 页脚 HTML
│  ├─ content/
│  │  ├─ posts/            # ★ 文章（Markdown）
│  │  └─ spec/             # about / friends 等页面内容
│  ├─ pages/               # 路由
│  ├─ layouts/             # 布局（Hero 标题在这里）
│  ├─ components/          # 组件（含 MusicPlayer.svelte）
│  ├─ styles/              # 全局样式与 Tailwind
│  └─ assets/images/       # 参与构建的图片
├─ public/assets/          # 静态资源：壁纸、头像、音乐等
├─ admin/                  # ★ 本地后台（双击 启动博客后台.bat）
├─ scripts/
│  ├─ new-post.js          # 新建文章
│  ├─ import-backup.mjs    # ★ 旧站 ZIP 备份迁移（含图片）
│  └─ import-thoughts.mjs  # 旧站文稿迁移（纯文字）
├─ astro.config.mjs        # 站点 URL、集成、Markdown 插件
├─ package.json
└─ pnpm-lock.yaml
```

---

## 3.5 博客管家（本地后台，推荐日常使用）

不想记 Markdown 和文件路径的话，用自带的本地后台：**双击项目根目录的 `启动博客后台.bat`**，浏览器会自动打开 <http://127.0.0.1:4173>。

![博客管家](docs/admin.png)

七个页面（六个内容页 + 发布）：

| 页面 | 能做什么 |
| --- | --- |
| **文章** | 列表、搜索、新建、编辑、删除；支持封面图上传、草稿、置顶；删除的文章进 `admin/trash/`，可手动找回 |
| **相册** | 新建 / 编辑 / 删除外链相册：相册名、简介、日期、地点、标签、布局（网格/瀑布流）、列数、隐藏、封面，以及逐行增删的照片（地址、标题、替代文字）。删除的相册移到 `admin/trash/albums/` |
| **游戏记录** | 新建 / 编辑 / 删除游戏，上下调整顺序；带 **关卡记录**（关卡名、**难度 1–100 分级**、通关时长、死亡数、通关状态、日期、备注、**关卡封面上传**、**B 站视频链接**）逐关填写和汇总。游戏本身也能填 B 站视频。统计与年份由页面自动算 |
| **导入旧站** | 拖入旧站「备份全部」的 ZIP，自动生成文章 + 图片 + 视频 + 网易云/B站卡片；可勾选覆盖同名文章 |
| **站点设置** | 站名、副标题、顶栏名字、首页大标题/打字机副标题、主题色相、昵称/简介、站点开始日期、**社交链接**（增删图标/名称/地址）、公告、音乐歌单与接口 |
| **形象素材** | 上传头像、桌面壁纸、手机壁纸；点 × 移除；立即写入设置 |
| **发布上线** | 查看 git 改动 → 填提交说明 → 一键 `git add / commit / push`，并显示执行日志 |

> **更新提示**：管家是本地程序，升级后要**关掉运行它的黑色窗口，再双击一次 `启动博客后台.bat`**，新标签页才会出现。

它直接读写本仓库文件：

- 文章 → `src/content/posts/*.md`
- 相册 → `public/images/albums/<相册文件夹>/info.json`（外链模式；本地模式相册只读）
- 游戏记录 → `src/data/games.json`（类型和统计函数在 `src/data/games.ts`）
- 设置 → `src/site-settings.json`（`config.ts` 从这里取值，构建时注入）
- 上传的图 → `public/assets/uploads/`（封面在 `public/assets/posts/<文章>/`，关卡封面在 `public/assets/games/<游戏 id>/`）

注意事项：

- 只监听 `127.0.0.1`，**不要改成 0.0.0.0 或暴露到公网**；
- 「发布」用的是本机的 Git 凭据，第一次可能需要登录 GitHub；
- 发布后 GitHub Actions 约 1–2 分钟完成构建，刷新线上地址即可看到；
- 后台只负责改文件，图片建议先压缩（WebP，单张 < 500KB），否则仓库会变大。

不想开后台时，也可以直接改 `src/site-settings.json` 和 `src/content/posts/*.md`，效果一样。

---

## 4. 改成你自己的

### 4.1 基本信息

打开 `src/config.ts`，从上往下改：

- `siteConfig.title` / `subtitle` / `lang`
- `siteConfig.themeColor.hue`：0 红、35 橙、120 绿、210 蓝、280 紫、345 粉
- `siteConfig.navbarTitle.text`：左上角名字
- `siteConfig.banner.homeText`：首屏大标题与打字机句子
- `profileConfig`：头像、昵称、简介、社交链接（推荐用后台改，见 4.6）
- `announcementConfig`：公告
- `footerConfig` 与 `src/FooterConfig.html`：备案号、版权

### 4.2 换壁纸

1. 把图片放进 `public/assets/desktop-banner/`（桌面）和 `public/assets/mobile-banner/`（移动端），格式建议 `.webp`，桌面 1920×1080、移动 1080×1920。
2. 在 `siteConfig.banner.src` 里写路径数组。数组多于一张时自动轮播，间隔由 `banner.carousel.interval`（秒）控制；只想用一张就写一个元素并把 `carousel.enable` 设为 `false`。
3. 首页主标题会压在图中央，建议选主体偏上或留白较多的图。

### 4.3 项目展示页

`/projects/` 的卡片在 `src/data/projects.ts` 的 `projectsData` 数组里，**主题自带的示例项目已经清空**，现在打开是「还没有添加项目」的空状态。

填一个项目的样子：

```ts
export const projectsData: Project[] = [
  {
    id: "my-blog",                 // 唯一即可
    title: "澪音博客",
    description: "用 Astro + Mizuki 搭的个人站。",
    image: "/assets/uploads/banner-xxx.jpg", // 可留空
    category: "web",               // web | mobile | desktop | other
    techStack: ["Astro", "Svelte", "Tailwind"],
    status: "completed",           // completed | in-progress | planned
    startDate: "2026-09-01",
    endDate: "2026-11-01",         // 可省
    featured: true,                // 是否放在「精选项目」
    liveDemo: "https://echozero01.github.io/Echo_Blog/",
    sourceCode: "https://github.com/EchoZero01/Echo_Blog",
  },
];
```

页面顶部的统计（项目总数 / 已完成 / 进行中 / 技术栈）会自动跟着算。

### 4.4 写文章

```bash
pnpm new-post            # 按提示生成一篇
# 或者直接在 src/content/posts/ 新建 .md
```

frontmatter 必填 `title`、`published`：

```yaml
---
title: 文章标题
published: 2026-11-28
updated: 2026-11-29          # 可选
description: 列表里显示的摘要
image: /assets/desktop-banner/d2.webp   # 可选，文章封面
tags: ["随笔", "建站"]
category: 随笔
pinned: false                # 置顶
draft: false                 # true 则不出现在列表
---
```

支持：`> [!NOTE]` 提示块、LaTeX 公式、Mermaid、代码高亮、`::github{repo="user/repo"}` 卡片、图片灯箱等。

### 4.5 侧边栏：站点统计 + 日历

按 <https://docs.mizuki.mysqil.com/Sidepanel/site-stats/> 与 <https://docs.mizuki.mysqil.com/Sidepanel/calendar/> 的配置说明，把两个新组件做进了本仓库（主题 v6.1 原本没有）。

- **站点统计** `src/components/widget/SiteStats.astro`
  自动统计：文章数、分类数、标签数、正文字数、运行天数、最后更新。数据随文章自动变化，不用维护。
  运行天数取自 `siteStartDate`（默认 `2026-09-27`，可在后台「站点设置」里改；留空则自动用最早一篇文章的日期）。
- **日历** `src/components/widget/Calendar.astro`
  读所有文章的 `published`，在有文章的日子上打点；可翻月，点「2026 年 11 月」回到本月；点有圆点的日期会列出当天文章。数字是构建时写死的，浏览器用本地时区渲染，不会因为部署机器时区错位。

摆在哪里由 `src/config.ts` 的 `sidebarLayoutConfig.components` 决定：

```ts
{ type: "site-stats", enable: true, order: 6, position: "right", ... },
{ type: "calendar",   enable: true, order: 7, position: "right", ... },
```

`order` 越小越靠上，`position` 可选 `"top"`（跟随内容滚走）、`"sticky"`（留在左侧栏，滚动时吸附）或 `"right"`（单独放到**右侧栏**，滚动时吸附）。不想要就把 `enable` 改 `false`。

> 现在站点统计和日历放在 `"right"`：电脑宽屏（≥1280px）时右侧会多出一列放它们，和左侧栏的公告 / 分类 / 标签左右对称；窗口较窄时右栏收起，它们仍会出现在左侧栏底部。想换回左侧只需把 `position` 改回 `"sticky"`。改完要重新构建 / 发布上线才会生效。

![站点统计与日历](docs/sidebar-widgets.png)

### 4.6 社交链接（资料卡下方的小图标）

后台 **站点设置 → 社交链接**，每一行三个框：

| 字段 | 说明 | 例子 |
| --- | --- | --- |
| 图标 | Iconify 图标名，**冒号格式** | `fa6-brands:github`、`simple-icons:bilibili`、`material-symbols:mail-outline-rounded` |
| 名称 | 鼠标悬停提示 | `GitHub` |
| 链接 | 站内写 `/about/`，站外写完整 `https://` | `https://github.com/EchoZero01` |

- 可用图标集：`fa6-brands`、`simple-icons`、`material-symbols`、`mdi`、`fa6-solid`、`fa6-regular`（都是主题里已打包的）。
- 不知道自己想要的图标叫什么，去 <https://icones.js.org> 搜，复制冒号格式的名字。
- 站内链接会自动补部署前缀（`/Echo_Blog/`），也不会新开标签页；`http` 开头的才新开。
- 写入 `src/site-settings.json` 的 `socialLinks`，`config.ts` 里 `profileConfig.links` 从这里读。

### 4.7 相册（外链图床，不用往仓库传图）

> **现在可以直接用博客管家的「相册」标签来管**（新建 / 编辑 / 删除，带封面预览和照片逐行增删）——见 3.5。下面是手动改文件的写法，两种方式写的是同一个 `info.json`。
> 管家新建的相册文件夹名只能用英文小写、数字、`-`、`_`；它只编辑外链模式（`mode: "external"`）的相册，本地模式相册在列表里显示为只读（可删除，不能改照片）。保存后记得点「发布上线」。

入口在导航的 **更多 → 相册**（`/albums/`）。每本相册是 `public/images/albums/<相册文件夹名>/info.json` 一个文件，图片直接写外链地址（图床 / 自己服务器都行），仓库里只有文字。

最小可用的 `info.json`：

```json
{
  "title": "光影拾遗",
  "description": "路过的风、云、海与黄昏。",
  "date": "2026-12-20",
  "location": "四处走走",
  "tags": ["风景", "随拍", "外链"],
  "layout": "grid",
  "columns": 3,
  "mode": "external",
  "cover": "https://你的图床/cover.jpg",
  "photos": [
    { "src": "https://你的图床/a.jpg", "title": "海", "description": "写给自己的一句话", "tags": ["风景"] }
  ]
}
```

- `mode: "external"` 就是外链模式；`cover` 必填（少了整本相册会不见），可以就是某张 `photos[].src`。
- 多选几张时 `columns` 填 3 或 4；`layout` 可写 `grid` / `masonry`；想让相册暂时不出现，加 `"hidden": true`。
- 支持 gif / jpg / png / webp / avif 等浏览器能显示的格式；图片在外站，**图床要允许外链**（别开 Referer 白名单）。
- 点开相册可以点图放大、左右翻（主题自带的 Fancybox）。
- 相册文件夹名就是网址：`winter-2026` → `/albums/winter-2026/`，改文件夹名等于改链接。
- 想用本地图（放仓库里）：`mode` 写 `"local"`，把图片放进同一个文件夹即可——不过这样仓库会变大，外链更省。
- **示例已经清空**：`public/images/albums/` 现在只剩一份说明，相册页显示空状态，等你放第一本相册。
- 一步步的添加教程（怎么选图床、每个字段什么意思、常见报错）：见 [docs/相册与游戏记录-添加指南.md](docs/相册与游戏记录-添加指南.md)。

### 4.8 游戏记录（参考时间线做的页面，支持一游戏多关卡）

入口在 **更多 → 游戏记录**（`/games/`）。**推荐用博客管家的「游戏记录」标签**（新建 / 编辑 / 删除 / 排序，一个游戏下面可以逐关填写关卡记录）——见 3.5。

数据文件是 **`src/data/games.json`**（一个 JSON 数组，一个游戏一项），`src/data/games.ts` 只放类型、状态说明和统计函数，不用改它。手动改的话，照下面的结构写：

```json
[
  {
    "id": "my-game",
    "title": "游戏名",
    "originalTitle": "Original Name",
    "status": "completed",
    "platform": "PC · Steam",
    "genres": ["动作", "独立"],
    "rating": 9.0,
    "hours": 40,
    "startDate": "2026-01-10",
    "endDate": "2026-02-20",
    "description": "一句话感想",
    "highlights": ["最难忘的瞬间"],
    "cover": "https://.../header.jpg",
    "link": { "name": "Steam 商店页", "url": "https://store.steampowered.com/app/xxx/" },
    "video": "https://www.bilibili.com/video/BVxxxxxxxxxx",
    "levels": [
      {
        "name": "第一章 · 序章",
        "difficulty": 25,
        "clearTime": 34,
        "deaths": 118,
        "status": "cleared",
        "date": "2026-01-12",
        "note": "草莓没拿全",
        "cover": "https://your-image-host.example/ch1.jpg",
        "video": "https://www.bilibili.com/video/BVxxxxxxxxxx"
      }
    ]
  }
]
```

- 游戏 `status` 五个值：`playing` 在玩 / `completed` 已通关 / `shelved` 搁置 / `wishlist` 想玩 / `dropped` 弃坑。
- **关卡 `levels`（可选）**：一个游戏下可以写多条，每条有 `name`（必填）、`status`（必填：`cleared` 已通关 / `in-progress` 挑战中 / `dropped` 已放弃 / `todo` 待挑战）、**`difficulty`（1–100 的数字）**、`clearTime`（**分钟**，数字）、`deaths`（死亡次数，数字）、`date`、`note`，以及可选的两项：`cover`（这一关的封面小图，外链或 `/assets/...`）、`video`（这一关的 B 站视频链接）。
- **难度 1–100 分档**：1–9 新手 · 10–19 简单 · 20–29 中等 · 30–39 进阶 · 40–49 挑战 · 50–59 历练 · 60–69 受苦 · 70–79 噩梦 · 80–89 地狱 · 90–99 炼狱 · 100 离谱。页面上显示「称号 · 分数」，颜色从绿一路过渡到红，100 分单独是粉色（定义在 `src/data/games.ts` 的 `difficultyTiers`，一改全站生效）。旧数据里写的文字难度（如 `"85"` 会被当作数字 85，`"困难"` 这种则不再显示）请换成数字。
- **视频 `video`**：游戏和关卡都可以填。写 `https://www.bilibili.com/video/BV…` 或 `b23.tv` 短链，也可以只写 `BV…`（管家保存时会补全）。页面上显示成粉色的「B站视频」按钮，点了新窗口打开。不支持封面自动抓取。
- 状态 `playing` 的游戏会出现在页面顶部「现在在玩」区块；其余按**结束日期（没有就按开始日期）的年份**进年份时间线。
- 页面上方的统计（共几款、已通关、累计时长、平均分）和年份都是自动算的，不用手动改。有关卡记录的还会多一行「关卡记录 N 条 · 已通关 M 条 · 累计死亡 D 次 · 通关时长」汇总；每个有 `levels` 的游戏卡片里会显示关卡表（关卡名 / 难度 / 通关时长 / 死亡数 / 通关状态 / 日期 / 备注）和该游戏的小汇总。
- **示例已经清空**：`src/data/games.json` 现在是空数组 `[]`，游戏页显示空状态。照着 [docs/相册与游戏记录-添加指南.md](docs/相册与游戏记录-添加指南.md) 的示例加上第一条就行（或直接用管家点「新建游戏」）。
- 封面可以外链（例如 Steam 公开头图 `https://cdn.cloudflare.steamstatic.com/steam/apps/<appid>/header.jpg`），也可以放本地 `public/` 后写 `/xxx/cover.jpg`；不写封面就显示占位图标。
- 参考时间线的文件是 `src/pages/timeline.astro`，游戏页是 `src/pages/games.astro`，关卡表组件是 `src/components/games/GameLevels.astro`。
- 从旧写法迁移：之前数据写在 `src/data/games.ts` 的 `gamesData` 数组里，现在只要把那个数组搬到 `src/data/games.json` 即可（内容格式不变，`levels` 是新增的可选字段）。
- 深色模式下关卡文字看不清的问题已修（`.game-levels` 自己声明了明暗两套文字颜色，不再继承到黑字）。

### 4.9 文章分享（生成海报 + 复制链接）

文章页最底部、版权块上面会显示一个「分享」卡片（开关：`src/config.ts` 里的 `shareConfig.enable`，设为 `false` 就整块消失；无需其它配置）：

- 点卡片右侧的「**分享文章**」按钮开始生成海报。**生成海报**：在前端画一张 850px 宽的分享长图（站点名、标题、摘要、封面、日期、作者头像、二维码），生成后可以**保存 PNG**；重复点开不会重新画。
- **复制链接**：复制当前文章地址并提示「已复制」。
- 适配深色模式（重新生成会换成暗色海报）；二维码是用 `qrcode` 在浏览器里现算的，**不依赖任何外部二维码服务**。
- 相关文件：`src/components/misc/ShareCard.astro`（外观）、`SharePoster.svelte`（交互）、`utils/poster-renderer.ts`（绘制，`calculateDimensions`/`drawDecorativeCircles`/`drawDateBadge`）、i18n 键在 `src/i18n/`。
- 另有 `src/components/misc/SharePoster.svelte` 使用 `client:visible`，首屏文章不会立刻加载分享 JS。

### 4.10 时间线（示例已清空）

「更多 → 时间线」（`/timeline/`，开关 `featurePages.timeline`）原本带着主题自带的英文示例（学校、实习、项目经历）。现在 `src/data/timeline.ts` 的 `timelineData` 已清空为 `[]`，页面显示空状态提示，不再展示别人的经历。想写自己的经历时，在 `timelineData` 里按原来的 `TimelineItem` 接口填条目即可；页面的统计卡和时间轴只在有数据时显示。

---

## 5. 数据迁移：旧站 → 这个博客

旧站的数据存在浏览器 IndexedDB 里，和新站（Markdown 文件）是两套模型。迁移的本质是：**把旧站的文字/图片导出 → 转成 `src/content/posts/*.md` → git push**。

先说清楚边界：

| 旧站数据 | 能否迁移 | 说明 |
| --- | --- | --- |
| 想法正文、标题、标签、链接 | ✅ 可以 | 两种方式都支持 |
| 图片、视频 | ✅ 可以 | 仅「ZIP 全量备份」方式，文稿导出只有占位符 |
| 置顶 | ✅ 可以 | 转成正文末尾提示，需手动设 `pinned: true` |
| 时间胶囊未解锁内容 | ⏭ 跳过 | 解密前不导出 |
| 待办、倒数日、番茄统计 | ❌ 不迁 | 属于本地工具，留在旧站 |
| 想法关联（图谱）、评论 | ❌ 不迁 | 新站没有对应概念 |
| 多账户 | ❌ 不迁 | 新站是单作者博客 |

### 方式 A：ZIP 全量备份（推荐，含图片/视频）

> **最省事的做法**：双击 启动博客后台.bat → 打开「导入旧站」页签 → 把 ZIP 直接拖进去 → 点「开始导入」。不用解压、不用命令行，下面两种是等价的备用方式。

1. 打开旧站（`https://echozero01.github.io/Echo_Web_test/` 或本地 `index.html`），点左栏 **备份全部**，得到 `澪音全量备份-YYYYMMDD-HHMM.zip`。
2. 右键解压到任意目录，例如 `D:\AI_project\backup-1129`。
3. **双击项目根目录的 `导入旧站备份.bat`**，把解压后的文件夹拖进窗口回车即可；或者命令行：

```powershell
cd D:\AI_project\mizuki-astro
node scripts/import-backup.mjs "D:\AI_project\backup-1129"
```

脚本会：

- 读取 `notes.json`，按 `createdAt` 生成文章，文件名形如 `2026-11-20-某句话-01.md`
- 把 `media/` 里的**图片和视频**都复制到 `public/assets/posts/<文件名>/`：
  图片用 `![](…png/jpg/webp)`，视频用 `<video class="post-video" …>`（已配好圆角和最大高度）
- **一篇只有一张图时**，顺手把这张图写成该文章的 `image:`（列表卡片封面）
- **整份备份只有一张图时**，默认把这张图设成首页壁纸（桌面 + 手机），前提是你还没自己传过壁纸
- 跳过未解锁的时间胶囊、跳过已存在的同名文章（加 `--overwrite` 才覆盖）
- 保留标签；网易云 / B 站链接自动转成**静态媒体卡片**，封面下载到本地
  （B 站图有防盗链，下载失败时留空而不是留远程直链，卡片会显示占位块而不是破图）

可选参数：

```powershell
node scripts/import-backup.mjs "解压目录" --overwrite          # 覆盖同名文章
node scripts/import-backup.mjs "解压目录" --no-wallpaper       # 不自动设壁纸
node scripts/import-backup.mjs "解压目录" --no-media           # 只导文字，也不下载卡片封面
node scripts/import-backup.mjs "解压目录" --limit 50 --out src/content/posts
```

> **为什么以前图片/视频「迁移不了」？**
> 文件其实已经复制进仓库了，但 Markdown 里写的是 `/assets/posts/...` 根路径，
> 而站点部署在 `https://echozero01.github.io/Echo_Blog/`，浏览器会去 `https://echozero01.github.io/assets/...` 找 → 404。
> 现在 `astro.config.mjs` 里加了 `rehype-base-path` 插件，构建时自动给 `/assets/...`、`/about/` 这类根路径补上 `base`，
> 图片、视频、卡片封面、导航内链一次修好；以后写 `/assets/xxx` 也不会再错。

### 媒体卡片（网易云 / B 站）

- **歌单**：导入时会额外生成 `public/assets/posts/<文章>/playlist-<id>.json`（曲目 + 歌词），卡片在构建时读它渲染成曲目列表：封面/歌名/歌手/时长，每行右边「词」点开是歌词，默认显示 10 首、其余折叠。
- **单曲**：会抓一份 `lyric-<id>.txt`，卡片下面多一个「查看歌词」。
- 歌词和曲目都是**构建时读静态文件**，不请求任何第三方接口、不需要客户端 JS，swup 切页也不会坏。
- 导入时只导某几篇：`node scripts/import-backup.mjs "备份目录" --overwrite --only 歌单测试`。
- 网易云封面不当作文章封面（方图铺在文章顶部太夸张），只有 B 站封面和正文图片才会写进 `image:`。

迁移时 `link.song` / `link.playlist` / `link.bili` 会被转换成下面两种指令，构建时渲染成静态卡片（纯 HTML+CSS，不请求接口、不嵌 iframe）：

```markdown
::netease{type="song" id="1864974747" title="纯蓝" artist="COP/洛天依Official" album="纯蓝" cover="/assets/posts/xxx/cover-song-1864974747.jpg"}
::netease{type="playlist" id="17413812613" title="网易云歌单" count="30" cover="/assets/posts/xxx/cover.jpg"}
::bili{bvid="BV1XdhJ6sE56" title="视频标题" pic="/assets/posts/xxx/cover-bili-BV1XdhJ6sE56.jpg" owner="UP主" duration="284"}
```

- 点击整张卡片会跳到对应的网易云 / B 站页面；
- B 站图片有防盗链，**封面必须本地化**（脚本已自动下载），直接引用远程地址会 403；
- 没有封面时显示平台色块占位，不会出现破图；
- 组件源码：`src/plugins/rehype-component-media-card.mjs`，在 `astro.config.mjs` 注册。

### 方式 B：导出文稿（轻量，不含图片）

旧站 **账户 → 导出文稿** 生成 `澪音文稿-日期.md`。

> 注意：当前重构版把「文稿」按钮收进了隐藏区。要用这个方式，请打开备份的原始版 `index.backup-20261128.html`，或直接用方式 A。

```powershell
node scripts/import-thoughts.mjs "C:\Users\Administrator\Downloads\澪音文稿-20261128-2130.md"
# 可选：--category 随笔 --limit 50
```

### 迁移后检查

```powershell
pnpm dev      # http://localhost:4321
```

1. 打开 `/archive/` 看有没有重复标题、空正文、明显断掉的碎片；
2. 太短的几条可以合并成一篇「想法碎片」；
3. 想给文章加封面：在 frontmatter 写 `image: /assets/posts/.../xxx.png`（或主题壁纸路径）；
4. 确认无误后发布：

```powershell
git add .
git commit -m "content: 迁移旧站想法"
git push
```

GitHub Actions 会在 1–2 分钟内自动构建并上线。

---

## 6. 音乐播放器

`src/config.ts`：

```ts
export const musicPlayerConfig: MusicPlayerConfig = {
  enable: true,
  mode: "meting",
  meting_api: "https://api.injahow.cn/meting/?server=:server&type=:type&id=:id&auth=:auth&r=:r",
  id: "14164869977",
  server: "netease",
  type: "playlist",
  auth: "",
};
```

- 主题自带的 `www.bilibili.uno` 接口在部分网络不可达，这里换成了实测可用的公益镜像；**它随时可能失效**，长期使用建议自建 Meting（Docker 一条命令）或换回官方接口。
- 换歌单只改 `id`；`type` 支持 `playlist` / `song` / `album`。
- 本地歌单：把 `mode` 改成 `"local"`，编辑 `src/components/widget/MusicPlayer.svelte` 顶部的 `localPlaylist` 数组（`url` 指向 `public/assets/music/` 下的文件）。
- 版权：Meting 只解析平台试听链路，公开站点请勿用于商业播放。

---

### 上传图片的格式与大小

- **后台「形象素材」上传时会自动压缩**：横幅 → 1920px WebP（q86）、头像 → 320px WebP（q90）、文章封面 → 1400px WebP（q86）。手机拍的 4MB 大图传上去会变成几百 KB，不用自己先压。
- 手动往 `public/assets/` 放图时也建议用 **WebP**（或高质量 JPEG）；PNG 只适合图标/需要透明底的图，照片类 PNG 会大得离谱。
- 上限 20MB；超过会直接拒绝。
- 如果发现某张图特别大，跑一次 `node scripts/optimize-images.mjs` 批量处理。

## 7. 搜索

构建时自动跑 Pagefind，索引在 `dist/pagefind/`。

- 开发模式（`pnpm dev`）搜索可能为空，属正常——索引只在 `build` 后生成。
- Pagefind 目前**不支持中文词干**，会提示 `Doesn't support stemming for zh-cn`，但中文整词搜索可用。

---

## 8. 部署

构建命令统一为 `pnpm build`，输出目录 `dist`。

### 部署到国内能打开的托管（先看这段）

实测（2026-11-29，本机网络）：

| 站点 | 控制台能不能开 | 部署后的域名 | 结论 |
| --- | --- | --- | --- |
| GitHub Pages | 能 | `*.github.io` 约 20KB/s | 能用但慢 |
| **EdgeOne Pages（腾讯云）** | 能（472ms） | `*.edgeone.app` 解析到腾讯国内节点 | **推荐** |
| Vercel | 时好时坏 | `*.vercel.app` 超时 13s + DNS 被污染 | 部署了也打不开，放弃 |
| Cloudflare Pages | 控制台 403 | `*.pages.dev` DNS 直接失败 | 不可用 |
| Netlify | 能（1～2s） | `*.netlify.app` 约 0.7s | 备选 |

#### 方式一：Netlify（推荐，仓库已配好 `netlify.toml`）

1. 打开 <https://app.netlify.com/start>，用 **GitHub 账号登录**（第一次会要求授权 Netlify 读取仓库）；
2. 选择 `EchoZero01/Echo_Blog`；
3. 构建配置会自动从 `netlify.toml` 读出来（`pnpm build` / `dist` / Node 22），直接点 **Deploy site**；
4. 1～2 分钟后拿到 `https://xxx.netlify.app` 域名（可在 Site settings → Change site name 改成 `echo-blog`）。

之后**每次 `git push` 到 `main`，Netlify 都会自动构建部署**，不需要本地上传，也不占你的上行带宽。
想绑自己的域名：Site settings → Domain management → Add a domain。

> 注意：Netlify 是从 GitHub 拉代码在云端构建的，所以别把 `dist/` 提交进仓库（已在 `.gitignore`）。

#### 方式二：EdgeOne Pages（国内节点，备选，workflow 已写好）

`.github/workflows/edgeone.yml` 已经写好，**没配置 token 时会自动跳过，不会把流水线搞红**。启用步骤：

1. 打开 <https://console.cloud.tencent.com/edgeone/pages>，用微信/QQ 登录腾讯云；
2. 新建 Pages 项目，项目名填 `echo-blog`，生成 **API Token** 并复制；
3. 仓库 → **Settings → Secrets and variables → Actions → New repository secret**，Name 填 `EDGEONE_API_TOKEN`，Value 粘贴；
4. **Actions → Deploy to EdgeOne Pages → Run workflow**。
### Vercel（⚠️ 国内网络基本不可用，留作记录）

`vercel.com` 控制台时通时不通，`*.vercel.app` 在本机实测 13 秒超时、DNS 还被污染成 `127.0.0.1`——**部署成功也打不开**，所以不建议在国内网络下用它。

如果以后网络条件变了想用：仓库里已经有 `vercel.json`，`astro.config.mjs` 也会自动读 Vercel 的域名环境变量，直接 Import 仓库即可，不需要配任何环境变量。
### GitHub Pages（免费，仓库里已配好 workflow）

项目已内置 `.github/workflows/deploy.yml`：推送到 `main` 后自动 `pnpm install → pnpm build → 上传 dist → 发布 Pages`，不需要本地构建，也不需要提交 `dist/`。

**第 1 步：建仓库并推送**

```bash
cd mizuki-astro
git init
git add .
git commit -m "init: 澪音 Mizuki blog"
git branch -M main
git remote add origin https://github.com/<你的用户名>/<仓库名>.git
git push -u origin main
```

**第 2 步：开启 Pages**

仓库 → **Settings → Pages → Build and deployment → Source** 选 **GitHub Actions**。
（不用选 "Deploy from a branch"。）

**第 3 步：按仓库类型选配置**

| 仓库类型 | 地址形态 | 需要设置 |
| --- | --- | --- |
| **用户页**：仓库名必须是 `<用户名>.github.io` | `https://<用户名>.github.io/` | 什么都不用设，workflow 默认值即可 |
| **项目页**：任意仓库名，如 `blog` | `https://<用户名>.github.io/blog/` | Settings → Secrets and variables → Actions → **Variables** 新增 `SITE_URL = https://<用户名>.github.io/blog`、`BASE_PATH = /blog` |

> `BASE_PATH` 已经过实测：项目页构建后 `/blog/` 下的 CSS、壁纸、头像、Pagefind 搜索、RSS 全部正常。
> 忘记设置 `BASE_PATH` 的表现是：首页能开，但图片/样式 404。

**第 4 步：等待 Actions 跑完**

Actions 标签页里看 `Deploy to GitHub Pages`，绿色对勾后访问上面的地址。
之后每次 `git push` 都会自动重新发布。

**自定义域名**：Settings → Pages → Custom domain 填域名，并在 DNS 加一条 CNAME 指向 `<用户名>.github.io`；勾选 Enforce HTTPS。此时把 `SITE_URL` 改成正式域名，`BASE_PATH` 改回 `/`（或删掉）。

**这个方案的边界**

- 仓库建议 < 1 GB、单文件 < 100 MB：本项目的壁纸素材约 50 MB，没问题；以后加图多要注意。
- 国内访问 `*.github.io` 的速度不稳定，且无法备案；要稳定国内速度，还是用 Cloudflare Pages + 自有域名或国内对象存储。
- GitHub Actions 对公开仓库免费，私有仓库有额度限制。
- CI 里 `pnpm install` 会下载 Pagefind 的平台二进制，GitHub 网络正常，本地若失败见「常见问题」。

### Cloudflare Pages（免费，全球 CDN）

> 先说结论：`*.pages.dev` 这类域名在国内连通性不稳定（本机实测过 DNS 解析失败），
> 想给国内看就得绑自定义域名，而且速度也不保证。真要在国内快，见上面 EdgeOne 那节。

**方式一：连 Git 自动部署（推荐）**

1. 仓库已经在 GitHub：`EchoZero01/Echo_Blog`，分支 `main`。
2. 打开 Cloudflare Dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**，授权 GitHub，选中这个仓库。
3. 构建配置照这个填：

   | 项 | 值 |
   | --- | --- |
   | Production branch | `main` |
   | Framework preset | `Astro` |
   | Build command | `pnpm build` |
   | Build output directory | `dist` |
   | Node 版本 | 仓库里有 `.node-version`（22）；想强制就再加环境变量 `NODE_VERSION=22` |
   | 环境变量 | `SITE_URL=https://<项目名>.pages.dev/`、`BASE_PATH=/` |

   > `BASE_PATH` 必须是 `/`。GitHub Pages 是子路径 `/Echo_Blog/`，Pages 是根路径，少了这个变量所有资源都会 404。
   > `SITE_URL` 决定 canonical、OG 图和 sitemap 里的绝对地址，绑了自定义域名后要改成新域名再重新部署一次。

4. 点 Deploy，首次构建约 2–4 分钟（装依赖 + pagefind 索引），成功后拿到 `https://<项目名>.pages.dev`。
5. 之后每次 push 到 `main` 自动重新构建，PR 还会生成预览地址。

**方式二：本地构建后手动上传（不想连 Git）**

```bash
cd D:/AI_project/mizuki-astro
BASE_PATH=/ SITE_URL=https://<项目名>.pages.dev/ pnpm build
npx wrangler pages deploy dist --project-name <项目名>
```

**仓库里已经为 Pages 准备好的东西**

- `public/_headers`：给 `/_astro/*` 加一年 immutable 缓存、给 `/assets/*` 加一周缓存（图片音频体积大，缓存能省很多流量）。
- `.node-version`：固定 Node 22，避免构建镜像默认版本漂移。

**注意**

- 免费额度：每月 500 次构建、每次部署最多 20000 个文件、单文件 25MB。当前站点 320 个文件 / 70MB，最大单文件是一首 9.7MB 的 mp3，都在限制内。
- `pnpm-lock.yaml` 必须和 `package.json` 同步，否则会因 `frozen-lockfile` 失败；报 `ERR_PNPM_OUTDATED_LOCKFILE` 时本地跑一次 `pnpm install` 再提交。
- Pages 构建环境是 Linux，`preinstall` 里的 `only-allow pnpm` 会正常通过（Cloudflare 用 pnpm 装依赖）。

### Vercel / Netlify

导入仓库即可，Astro 会被自动识别；记得设置 `SITE_URL`。
仓库里已有 `vercel.json`，可直接用。

### 对象存储 / 自己的服务器

```bash
pnpm build
# 把 dist/ 整个目录上传到 COS / OSS / Nginx 站点目录
```

### 关于域名与备案

- 用 Cloudflare Pages 的 `*.pages.dev` 域名：不需要备案，国内可访问但速度看线路。
- 绑定**国内节点**（阿里云/腾讯云）必须 ICP 备案。
- `SITE_URL` 一定要写正式域名，否则 RSS 和 sitemap 里的链接是占位地址。

---

## 9. 常见问题

**`pnpm install` 报 `only-allow` / 让用 pnpm？**
主题强制 pnpm。装好 pnpm 后重试；不要用 `npm install`。

**改了 `src/config.ts` 页面没变？**
重启 `pnpm dev`；生产环境要重新 `pnpm build`。

**首页 404 / 文章链接 404？**
路由默认带尾斜杠（`trailingSlash: "always"`）。用 `astro preview` 或静态托管访问，不要用会忽略目录 index 的简易服务器。

**网站加载很慢？**
先看图：`node scripts/optimize-images.mjs --dry` 会列出超标的大图，去掉 `--dry` 就地压缩（首页横幅压到 1600px、封面 600px、文章配图 1600px）。
仓库里的图已经压过一轮（17.9MB → 2.8MB），日常新增图片后再跑一次即可。
另外：正文图片已自动 `loading="lazy"`、迁移视频 `preload="none"`、首屏横幅 `fetchpriority="high"`，其余横幅懒加载。
如果换到 Vercel 仍然慢，多半是线路问题，可试 EdgeOne Pages 的国内节点。

**字体/图标加载慢？**
主题自带字体在 `public/assets/font`，图标走 Iconify；国内网络慢可换成自托管字体，或减少图标集。

**能加评论吗？**
`commentConfig.enable = true`，填 Twikoo 的 `envId`（Vercel 一键部署 Twikoo），或在文章页接 Waline/Giscus。

**旧站的功能（待办、倒数日、图谱）会搬过来吗？**
不会。那些是本地工具，建议保留旧站；这个站只负责文章发布。

---

## 10. 给 AI 的提示词

### 10.1 接手这个站（全局）

```text
这是一个 Astro 5 + Mizuki v6.1 的静态博客，位于 D:\AI_project\mizuki-astro。

技术事实：
- 内容用 Astro Content Collections：文章在 src/content/posts/*.md，schema 在 src/content/config.ts。
- 全站配置集中在 src/config.ts（siteConfig / navBarConfig / profileConfig / banner / musicPlayerConfig / sidebarLayoutConfig）。
- 样式：Tailwind + src/styles 下的全局 CSS；组件在 src/components，布局在 src/layouts。
- 构建：pnpm build（astro build + pagefind），产物 dist/。
- 站点域名来自环境变量 SITE_URL（astro.config.mjs）。

约束：
1. 不要改 dist/、node_modules/、.astro/（生成物）。
2. 不要随意升级 Astro/Mizuki 版本；先说明影响再动 package.json。
3. 新增页面放 src/pages，新增文章放 src/content/posts，不要改路由约定。
4. 修改配置优先改 src/config.ts，不要在组件里硬编码个人信息。
5. 改完必须跑 pnpm build 验证，并说明改了哪些文件、如何回滚。
```

### 10.2 新增一个页面

```text
在 Mizuki 站里新增页面：<页面名称>，路径 /<slug>/。

要求：
1. 参考 src/pages/about.astro 的结构：MainGridLayout + 卡片容器。
2. 文案放在 src/content/spec/<slug>.md，通过 getEntry("spec", "<slug>") 读取。
3. 在 navBarConfig.links 里加入口（图标用 material-symbols:*）。
4. 需要新配置项时加到 src/config.ts 与 src/types/config.ts，保持类型完整。
5. 跑 pnpm build，确认 200 且移动端无横向滚动。
```

### 10.3 换主题风格

```text
把站点主题从「浅蓝 Mizuki」改成 <风格>。

只动这些层：
1. src/config.ts 的 themeColor.hue（全局色相），必要时 fixed: true。
2. src/styles/ 下的 CSS 变量与卡片圆角/阴影。
3. src/layouts/MainGridLayout.astro 里 .banner-title / .banner-subtitle 的字体与阴影。
4. 不要改结构、不要动 src/content。

输出：改动的文件列表 + 桌面/移动截图 + 对比度检查（正文 ≥ 4.5:1）。
```

### 10.4 迁移与排错

```text
我有一份旧站导出的 Markdown（格式：## 标题 / *日期* / #标签 / 正文 / ---）。
请用 scripts/import-thoughts.mjs 导入到 src/content/posts，然后：
1. 检查生成的 frontmatter 是否符合 src/content/config.ts 的 schema。
2. 列出标题重复、日期缺失、正文为空的文章。
3. 给出合并/删改建议，但不要直接删除我的内容。
```

---

## 11. 和旧单文件站的关系

| | 旧站（桌面 index.html） | 本站（mizuki-astro） |
| --- | --- | --- |
| 形态 | 单文件本地应用 | Astro 静态博客 |
| 数据 | 浏览器 IndexedDB | Markdown 文件 |
| 功能 | 想法、待办、倒数日、番茄、图谱 | 文章、归档、分类、标签、搜索、RSS |
| 部署 | 双击打开 | 静态托管 |
| 适合 | 私人记录 | 对外发布 |

建议：旧站继续当草稿箱，值得公开的内容定期导出、转换、发布到这里。

---

*框架 [Astro](https://astro.build/) · 主题 [Mizuki](https://github.com/matsuzaka-yuki/Mizuki) · 本文件由重构过程生成*
