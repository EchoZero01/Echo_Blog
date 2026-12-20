# public/images/albums —— 相册目录

这个文件夹现在是空的，等你来加相册。

本站相册用的是「外链模式」：**每一本相册 = 这里的一个文件夹**（文件夹名就是网址 `/albums/<文件夹名>/`），文件夹里只需要一个 `info.json`，图片写外链地址（图床链接），图片本身不用放进仓库。

最简示例：新建 `public/images/albums/my-album/info.json`

```json
{
  "mode": "external",
  "title": "我的相册",
  "date": "2026-12-20",
  "cover": "https://你的图床/cover.jpg",
  "photos": [
    { "src": "https://你的图床/1.jpg", "title": "第一张" },
    { "src": "https://你的图床/2.jpg", "title": "第二张" }
  ]
}
```

- 完整字段说明、一步步的操作、常见错误：见仓库里的 `docs/相册与游戏记录-添加指南.md`
- 也支持把图片直接放进仓库（本地模式）：不要写 `"mode": "external"`，在文件夹里放一张名为 `cover.jpg` 的封面和其他图片文件即可。
