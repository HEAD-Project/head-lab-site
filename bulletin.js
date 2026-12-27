"use strict";

(() => {
  const bar = document.querySelector(".bulletin");
  const feed = bar.querySelector(".bulletin-window");
  const controls = bar.querySelector(".bulletin-controls");
  const toggle = controls.querySelector("[data-toggle]");
  const status = bar.querySelector('[role="status"]');
  const intro = document.querySelector(".lab-cover");
  const english = document.documentElement.lang === "en";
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
    return playing && inView && !reading && !document.hidden &&
      !intro?.classList.contains("is-playing") && !feed.matches(":focus-within");
  }
  function sync() {
    const running = canPlay();
    bar.classList.toggle("is-rotating", running);
    if (running) {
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
      const frame = (x, opacity) => ({ transform: "translateX(" + x + "px)", opacity, visibility: "visible" });
      old.animate([frame(0, 1), frame(-direction * 10, 0)], { duration: 170, easing: "ease-in" });
      current.animate([frame(direction * 14, 0), frame(0, 1)], {
        delay: 115, fill: "backwards", duration: 310, easing: "cubic-bezier(.2,.7,.22,1)"
      });
    }
    if (focused) current.focus({ preventScroll: true });
    if (manual) {
      const position = english ? `Story ${index + 1} of ${slides.length} · ` : `第 ${index + 1} 条，共 ${slides.length} 条，`;
      status.textContent = position + current.lastElementChild.textContent;
    }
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
  // The intro runs inline. Skipping, replaying or finishing it changes this class.
  if (intro) new MutationObserver(sync).observe(intro, { attributes: true, attributeFilter: ["class"] });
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
