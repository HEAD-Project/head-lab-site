"use strict";

// Each view has a stable URL. With scripting off, the same links jump to the full content.
(() => {
  const groups = [];

  // Mirror the rail’s scroll position without moving it when a visitor previews a petal.
  const flower = document.querySelector(".petal-nav");
  const petals = [...flower.querySelectorAll(".petal")];
  const railLinks = document.querySelector(".content-rail-links");
  function showPetal(preview) {
    const active = railLinks.querySelector("[aria-current]") || railLinks.querySelector("a");
    for (const petal of petals) {
      const selected = petal.getAttribute("href") === active.hash;
      petal.classList.toggle("is-active", preview ? petal === preview : selected);
      if (selected) petal.setAttribute("aria-current", "location");
      else petal.removeAttribute("aria-current");
    }
  }
  function restorePetal() {
    showPetal(flower.querySelector(".petal:focus-visible"));
  }
  for (const petal of petals) {
    petal.addEventListener("focus", () => showPetal(petal));
    petal.addEventListener("blur", () => showPetal());
    petal.addEventListener("pointerenter", event => {
      if (event.pointerType !== "touch") showPetal(petal);
    });
    petal.addEventListener("pointerleave", restorePetal);
  }
  new MutationObserver(restorePetal).observe(railLinks, {
    subtree:true, attributes:true, attributeFilter:["aria-current"]
  });
  showPetal();
  for (const group of document.querySelectorAll("[data-switch]")) {
    const strip = group.querySelector(".switch-choices");
    const choices = [...strip.querySelectorAll("a")];
    const panels = choices.map(choice => document.getElementById(choice.hash.slice(1)));
    strip.setAttribute("role", "tablist");

    function select(index, changeURL = false) {
      choices.forEach((choice, n) => {
        choice.setAttribute("aria-selected", String(n === index));
        choice.tabIndex = n === index ? 0 : -1;
        panels[n].hidden = n !== index;
      });
      if (changeURL) history.replaceState(history.state, "", choices[index].hash);
    }

    choices.forEach((choice, n) => {
      choice.setAttribute("role", "tab");
      choice.setAttribute("aria-controls", panels[n].id);
      panels[n].setAttribute("role", "tabpanel");
      panels[n].setAttribute("aria-labelledby", choice.id);
      choice.addEventListener("click", event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        select(n, true);
      });
      choice.addEventListener("keydown", event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        const next = {
          ArrowRight: (n + 1) % choices.length,
          ArrowLeft: (n + choices.length - 1) % choices.length,
          Home: 0, End: choices.length - 1, " ": n
        }[event.key];
        if (next === undefined) return;
        event.preventDefault();
        select(next, true);
        choices[next].focus({ preventScroll: true });
      });
    });
    group.classList.add("interactive");
    select(Math.max(0, choices.findIndex(choice => choice.hash === location.hash)));
    groups.push({ group, choices, select });
  }

  function revealLinkedPanel() {
    for (const {group, choices, select} of groups) {
      const index = choices.findIndex(choice => choice.hash === location.hash);
      if (index >= 0) {
        select(index);
        group.scrollIntoView({ block: "start", behavior: "instant" });
      }
    }
  }
  window.addEventListener("hashchange", revealLinkedPanel);
  window.addEventListener("load", revealLinkedPanel, {once: true});

  const album = document.querySelector("[data-album]");
  const main = album.querySelector(".album-photo");
  const player = album.querySelector(".album-player");
  const video = player.querySelector("video");
  const start = player.querySelector(".album-start");
  const full = main.querySelector("img");
  const caption = album.querySelector(".album-main figcaption");
  const controls = album.querySelector(".report-controls");
  const play = controls.querySelector("[data-play]");
  const seek = controls.querySelector("[data-progress-report]");
  const sound = controls.querySelector("[data-sound]");
  const level = controls.querySelector("[data-level]");
  const fullscreen = controls.querySelector("[data-fullscreen]");
  const current = controls.querySelector(".report-time");
  const total = controls.querySelector(".report-total");
  const clock = seconds => Math.floor(seconds / 60) + ":" + String(Math.floor(seconds % 60)).padStart(2, "0");

  const rail = document.querySelector(".content-rail");
  const revealPlayer = trackInlineVideo([video], () => {
    const box = player.getBoundingClientRect();
    return !player.hidden && box.top < innerHeight && box.bottom > rail.getBoundingClientRect().bottom;
  }, () => {
    const box = player.getBoundingClientRect();
    const bottom = controls.hidden ? box.bottom : controls.getBoundingClientRect().bottom;
    if (box.top < rail.getBoundingClientRect().bottom || bottom > innerHeight) {
      player.scrollIntoView({ block: "start", behavior: "instant" });
    }
  });
  // Keep the controls off the subtitles in the inline view.
  function setPlayerActive(running) {
    controls.hidden = !running;
    caption.hidden = running;
    start.hidden = running;
  }
  function updateButton(button, alternate, label) {
    button.classList.toggle("alternate", alternate);
    button.title = label;
    button.setAttribute("aria-label", label);
  }
  function updateSound() {
    const silent = video.muted || video.volume === 0;
    updateButton(sound, silent, silent ? "取消静音" : "静音");
    level.value = video.muted ? 0 : video.volume;
  }
  function togglePlay() {
    if (!video.paused) return video.pause();
    video.play().catch(() => {
      if (player.hidden) return;
      // Keep the browser controls available for platforms with limited media APIs.
      video.controls = true;
      setPlayerActive(false);
      start.hidden = true;
    });
  }
  video.controls = false;
  start.hidden = false;
  start.addEventListener("click", () => {
    setPlayerActive(true);
    revealPlayer();
    play.focus({ preventScroll:true });
    togglePlay();
  });
  play.addEventListener("click", togglePlay);
  video.addEventListener("click", () => { if (!video.controls) togglePlay(); });
  video.addEventListener("play", () => updateButton(play, false, "暂停"));
  video.addEventListener("pause", () => updateButton(play, true, "继续播放"));
  video.addEventListener("ended", () => {
    setPlayerActive(false);
    video.load();
  });
  video.addEventListener("loadedmetadata", () => {
    seek.max = video.duration;
    total.textContent = clock(Math.round(video.duration));
  });
  video.addEventListener("timeupdate", () => {
    current.textContent = clock(video.currentTime);
    seek.value = video.currentTime;
    seek.setAttribute("aria-valuetext", current.textContent + " / " + total.textContent);
  });
  seek.addEventListener("input", () => {
    if (video.readyState) video.currentTime = Number(seek.value);
  });
  sound.addEventListener("click", () => {
    if (!video.volume) { video.volume = 1; video.muted = false; }
    else video.muted = !video.muted;
  });
  level.addEventListener("input", () => {
    video.volume = Number(level.value);
    video.muted = !video.volume;
  });
  video.addEventListener("volumechange", updateSound);
  updateSound();
  fullscreen.hidden = !(video.requestFullscreen || video.webkitEnterFullscreen);
  fullscreen.addEventListener("click", async () => {
    video.controls = true;
    try {
      if (video.requestFullscreen) await video.requestFullscreen();
      else video.webkitEnterFullscreen();
    } catch { video.controls = false; }
  });
  document.addEventListener("fullscreenchange", () => {
    video.controls = document.fullscreenElement === video;
  });
  video.addEventListener("webkitendfullscreen", () => { video.controls = false; });
  const counter = album.querySelector(".album-controls span");
  const photos = [...album.querySelectorAll(".album-thumb")].map((figure, n) => {
    const source = figure.querySelector("a");
    const thumb = source.querySelector("img");
    const button = document.createElement("button");
    button.type = "button";
    const isVideo = figure.hasAttribute("data-video");
    const label = figure.querySelector("figcaption");
    // The caption may contain an untranslated event title. Use the English media
    // description for the control so screen readers can announce the action.
    button.setAttribute("aria-label", document.documentElement.lang === "en"
      ? (isVideo ? "Play video · " : "Show photo · ") + (thumb.alt || label.textContent)
      : "切换到" + (isVideo ? "视频，" : "") + label.textContent);
    button.append(thumb);
    source.replaceWith(button);
    button.addEventListener("click", () => show(n));
    return { src: thumb.src, alt: thumb.alt, caption: label.textContent, label, button, isVideo, id: figure.id };
  });
  let active = 0;
  function show(index, manual = true) {
    active = (index + photos.length) % photos.length;
    const photo = photos[active];
    const hash = "#" + (photo.id || album.id);
    if (manual && location.hash !== hash) history.replaceState(history.state, "", hash);
    if (!photo.isVideo) {
      video.pause();
      setPlayerActive(false);
      main.href = full.src = photo.src;
      full.alt = photo.alt;
      main.dataset.imageView = photo.caption;
      main.style.setProperty("--album-image", 'url("' + photo.src + '")');
      main.setAttribute("aria-label", "放大查看" + photo.caption);
    }
    player.hidden = !photo.isVideo;
    main.hidden = photo.isVideo;
    if (manual && photo.isVideo) revealPlayer();
    caption.replaceChildren(...photo.label.cloneNode(true).childNodes);
    counter.textContent = [active + 1, photos.length].map(n => String(n).padStart(2, "0")).join(" / ");
    photos.forEach(({button}, n) => button.setAttribute("aria-pressed", String(n === active)));
  }
  album.querySelector("[data-previous]").addEventListener("click", () => show(active - 1));
  album.querySelector("[data-next]").addEventListener("click", () => show(active + 1));
  album.addEventListener("keydown", e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    if (e.target === video || controls.contains(e.target) || !["ArrowRight","ArrowLeft"].includes(e.key)) return;
    e.preventDefault();
    show(active + (e.key === "ArrowLeft" ? -1 : 1));
    if (e.target.closest(".album-thumb")) photos[active].button.focus({preventScroll:true});
  });
  let origin;
  main.addEventListener("touchstart", e => {
    origin = e.touches.length === 1 ? e.touches[0] : null;
  }, {passive:true});
  main.addEventListener("touchend", e => {
    if (!origin || e.touches.length) return;
    const dx = e.changedTouches[0].clientX - origin.clientX;
    const dy = e.changedTouches[0].clientY - origin.clientY;
    if (Math.abs(dx) > Math.max(45, Math.abs(dy) * 1.4)) {
      if (e.cancelable) e.preventDefault();
      show(active + (dx < 0 ? 1 : -1));
    }
    origin = null;
  });
  function openAlbumItem() {
    const target = location.hash.slice(1);
    const index = target ? photos.findIndex(photo => photo.id === target) : -1;
    if (index >= 0) show(index, false);
    else if (location.hash === "#student-album") show(0, false);
    else return;
    requestAnimationFrame(() => album.scrollIntoView({ block: "start", behavior: "instant" }));
  }
  show(0, false);
  openAlbumItem();
  window.addEventListener("hashchange", openAlbumItem);
})();
