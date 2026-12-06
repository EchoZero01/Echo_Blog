---
title: "用 Astro + Mizuki 搭一个自己的站"
published: 2026-11-27
description: "从克隆主题到部署上线，记录一次低成本建站的完整路径。"
image: "/assets/posts/build-with-mizuki/cover-1796522450053-微信图片_20261206095921_56_2.jpg"
tags: ["建站","Astro","Mizuki"]
category: "技术"
draft: false
pinned: false
---
这个站的技术栈只有三样：**Astro**、**Mizuki 主题**、一个静态托管。

没有数据库，没有后端，也没有服务器。

## 为什么选 Astro

写博客最怕的是"为了写一篇文章，先维护一套系统"。

Astro 的思路刚好反过来：文章就是 Markdown 文件，构建时生成纯静态 HTML。打开快、部署简单、十年后还能跑起来。

Mizuki 是在这个基础上做的一层界面：Material Design 3 的卡片、全屏壁纸、侧边栏资料卡、文章流、归档和搜索，基本开箱即用。

## 最小步骤

```bash
git clone https://github.com/matsuzaka-yuki/Mizuki.git my-blog
cd my-blog
pnpm install
pnpm dev
```

然后只改一个文件：`src/config.ts`。

- `siteConfig`：站名、副标题、语言、主题色相
- `profileConfig`：头像、昵称、简介、社交链接
- `navBarConfig`：顶部导航
- `banner`：首页壁纸与主标题
- `musicPlayerConfig`：音乐播放器（歌单 ID）

文章放进 `src/content/posts/`，frontmatter 只有几个必填项：

```yaml
---
title: 文章标题
published: 2026-11-27
description: 摘要
tags: ["随笔"]
category: 随笔
---
```

## 部署

静态站最好的地方是：托管几乎不要钱。

- **Cloudflare Pages**：连 GitHub 仓库，push 即部署
- **Vercel / Netlify**：同类，导入仓库即可
- **对象存储 + CDN**：`pnpm build` 后把 `dist/` 传上去

> [!TIP]
> 面向国内访问时，自定义域名 + 国内节点需要 ICP 备案；用 Cloudflare Pages 默认域名可以免备案，但速度取决于线路。

## 一点提醒

主题自带的是演示图片和演示文章。上线前记得换掉：

1. `public/assets/` 下的壁纸（`desktop-banner/`、`mobile-banner/`）
2. `src/assets/images/avatar.webp` 或改成自己的头像路径
3. `src/content/posts/` 里的示例文章
4. `src/config.ts` 里的社交链接与个人信息

站点是自己的，越像自己越好。
