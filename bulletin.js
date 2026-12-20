"use strict";

(() => {
  const bar = document.querySelector(".bulletin");
  const feed = bar.querySelector(".bulletin-window");
  const controls = bar.querySelector(".bulletin-controls");
  const toggle = controls.querySelector("[data-toggle]");
  const status = bar.querySelector('[role="status"]');
  const intro = document.querySelector("[data-opening]");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let slides = [...feed.children];
  let index = 0;
  let playing = !motion.matches;
  let inView = !("IntersectionObserver" in window);
  let reading = false;

  // Keep the inline headlines usable offline. On the live site, follow the dated news cards.
  async function refresh() {
    if (location.protocol === "file:") return;
    const response = await fetch(bar.querySelector(".bulletin-more").href, { cache: "no-cache" });
    if (!response.ok) return;
    const template = document.createElement("template");
    template.innerHTML = await response.text();
    const articles = new Map();
    for (const article of template.content.querySelectorAll(".news-spotlight > a, .news-card > a")) {
      const href = article.getAttribute("href");
      const date = article.querySelector("time")?.dateTime;
      const title = article.querySelector("h2, h3")?.textContent.trim();
      if (!/^news-[\w-]+\.html$/.test(href) || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !title) continue;
      articles.set(href, { href, date, title });
    }
    const latest = [...articles.values()].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
    if (latest.length < 2 || feed.matches(":focus-within")) return;
    const next = latest.map(({ href, date, title }) => {
      const existing = slides.find(a => a.getAttribute("href") === href && a.querySelector("time").dateTime === date);
      if (existing) return existing;
      const link = slides[0].cloneNode(true);
      link.setAttribute("href", href);
      link.querySelector("time").dateTime = date;
      link.querySelector("time").textContent = date.replaceAll("-", ".");
      link.querySelector("span").textContent = title.replace(/^(喜报|学术会议|征稿宣传|科创赋能)\s*[|｜丨]\s*/, "");
      return link;
    });
    if (slides.length === next.length && slides.every((slide, i) => slide === next[i])) return;
    slides = next;
    index = 0;
    feed.replaceChildren(...slides);
    select();
    restart();
  }

  // One clock drives both the ring and the change of headline, including pause/resume.
  const clock = bar.querySelector(".bulletin-progress").animate(
    [{ strokeDashoffset: "100" }, { strokeDashoffset: "0" }], { duration: 6500, fill: "both" }
  );
  function canPlay() {
    return playing && inView && !reading && !document.hidden && !intro?.open && !feed.matches(":focus-within");
  }
  function sync() {
    if (canPlay()) {
      clock.play();
    } else {
      clock.pause();
    }
  }
  function restart() {
    clock.currentTime = 0;
    sync();
  }
  function autoplay(value) {
    playing = value;
    toggle.classList.toggle("paused", !playing);
    toggle.setAttribute("aria-label", playing ? "暂停动态轮播" : "播放动态轮播");
    sync();
  }
  function select() {
    slides.forEach((slide, i) => {
      slide.inert = i !== index;
      slide.setAttribute("aria-hidden", String(slide.inert));
    });
  }
  function move(direction, manual = true) {
    const old = slides[index];
    const focused = old === document.activeElement;
    index = (index + direction + slides.length) % slides.length;
    const current = slides[index];
    for (const animation of feed.getAnimations({ subtree: true })) animation.cancel();
    if (focused) old.blur();
    select();
    if (!motion.matches) {
      const timing = { duration: 650, easing: "cubic-bezier(.22,.68,.22,1)" };
      const frame = (x, opacity) => ({ transform: "translateX(" + x + "%)", opacity, visibility: "visible" });
      old.animate([frame(0, 1), frame(-direction * 100, 0)], timing);
      current.animate([frame(direction * 100, .3), frame(0, 1)], timing);
    }
    if (focused) current.focus({ preventScroll: true });
    if (manual) status.textContent = "第 " + (index + 1) + " 条，共 " + slides.length + " 条，" + current.lastElementChild.textContent;
    restart();
  }
  clock.onfinish = () => { if (canPlay()) move(1, false); };
  controls.querySelector("[data-back]").addEventListener("click", () => move(-1));
  controls.querySelector("[data-forward]").addEventListener("click", () => move(1));
  toggle.addEventListener("click", () => autoplay(!playing));
  bar.addEventListener("keydown", event => {
    if (event.altKey || event.ctrlKey || event.metaKey || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    move(event.key === "ArrowLeft" ? -1 : 1);
  });

  let start;
  let swiped = false;
  feed.addEventListener("pointerenter", event => {
    if (event.pointerType === "mouse") { reading = true; sync(); }
  });
  feed.addEventListener("pointerleave", () => { reading = false; sync(); });
  feed.addEventListener("pointerdown", event => {
    swiped = false;
    if (event.pointerType !== "touch") return;
    start = event.clientX;
    reading = true;
    sync();
  });
  feed.addEventListener("pointerup", event => {
    if (start === undefined) return;
    const dx = event.clientX - start;
    start = undefined;
    reading = false;
    swiped = Math.abs(dx) > 36;
    if (swiped) move(dx < 0 ? 1 : -1);
    else sync();
  });
  feed.addEventListener("pointercancel", () => { start = undefined; reading = false; sync(); });
  feed.addEventListener("click", event => {
    if (swiped && event.detail) event.preventDefault();
    swiped = false;
  });
  feed.addEventListener("focusin", sync);
  feed.addEventListener("focusout", () => queueMicrotask(sync));
  document.addEventListener("visibilitychange", sync);
  intro?.addEventListener("close", sync);
  motion.addEventListener("change", () => autoplay(!motion.matches));
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      inView = entry.intersectionRatio >= .5;
      sync();
    }, { threshold: .5 }).observe(bar);
  }
  controls.hidden = false;
  autoplay(playing);
  refresh().catch(() => { /* The original, locally linked stories remain available. */ });
})();
