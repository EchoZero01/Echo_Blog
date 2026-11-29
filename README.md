# 澪音 · EchoZero

> 思无定式，落字成痕。

个人博客，Astro 5 + [Mizuki](https://github.com/matsuzaka-yuki/Mizuki) 主题。
内容为随笔、读书与建站记录；纯静态，无后端、无数据库。

![首页](docs/preview-home.png)

## 本地运行

需要 **Node ≥ 20** 和 **pnpm 9.14.4**（主题强制 pnpm）。

```bash
pnpm install
pnpm dev        # http://localhost:4321
pnpm build      # 输出 dist/（含 Pagefind 搜索索引）
pnpm preview    # 预览构建产物
```

## 部署

仓库已内置 GitHub Actions：推送 `main` 后自动构建并发布到 GitHub Pages。

- 项目页地址：<https://echozero01.github.io/Echo_Blog/>
- 工作流：`.github/workflows/deploy.yml`
- 首次使用：仓库 **Settings → Pages → Source** 选择 **GitHub Actions**
- 自定义域名：在仓库 Variables 设置 `SITE_URL` 与 `BASE_PATH`（详见下方文档）

## 文档

完整的定制、写作、迁移与排错说明见 **[README-澪音站.md](README-澪音站.md)**：

- 改站名 / 头像 / 壁纸 / 导航 / 主题色
- 文章 frontmatter 写法
- 从旧站「导出文稿」批量迁移想法
- 音乐播放器（Meting）配置
- 部署到 GitHub Pages / Cloudflare Pages / 对象存储
- 给 AI 的提示词

## 目录

```text
src/config.ts          # 全站配置
src/content/posts/     # 文章
public/assets/         # 壁纸、头像
scripts/               # 新建文章、旧站迁移
```

## 致谢

主题 [Mizuki](https://github.com/matsuzaka-yuki/Mizuki)（CC BY 4.0）· 框架 [Astro](https://astro.build/)

> 主题自带的演示壁纸/封面仅用于预览，正式发布前请替换为自己的素材。
