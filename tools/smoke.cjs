"use strict";

// node tools/smoke.cjs [https://head-project.github.io/head-lab-site/]
// Requires Playwright and Chromium, or a Chrome executable selected with CHROME_PATH.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "..");
const types = {
  html: "text/html; charset=utf-8", css: "text/css; charset=utf-8",
  js: "text/javascript; charset=utf-8", json: "application/json",
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif",
  webp: "image/webp", svg: "image/svg+xml", ico: "image/x-icon",
  avif: "image/avif", woff2: "font/woff2", mp4: "video/mp4", pdf: "application/pdf",
};

// Only the local smoke run serves files. A sparse checkout can omit tracked portraits.
function serve(req, res) {
  try {
    const name = decodeURIComponent(new URL(req.url, "http://localhost").pathname.slice(1)) || "index.html";
    const type = types[path.extname(name).slice(1).toLowerCase()];
    if (!type || /[\\:\0]|(^|\/)\./.test(name) || (name.includes("/") && !name.startsWith("media/"))) {
      throw new Error("Unknown resource");
    }
    const file = path.join(root, name);
    if (!fs.existsSync(file) && /^media\/members\/[\w.-]+$/.test(name)) {
      const data = execFileSync("git", ["show", "HEAD:" + name], {
        cwd: root, maxBuffer: 10 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"],
      });
      res.writeHead(200, { "Content-Type": type }).end(data);
      return;
    }
    const size = fs.statSync(file).size;
    // Media scrubbing needs the byte-range support provided by GitHub Pages.
    const part = req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
    const start = part ? Number(part[1]) : 0;
    const end = part?.[2] ? Math.min(Number(part[2]), size - 1) : size - 1;
    if (part && (start > end || start >= size)) {
      res.writeHead(416, { "Content-Range": "bytes */" + size }).end();
      return;
    }
    const headers = { "Content-Type": type, "Content-Length": end - start + 1, "Accept-Ranges": "bytes" };
    if (part) headers["Content-Range"] = "bytes " + start + "-" + end + "/" + size;
    res.writeHead(part ? 206 : 200, headers);
    const stream = fs.createReadStream(file, {start, end});
    stream.on("error", () => res.destroy());
    res.on("close", () => stream.destroy());
    stream.pipe(res);
  } catch {
    res.writeHead(404).end();
  }
}

async function previewConcepts(page, prefix) {
  const jump = page.locator(".gallery-jump");
  const original = await jump.getAttribute("href");
  for (const key of ["learn", "diagnose", "evolve"]) {
    const keyword = page.locator('[data-concept="' + key + '"]');
    await keyword.press("Enter");
    assert.equal(await keyword.getAttribute("aria-pressed"), "true");
    assert.equal(await jump.getAttribute("href"), prefix + "head.html#theory-" + key);
    const diagram = page.locator(".hero-concept.is-shown img");
    await diagram.evaluate(img => img.decode());
    assert.equal(await diagram.getAttribute("src"), "media/figures/" + key + (prefix ? "-en" : "") + ".svg");
    await keyword.press("Escape");
    assert.equal(await jump.getAttribute("href"), original);
  }
}

async function education(page) {
  await page.locator('.student-questions [href="#choosing"]').click();
  assert(await page.locator("#masters").isVisible());
  await page.locator('.stage-path [href="#postdoc"]').click();
  await page.locator('.student-questions [href="#exploring"]').click();
  assert(await page.locator("#postdoc").isVisible(), "保留手动选中的学段");
  assert.equal(await page.locator("#outcomes [data-switch], #outcomes .project-gallery, #outcomes video").count(), 0);
  assert(await page.locator("#student-awards-title").isVisible());
  const checkQuote = (el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    // Compare line centers so that the larger numerals in the quotation do not count as a wrap.
    const centers = [...range.getClientRects()].filter(r => r.width).map(r => r.top + r.height / 2);
    const oneLine = Math.max(...centers) - Math.min(...centers) < parseFloat(getComputedStyle(el).fontSize);
    return el.scrollWidth <= el.clientWidth + 1 && (innerWidth < 1200 || oneLine);
  };
  assert(await page.locator(".mentoring-quote blockquote").evaluate(checkQuote), "导师引语换行或溢出");
  for (const tab of await page.locator(".voices .switch-choices a").all()) {
    await tab.click();
    const panel = page.locator(await tab.getAttribute("href"));
    assert(await panel.isVisible());
    assert(await panel.locator("blockquote").evaluate(checkQuote), "学生引语换行或溢出");
  }
  const album = page.locator("#student-album");
  assert.doesNotMatch(await page.locator(".forum-band").innerText(), /[「」]/);
  assert.equal(await album.locator(".album-thumb").count(), 10);
  assert.match(await album.locator("video").getAttribute("src"), /student-report-2024\.mp4/);
  assert(await album.locator("video[playsinline]").isVisible());
  assert(await album.locator(".album-start").isVisible());
  assert.equal(await album.locator(".report-chapters [data-cue]").count(), 5);
  assert.equal(await album.locator(".album-thumb").first().getAttribute("data-video"), "");
  assert.equal(await page.locator('#student-album .album-thumb [aria-pressed="true"]').count(), 1);
}

async function home(page) {
  const gallery = page.locator("[data-hero-gallery]");
  await previewConcepts(page, "");
  const slides = gallery.locator("[data-gallery-slide]");
  for (const slide of await slides.all()) {
    const href = await slide.getAttribute("data-gallery-href");
    assert(href);
    assert.equal(await gallery.locator(".gallery-jump").getAttribute("href"), href);
    assert.equal(await gallery.locator("[data-gallery-caption]").textContent(), await slide.getAttribute("data-gallery-slide"));
    await gallery.locator("[data-gallery-next]").click();
  }
  const cards = page.locator(".home-overview");
  const pages = ["head", "team", "training", "research", "news"];
  assert.equal(await cards.count(), pages.length, "首页专题数量");
  for (const name of pages) {
    const card = cards.filter({ has: page.locator('a[href="' + name + '.html"]') });
    await card.evaluate(el => el.scrollIntoView({ behavior: "instant", block: "center" }));
    if (await page.evaluate(() => matchMedia("(min-width:941px) and (hover:hover) and (pointer:fine)").matches)) {
      await card.locator("h2").hover();
      await card.locator(".overview-thumb").waitFor({ state: "visible" });
      await page.waitForFunction(() => [...document.querySelectorAll(".overview-thumb")]
        .filter(el => getComputedStyle(el).visibility === "visible").length === 1);
    }
    await page.waitForFunction(href => {
      const row = document.querySelector('.home-overview a[href="' + href + '"]').closest("article");
      return [".overview-thumb", "h2", ".overview-button"].every(selector => {
        const rect = row.querySelector(selector).getBoundingClientRect();
        const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
        return hit?.closest("a")?.getAttribute("href") === href;
      });
    }, name + ".html");
  }
  await page.locator('.home-overview a[href="head.html"]').click();
  await page.waitForURL("**/head.html");
}

// Touch tests use the public markup. They never export member text or photos.
async function mobileMenu(page) {
  const menu = page.locator("[data-menu]");
  await menu.tap();
  await page.locator('[aria-controls="nav-head-sections"]').tap();
  const next = page.locator('[aria-controls="nav-news-sections"]');
  await next.tap();
  assert.equal(await next.getAttribute("aria-expanded"), "true", "一次点按应能切换子菜单");
  await menu.tap();
}

async function mobileDiagram(page) {
  const preview = page.locator(".hero-preview").first();
  const original = await preview.evaluate(el => el.clientWidth);
  await preview.tap();
  const dialog = page.locator(".image-dialog[open]");
  const image = dialog.locator("img");
  await image.evaluate(el => el.decode());
  const fit = await image.evaluate(el => el.clientWidth);
  assert(fit >= original, "大图至少与原预览等宽");
  await dialog.locator(".image-tools button").tap();
  assert(await image.evaluate(el => el.clientWidth) > fit, "点按图片放大");
  await dialog.locator("form button").tap();
  await dialog.waitFor({ state: "hidden" });
}

async function mobileText(page) {
  const viewport = page.viewportSize();
  await page.setViewportSize({ width: 320, height: 568 });
  await page.evaluate(() => { document.documentElement.style.fontSize = "125%"; });
  const fits = await page.evaluate(() => Array.from(document.querySelectorAll(".student-awards article")).every(el => {
    const range = document.createRange();
    range.selectNodeContents(el.querySelector("strong"));
    const date = el.querySelector("time").getBoundingClientRect();
    return Array.from(range.getClientRects()).every(r => r.bottom <= date.top || r.top >= date.bottom || r.right <= date.left);
  }));
  assert(fits, "大字号奖项等级和日期不能重叠");
  await page.evaluate(() => document.documentElement.style.removeProperty("font-size"));
  await page.setViewportSize(viewport);
}

async function workbenches(page) {
  const map = page.locator(".engine-map");
  const buttons = map.locator("[data-unit]");
  assert.equal(await buttons.count(), 6, "调度核心与五个智能体");
  await map.evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));
  for (const button of await buttons.all()) {
    await button.click();
    const target = await button.getAttribute("aria-controls");
    await page.locator("#" + target).waitFor({ state: "visible" });
    assert.equal(await button.getAttribute("aria-pressed"), "true", target);
    assert.equal(await map.locator('[aria-pressed="true"]').count(), 1);
    assert.equal(new URL(page.url()).hash, "#" + target);
  }
  await page.locator(".experiment-steps li").nth(1).hover();
  assert.equal(await page.locator(".loop-captions g.is-current").count(), 1, "实验步骤与闭环图联动");
}

async function checkPlatformIntro(page) {
  const intro = page.locator("#release .detail-intro");
  assert(await intro.locator("p").evaluateAll(ps =>
    ps.length === 3 && ps.every(p => getComputedStyle(p).textAlign === "justify")));
  if (page.viewportSize().width < 1080) return;
  const offsets = await intro.evaluate(node => {
    const text = node.getBoundingClientRect();
    const label = new Range();
    label.selectNodeContents(document.querySelector(".detail-expansion"));
    const media = document.querySelector(".detail-hero-media").getBoundingClientRect();
    return [label.getBoundingClientRect().right - text.right, media.top - text.top, media.bottom - text.bottom];
  });
  assert(offsets.every(value => Math.abs(value) < 2), "HEAD 全称与正文右沿、工作台与正文上下沿对齐");
}

async function cases(page, mobile) {
  await checkPlatformIntro(page);
  if (mobile) {
    await page.locator(".chapter-menu:visible").first().click();
    await page.locator('.chapter-picker[open] a[href="#applications"]').click();
    await page.waitForURL("**/head.html#applications");
  }
  const controls = page.locator(".case-nav button");
  assert.equal(await controls.count(), 7, "应用案例数量");
  await page.locator('.case-nav [aria-controls="case-rover"]').click();
  await page.waitForURL("**/head.html#case-rover");
  if (mobile) {
    const visible = () => {
      const r = document.querySelector("#case-rover video").getBoundingClientRect();
      const rail = document.querySelector(".content-rail").getBoundingClientRect();
      return r.height > 0 && r.top >= rail.bottom - 1 && r.bottom <= innerHeight + 1;
    };
    await page.waitForFunction(visible);
    const viewport = page.viewportSize();
    await page.setViewportSize({ width: 708, height: 315 });
    await page.waitForFunction(visible);
    await page.setViewportSize(viewport);
    await page.waitForFunction(visible);
  }
  await page.reload({ waitUntil: "domcontentloaded" });
  const video = page.locator("#case-rover video");
  await video.waitFor({ state: "visible" });
  await page.waitForFunction(() => document.querySelector("#case-rover video").poster);
  assert.equal(await page.locator(".case-panel video[poster]").count(), 1, "隐藏案例提前加载了海报");
  // Place the controls where the floating back-to-top button used to overlap them.
  await video.evaluate(el => window.scrollBy({ top: el.getBoundingClientRect().bottom - innerHeight + 8, behavior: "instant" }));
  await page.waitForFunction(() => {
    const clip = document.querySelector("#case-rover video");
    const { bottom, left, width } = clip.getBoundingClientRect();
    return [.35, .75, .95].every(x => document.elementFromPoint(left + width * x, bottom - 22) === clip);
  });
  const count = await page.evaluate(() => history.length);
  await page.locator('.case-nav [aria-controls="case-rover"]').press("ArrowRight");
  await page.waitForURL("**/head.html#case-lunar");
  const lunar = page.locator("#case-lunar video");
  await lunar.waitFor({ state: "visible" });
  assert.match(await lunar.getAttribute("src"), /lunar-viper\.mp4/);
  assert.notEqual(await lunar.getAttribute("data-poster"), await video.getAttribute("data-poster"));
  assert.ok(await video.evaluate(el => el.paused), "切换到月球车时越野车应暂停");
  await page.locator('.case-nav [aria-controls="case-lunar"]').press("ArrowRight");
  await page.waitForURL("**/head.html#case-fleet");
  assert.equal(await page.evaluate(() => history.length), count, "案例切换不应新增历史记录");
  await page.locator('[aria-controls="adaptive-test"]').click();
  await page.waitForURL("**/head.html#adaptive-test");
  await page.locator("#adaptive-test").waitFor({ state: "visible" });
}

async function newsTopics(page) {
  assert(await page.locator(".news-masthead").evaluate(section => {
    const left = selector => section.querySelector(selector).getBoundingClientRect().left;
    return Math.abs(left("h1") - left(".news-spotlight-copy")) < 1 &&
      Math.abs(left(".news-subtitle") - left(".news-spotlight .news-image")) < 1;
  }), "新闻标题和说明应分别对齐正文和图片");
  const buttons = page.locator(".news-topics button");
  if (await buttons.count() < 3) return;
  for (const button of await buttons.all()) {
    const key = await button.getAttribute("data-topic");
    await button.click();
    assert.equal(await button.getAttribute("aria-pressed"), "true");
    const visible = page.locator(".news-card:not([hidden])");
    assert.equal(await visible.count(), Number(await button.locator("small").textContent()));
    if (key !== "all") {
      await page.waitForFunction(topic => new URL(location.href).searchParams.get("topic") === topic, key);
      assert(await visible.evaluateAll((cards, topic) => cards.every(card => card.dataset.topic === topic), key));
    }
  }
  await buttons.first().click();
  await page.waitForFunction(() => !new URL(location.href).searchParams.has("topic"));
}

async function publications(page) {
  // Use the current catalogue so the test survives an annual publication update.
  const record = page.locator("[data-paper-collection] .research-record").first();
  const { query, year, direction } = await record.evaluate(el => ({
    query: el.querySelector("h4 a").textContent.trim().split(/\s+/).slice(0, 3).join(" "),
    year: el.querySelector("p").textContent.trim().slice(0, 4),
    direction: el.closest("[data-paper-collection]").id.slice("papers-".length),
  }));
  const more = page.locator("#direction-" + direction + " .direction-all");
  await more.evaluate(a => a.click());
  await page.waitForFunction(id => document.getElementById("paper-direction").value === id, direction);
  assert.equal(await page.locator("[data-paper-collection]:not([hidden])").count(), 1);
  assert.equal(await page.locator("[data-paper-collection] .research-record:not([hidden])").count(),
    Number((await more.textContent()).match(/\d+/)[0]));
  await page.locator("[data-paper-reset]").click();
  await page.locator("#paper-search").fill(query);
  await page.locator("#paper-year").selectOption(year);
  const field = page.locator("#paper-direction");
  if (await field.isVisible()) await field.selectOption(direction);
  else await page.locator('.topic-links [href="#papers-' + direction + '"]').click();
  await record.waitFor({ state: "visible" });
  const hash = new URL(page.url()).hash;
  const params = new URLSearchParams(hash.split("?")[1]);
  assert.deepEqual(Object.fromEntries(params), { q: query, year, direction }, "论文筛选链接");
  await record.locator(".paper-cite").click();
  await page.locator("#paper-citation[open]").waitFor();
  await page.keyboard.press("Escape");
  await page.locator("[data-paper-reset]").click();
  await page.waitForURL("**/research.html#publications");
  await page.goBack();
  await page.waitForFunction(h => location.hash === h && document.querySelector("#paper-direction").value, hash);
  assert.deepEqual(await page.locator("#paper-search, #paper-year, #paper-direction").evaluateAll(
    items => items.map(item => item.value)), [query, year, direction], "后退后还原组合检索");
  await record.waitFor({ state: "visible" });
}

async function faculty(page, english = false) {
  assert.deepEqual(await page.locator(".team-layout .pi-card h3").allTextContents(),
    english ? ["Hong Chen", "Yanjun Huang"] : ["陈虹", "黄岩军"]);
  const first = page.locator("#mentor-chen");
  assert.equal(await first.locator(".faculty-home").getAttribute("href"), "https://see.tongji.edu.cn/info/1076/1709.htm");
  const pair = page.locator(".faculty-pair");
  assert.deepEqual(await pair.locator(".pi-affiliation > span:first-child").allTextContents(),
    Array(2).fill(english ? "Tenured Distinguished Professor" : "长聘特聘教授"));
  assert.deepEqual(await pair.locator(".pi-honor").allTextContents(),
    ["IEEE Fellow", english ? "Master’s and PhD advisor" : "硕博导"]);
  assert.deepEqual(await first.locator(".pi-topic").allTextContents(), english
    ? ["advanced control theory and methods", "automotive control", "autonomous driving", "MPC chips"]
    : ["先进控制理论与方法", "汽车控制", "自动驾驶", "MPC芯片"]);
  assert.deepEqual(await page.locator("#mentor-huang .pi-topic").allTextContents(), english
    ? ["AI and autonomous driving", "technologies for self-evolving intelligent systems", "industrial software"]
    : ["人工智能与自动驾驶", "智能系统自进化技术", "工业软件"]);
  assert(await pair.evaluate(el => {
    const [a, b] = [...el.children].map(item => item.getBoundingClientRect());
    return Math.abs(a.top - b.top) < 1 && a.right <= b.left && Math.abs(a.width - b.width) < 1;
  }), "两位导师等宽并排");
  for (const gallery of await pair.locator(".mentor-gallery").all()) {
    const images = gallery.locator("[data-image-view]");
    const paths = await images.evaluateAll(nodes => nodes.map(a => a.href));
    assert.equal(new Set(paths).size, 4);
    await images.first().click();
    const viewer = page.locator(".image-dialog[open]");
    const frame = () => viewer.evaluate(async dialog => {
      const img = dialog.querySelector("img");
      await img.decode();
      return [dialog, img, dialog.querySelector(".photo-pager")].map(el => {
        const { x, y, width, height } = el.getBoundingClientRect();
        return [x, y, width, height];
      });
    });
    const initial = await frame();
    await viewer.locator(".photo-pager button").last().click();
    assert.equal(await viewer.locator("img").getAttribute("src"), paths[1]);
    assert.deepEqual(await frame(), initial, "导师相册翻页时弹窗、图片和翻页按钮应保持原位");
    await page.keyboard.press("ArrowLeft");
    assert.equal(await viewer.locator("img").getAttribute("src"), paths[0]);
    await page.keyboard.press("Escape");
    await viewer.waitFor({ state: "hidden" });
  }
}

async function members(page) {
  // Exercise focus and history without logging profile contents or persisting screenshots.
  const card = page.locator("[data-member-list] .member-card").first();
  await card.press("Enter");
  const profile = page.locator("#member-profile[open]");
  await profile.waitFor();
  if (await page.evaluate(() => matchMedia("(pointer: coarse)").matches)) {
    assert(await profile.evaluate(el => {
      el.scrollTop = el.scrollHeight;
      const box = el.querySelector("form button").getBoundingClientRect();
      return box.top >= el.getBoundingClientRect().top && box.bottom <= innerHeight;
    }), "成员简介滚到底也能关闭");
  }
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => location.hash === "#members" &&
    !document.querySelector("#member-profile").open && document.activeElement.matches(".member-card"));
}

async function bilingualFigures(page, open) {
  await open("research.html#publications");
  await page.locator("[data-language]").click();
  await page.waitForURL("**/en-research.html#publications");
  assert.equal(await page.locator("html").getAttribute("lang"), "en");
  assert.equal(await page.locator('meta[property="og:locale"]').getAttribute("content"), "en_US");
  const first = page.locator("[data-paper-collection] .research-record").first();
  await page.locator("#paper-search").fill(await first.locator("h4 a").textContent());
  await page.locator(".paper-actions [role=status]").getByText("1 paper", { exact:true }).or(
    page.locator(".paper-actions [role=status]").filter({hasText:/^1 paper$/})).first().waitFor();
  await page.locator("[data-paper-reset]").click();
  const link = page.locator("a[data-figure-source]").first();
  await link.click();
  const modal = page.locator(".image-dialog[open]");
  await modal.locator("img").evaluate(el => el.decode());
  assert.match(await modal.locator("img").getAttribute("src"), /research-en\.svg$/);
  assert.equal(await modal.locator(".figure-source").getAttribute("href"), await link.getAttribute("data-figure-source"));
  await page.keyboard.press("Escape");
  await page.locator("[data-site-search]").click();
  await page.locator(".search-box input").fill("ViewOcc");
  await page.locator(".search-summary [role=status]").filter({hasText:/^1 result$/}).waitFor();
  assert.doesNotMatch(await page.locator(".search-hit").first().innerText(), /\p{Script=Han}/u);
  await page.locator(".search-box input").fill("quadruped");
  await page.locator('.search-hit[href="en-head.html#case-quadruped"]').first().click();
  await page.waitForURL("**/en-head.html#case-quadruped");
  await checkPlatformIntro(page);
  await page.locator("[data-language]").click();
  await page.waitForURL("**/head.html#case-quadruped");
  assert.equal(await page.locator("html").getAttribute("lang"), "zh-CN");
  await open("training.html?lang=en#outcomes");
  await page.waitForURL("**/en-training.html#outcomes");
  await education(page);
  assert.equal(await page.locator(".award-list strong").filter({hasText:/^National first prize$/}).count(), 2);
  assert.doesNotMatch(await page.locator(".award-list").innerText(), /CollegeEnergy|InternationalStudent|KeeYoung|StudentInnovation/);
  await open("en-team.html#members");
  await faculty(page, true);
  const associations = await page.locator("#member-directions").evaluate(t =>
    [...t.content.querySelectorAll("a")].map(link => link.getAttribute("href")));
  assert(associations.length && associations.every(href => href.startsWith("en-research.html#direction-")));
  await page.locator("[data-member-state=alumni]").click();
  const destinations = page.locator(".member-card-destination");
  assert(await destinations.count());
  const employers = (await destinations.allTextContents()).join(" ");
  assert.match(employers, /ROBOTERA/);
  for (const name of ["杭州智元研究院", "绍兴招商服务局"]) assert(employers.includes(name));
  assert.doesNotMatch(employers.replace(/杭州智元研究院|绍兴招商服务局/gu, ""), /\p{Script=Han}/u);
  await open("en-index.html");
  await previewConcepts(page, "en-");
  await open("en-news.html");
  await newsTopics(page);
  const news = await page.locator("main").textContent();
  for (const title of ["青年科技人才培育工程博士生专项计划", "博士生学术论坛", "博士学位论文激励计划"]) {
    assert(news.includes(title), title);
  }
}

async function run(browser, base, width, height) {
  const mobile = width < 700;
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: mobile, isMobile: mobile, reducedMotion: "reduce" });
  const problems = new Set();
  page.on("pageerror", e => problems.add(e.message));
  page.on("response", r => {
    if (r.status() >= 400 && r.url().startsWith(base)) problems.add(r.status() + " " + r.url().slice(base.length));
  });
  async function open(relative) {
    const response = await page.goto(base + relative, { waitUntil: "domcontentloaded" });
    if (response) assert(response.ok(), relative + " HTTP " + response.status());
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), relative + " 横向溢出");
  }

  try {
    await open("index.html");
    await home(page);
    if (mobile) await mobileMenu(page);
    await cases(page, mobile);
    if (!mobile) await workbenches(page);
    await open("training.html#student-album");
    await education(page);
    await page.locator(".album-controls [data-next]").click();
    await page.waitForURL(/#album-photo-\d+$/);
    assert(await page.locator(".album-photo").isVisible());
    assert(await page.locator("#student-album video").evaluate(el => el.paused));
    await page.locator(".album-controls [data-previous]").click();
    await page.waitForURL(/#student-album$/);
    assert(await page.locator(".album-player").isVisible());
    if (mobile) await mobileText(page);
    await open("research.html#publications");
    await publications(page);
    if (mobile) await mobileDiagram(page);
    await open("team.html#members");
    await faculty(page);
    await members(page);
    await open("news.html");
    await newsTopics(page);
    const entry = page.locator(".news-history-list li[id]").last();
    const id = await entry.getAttribute("id");
    await open("news.html#" + id);
    await page.waitForFunction(id => {
      const item = document.getElementById(id);
      const { top, bottom } = item.getBoundingClientRect();
      return item.closest("details").open && top >= 0 && bottom <= innerHeight;
    }, id);
    await bilingualFigures(page, open);
    assert.deepEqual([...problems], [], "页面异常或站内资源错误");
    console.log(width + "×" + height + " 通过 · 首页、案例、视频控件、相册、论文、成员弹窗、新闻定位、中英文切换、科研图示和站内搜索");
  } finally {
    await page.close();
  }
}

async function main() {
  let server, browser;
  try {
    let base = process.argv[2];
    if (!base) {
      server = http.createServer(serve);
      await new Promise((resolve, reject) => server.once("error", reject).listen(0, "127.0.0.1", resolve));
      base = "http://127.0.0.1:" + server.address().port + "/";
    } else {
      const url = new URL(base);
      assert(["http:", "https:"].includes(url.protocol), "请输入站点根网址");
      base = new URL(url.pathname.replace(/\/?$/, "/"), url.origin).href;
    }
    const chrome = [process.env.ProgramFiles, process.env["ProgramFiles(x86)"], process.env.LOCALAPPDATA]
      .filter(Boolean).map(dir => path.join(dir, "Google/Chrome/Application/chrome.exe")).find(file => fs.existsSync(file));
    browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || chrome });
    await run(browser, base, 390, 844);
    await run(browser, base, 1440, 960);
  } finally {
    await browser?.close();
    server?.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
