"use strict";

// Each view has a stable URL. With scripting off, the same links jump to the full content.
(() => {
  const groups = [];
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
      if (changeURL) history.replaceState(null, "", choices[index].hash);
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
  start.hidden = false;
  video.controls = false;
  start.addEventListener("click", () => {
    video.controls = true;
    start.hidden = true;
    video.focus({ preventScroll: true });
    video.play().catch(() => {
      if (player.hidden) return;
      start.hidden = false;
      video.controls = false;
    });
  });
  const full = main.querySelector("img");
  const caption = album.querySelector(".album-main figcaption");
  const counter = album.querySelector(".album-controls span");
  const photos = [...album.querySelectorAll(".album-thumb")].map((figure, n) => {
    const source = figure.querySelector("a");
    const thumb = source.querySelector("img");
    const button = document.createElement("button");
    button.type = "button";
    const isVideo = figure.hasAttribute("data-video");
    const label = figure.querySelector("figcaption");
    button.setAttribute("aria-label", "切换到" + (isVideo ? "视频，" : "") + label.textContent);
    button.append(thumb);
    source.replaceWith(button);
    button.addEventListener("click", () => show(n));
    return { src: thumb.src, alt: thumb.alt, caption: label.textContent, label, button, isVideo };
  });
  let active = 0;
  function show(index) {
    active = (index + photos.length) % photos.length;
    const photo = photos[active];
    if (!photo.isVideo) {
      video.pause();
      main.href = full.src = photo.src;
      full.alt = photo.alt;
      main.dataset.imageView = photo.caption;
      main.style.setProperty("--album-image", 'url("' + photo.src + '")');
      main.setAttribute("aria-label", "放大查看" + photo.caption);
    }
    player.hidden = !photo.isVideo;
    main.hidden = photo.isVideo;
    caption.replaceChildren(...photo.label.cloneNode(true).childNodes);
    counter.textContent = [active + 1, photos.length].map(n => String(n).padStart(2, "0")).join(" / ");
    photos.forEach(({button}, n) => button.setAttribute("aria-pressed", String(n === active)));
  }
  album.querySelector("[data-previous]").addEventListener("click", () => show(active - 1));
  album.querySelector("[data-next]").addEventListener("click", () => show(active + 1));
  album.addEventListener("keydown", e => {
    if (e.target === video || !["ArrowRight","ArrowLeft"].includes(e.key)) return;
    e.preventDefault();
    show(active + (e.key === "ArrowLeft" ? -1 : 1));
    photos[active].button.focus({preventScroll:true});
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
    const match = location.hash.match(/^#album-photo-(\d+)$/);
    if (match && photos[Number(match[1])]) show(Number(match[1]));
    else if (location.hash === "#student-album") show(0);
    else return;
    requestAnimationFrame(() => album.scrollIntoView({ block: "start", behavior: "instant" }));
  }
  show(0);
  openAlbumItem();
  window.addEventListener("hashchange", openAlbumItem);
})();
