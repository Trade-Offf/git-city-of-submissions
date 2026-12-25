# 提交之城

把一年的 Git 提交盖成一座城：一个仓库是一栋楼，一次提交是一扇窗。

**在线打开：<https://trade-offf.github.io/git-city-of-submissions/>**

![提交之城](preview/desktop.png)

## 做一座自己的

1. 打开[在线页面](https://trade-offf.github.io/git-city-of-submissions/)，或下载 `index.html` 用浏览器打开。页面里是示例数据。
2. 滚到最后，点“复制提示词”，只想统计某个 Git 域名就先填上，发给 Cursor、Claude Code 或 Codex。
3. 它会在你电脑上统计提交，生成 `git-annual-年份.html`。

也可以直接运行脚本，需要 Node 18 或以上：

```sh
node collect.mjs --year 2026 --page ./index.html
```

| 参数 | 作用 | 默认 |
| --- | --- | --- |
| `--year` | 统计哪一年 | 今年 |
| `--host` | 只统计这个域名下的仓库，例如 `gitlab.com` | 全部 |
| `--email` | 提交邮箱，多个用逗号隔开 | 全局 Git 邮箱 |
| `--name` | 页面上显示的名字 | 全局 Git 用户名 |
| `--root` | 在哪个目录下找仓库 | 用户目录 |
| `--out` | 输出位置，不带扩展名 | 用户目录 |

## 怎么统计

- 只读取本机已克隆的仓库，只算 `origin` 上的提交，不联网上传。
- 合并提交、发布提交和重复提交不算。
- 锁文件、生成文件和文案包不计入行数。
- 分支压缩合并后被删掉的提交统计不到。

## 隐私

生成的页面里有你的仓库名和一条提交内容。页面上的“隐藏”开关只影响显示，数据仍在文件里，分享前请先确认。

## 开发

```sh
npm install
pip install fonttools brotli
npm run build
```

源码在 `src/`，构建后得到单个 `index.html`，可离线打开。

## 许可证

本项目代码使用 [MIT](LICENSE) 许可证。

第三方内容不在 MIT 范围内：[three.js](https://threejs.org)、[GSAP](https://gsap.com) 和[站酷庆科黄油体](https://fonts.google.com/specimen/ZCOOL+QingKe+HuangYou)，各自遵循其原有许可证。
