"use strict";

(() => {
  const bar = document.querySelector(".bulletin");
  const feed = bar.querySelector(".bulletin-window");
  const controls = bar.querySelector(".bulletin-controls");
  const toggle = controls.querySelector("[data-toggle]");
  const status = bar.querySelector('[role="status"]');
  const intro = document.querySelector("[data-opening]");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const slides = [...feed.children];
  let index = 0;
  let playing = !motion.matches;
  let inView = !("IntersectionObserver" in window);
  let reading = false;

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
})();
