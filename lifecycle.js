"use strict";

(() => {
  const clips = [...document.querySelectorAll(".platform-stage-media video")];
  if (!("IntersectionObserver" in window)) {
    clips.forEach(video => { video.poster = video.dataset.poster; });
    return;
  }

  // Hidden case panels never intersect. Load only when a visible clip approaches.
  const posters = new IntersectionObserver(entries => {
    for (const { target: video, isIntersecting } of entries) {
      if (!isIntersecting || video.closest("[hidden]")) continue;
      video.poster = video.dataset.poster;
      posters.unobserve(video);
    }
  }, { rootMargin: "120px 0px" });
  document.querySelectorAll("video[data-poster]").forEach(video => posters.observe(video));

  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const touch = matchMedia("(pointer: coarse)");
  const rail = document.querySelector(".content-rail");
  const visible = new Map();
  const paused = new WeakSet();
  let active = null;
  let preferred = null;

  function stop() {
    const previous = active;
    active = null;
    previous?.pause();
  }

  function preview() {
    // Leave native playback and explicit pauses under the visitor's control.
    if (document.hidden || motion.matches || navigator.connection?.saveData ||
        clips.some(video => !video.paused && video !== active)) {
      stop();
      return;
    }
    const available = clips.filter(video => {
      if (!visible.has(video)) return false;
      if (!touch.matches) return true;
      const box = video.getBoundingClientRect();
      return box.top >= rail.getBoundingClientRect().bottom - 1 && box.bottom <= innerHeight + 1;
    });
    const candidate = available.includes(preferred) ? preferred :
      available.sort((a, b) => visible.get(b) - visible.get(a))[0];
    if (candidate === active) return;
    stop();
    if (!candidate?.muted || paused.has(candidate)) return;
    active = candidate;
    candidate.play().catch(() => {
      if (active === candidate && candidate.paused) active = null;
    });
  }

  // Do not download videos while a visitor is swiping or jumping to another chapter.
  let timer;
  function schedule() {
    if (!touch.matches) return preview();
    clearTimeout(timer);
    if (active && !visible.has(active)) stop();
    if (visible.size) timer = setTimeout(preview, 360);
  }
  if (touch.matches) window.addEventListener("scroll", schedule, { passive: true });
  const observer = new IntersectionObserver(entries => {
    for (const { target: video, intersectionRatio: ratio } of entries) {
      if (ratio >= 0.25) visible.set(video, ratio);
      else {
        visible.delete(video);
        if (preferred === video) preferred = null;
        if (video !== active && !video.paused) video.pause();
      }
    }
    schedule();
  }, { threshold: [0.25, 0.5, 0.75, 1] });

  for (const video of clips) {
    function prefer() {
      preferred = video;
      schedule();
    }
    video.closest("article").addEventListener("pointerenter", event => {
      if (event.pointerType === "mouse") prefer();
    });
    video.addEventListener("focus", prefer);
    video.addEventListener("play", () => {
      if (video.paused || video === active) return;
      stop();
      paused.delete(video);
      preferred = video;
      clips.forEach(other => { if (other !== video) other.pause(); });
    });
    video.addEventListener("pause", () => {
      if (video.paused && active === video) {
        paused.add(video);
        active = null;
      }
    });
    observer.observe(video);
  }
  document.addEventListener("visibilitychange", preview);
  motion.addEventListener("change", preview);
  navigator.connection?.addEventListener?.("change", preview);
})();
