# 同济大学 HEAD 实验室官网

[访问官网](https://head-project.github.io/head-lab-site/)

网站由 GitHub Pages 直接提供静态 HTML、CSS、JavaScript 和本地媒体。访客无需安装依赖。只预览现有页面时，在仓库根目录运行 `python -m http.server 8000 --bind 127.0.0.1`，打开 <http://127.0.0.1:8000/>。

## 编辑入口

| 内容 | 维护位置 | 发布前自动同步 |
| --- | --- | --- |
| 论文 | `publications.json` 的 publications 与 directions | 按主方向归类、按归档年份降序排列，生成分组、篇数、预印本数和索引 |
| 代表作 | `tools/representative.json` 记录论文 ID、中文摘要和补充链接 | 从题录读取标题，保留原文及附加链接 |
| 精选成果 | `tools/highlights.json` 的双语问题、研究步骤、证据及论文 ID | `tools/highlights.py` 生成首页前三项、科研页完整列表、各项 `work-*.html` 及搜索入口 |
| 自主进化演示 | `evolution.html`、`evolution.js`、`media/evolution` | 两条示意轨迹共用一个 24 fps 视频。替换时核对关键帧、时长、视口和示意标签 |
| 英文版 | `i18n.js`、`i18n-head.js`、`i18n-articles.js` | 用 `?lang=en` 打开，切换时保留章节。修改中文后同步维护英文词条，成员资料与文献题录保留原文 |
| 科研图示 | `media/figures` 及 `media/highlights` | 主图的英文版由 data-figure-en 指向，放大后可通过 data-figure-source 查看原始详图 |
| 项目 | `tools/projects.json` | 含 group 的记录展示在平台页，含 research 的记录展示在科研页。同一项目共用标题，课题与子课题保留独立 ID |
| 新闻 | 在根目录增加新闻详情 HTML，并登记到 `tools/news.json` | 使用 published 对应的报道发布日期排序，生成详情日期、列表、首页五条播报、分享信息和搜索记录 |
| 导航、页脚 | `tools/header.html`、`tools/footer.html` | 当前栏目高亮和所有常规页面的共享结构 |
| 站内搜索 | `tools/topics.json` 维护专题入口，别名见 `search.js` | 自动收录论文、新闻、项目、专利、媒体和成员目录，成员仅索引姓名、在组状态、培养层次和定位 ID |
| 首页缩略图 | `tools/images.cjs` | 原图变化后运行 `npm run images`，保留专题原图 |

常规正文直接维护在根目录对应的 HTML 中。保留原有网址和已发布的 ID，不要复用撤下的论文编号。论文题录只收录 display_on_website 为 true 的记录。网站展示的数量均从题录计算。不要在生成区、搜索索引或其他页面副本中手动改数。新闻可选 headline 用于首页短标题，card_title 和 excerpt 可单独控制新闻卡片。仅在模板和可信编辑字段中使用经过检查的行内标记。

## 生成、复核和发布

使用 Python 3.10 或更新版本和 Node.js 22.12 或更新版本。首次准备环境时安装依赖。

```sh
python -m pip install -r tools/requirements.txt
npm install
npx playwright install chromium
```

已有 Chrome 可设置 CHROME_PATH 指向可执行文件，Windows 会自动检测常用安装路径。更新后运行以下命令。

```sh
npm run build
npm test
git diff --check
git status --short
```

生成器先核对本地资源、站内链接、锚点、成员索引字段、新闻日期和论文数量，再写入页面、内容版本号、搜索索引和站点地图。单独运行 `python -B tools/build.py --check` 只核对差异。浏览器测试用本机临时端口检查手机及桌面布局、视频、相册、论文筛选与后退、成员弹窗和新闻定位。外部出版社与公众号的访问限制需单独复核。

检查差异并预览修改处后，将源文件和生成结果一同提交。按仓库现有流程发布，待 GitHub Pages 完成后运行 `node tools/smoke.cjs https://head-project.github.io/head-lab-site/`。更换媒体前先核对既有分享地址，保留仍在使用的路径。
