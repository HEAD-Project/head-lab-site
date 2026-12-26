"use strict";

// Keep project photos available without JS. Fetch a clip only on the first request.
(() => {
  const galleries = document.querySelectorAll(".student-work .project-gallery");
  const clips = [...document.querySelectorAll(".project-stage video")];
  const visible = clip => clip.getBoundingClientRect().bottom > 0 && clip.getBoundingClientRect().top < innerHeight;
  const offscreen = "IntersectionObserver" in window ? new IntersectionObserver(entries => {
    for (const entry of entries) if (!entry.isIntersecting) entry.target.pause();
  }) : null;
  for (const clip of clips) {
    offscreen?.observe(clip);
    clip.addEventListener("play", () => {
      for (const other of clips) if (other !== clip) other.pause();
    });
  }
  trackInlineVideo(clips, clip => !clip.paused && visible(clip), clip => {
    if (!clip.paused) clip.scrollIntoView({ block: "center", behavior: "instant" });
  });
  for (const gallery of galleries) {
    const options = gallery.querySelector(".project-options");
    const buttons = [...options.querySelectorAll("button")];
    const views = buttons.map(button => document.getElementById(button.getAttribute("aria-controls")));
    function display(index) {
      buttons.forEach((button, i) => {
        button.setAttribute("aria-pressed", String(i === index));
        if (i !== index && views[i] instanceof HTMLVideoElement) views[i].pause();
        views[i].hidden = i !== index;
      });
      const clip = views[index];
      if (clip instanceof HTMLVideoElement) {
        if (!clip.hasAttribute("src")) clip.src = clip.dataset.src;
        // Native controls remain available if inline playback is blocked.
        clip.play().catch(() => {});
      }
    }
    buttons.forEach((button, index) => {
      button.addEventListener("click", () => display(index));
      button.addEventListener("keydown", event => {
        if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        const next = {ArrowLeft:(index + buttons.length - 1) % buttons.length,
          ArrowRight:(index + 1) % buttons.length, Home:0, End:buttons.length - 1}[event.key];
        if (next === undefined) return;
        event.preventDefault();
        buttons[next].focus({preventScroll:true});
        display(next);
      });
    });
    gallery.querySelector(".project-label").hidden = true;
    options.hidden = false;
  }
})();

// Each view has a stable URL. With scripting off, the same links jump to the full content.
(() => {
  const groups = [];
  const initialHash = location.hash;
  let stageChosen = false;
  // Follow the question's own link until someone explicitly chooses a training stage.
  function followQuestion(group, panel) {
    if (stageChosen || !group.classList.contains("student-questions")) return;
    const target = panel.querySelector(".stage-jump")?.hash;
    const path = groups.find(item => item.group.classList.contains("stage-path"));
    if (!path || !target) return;
    const next = path.choices.findIndex(item => item.hash === target);
    if (next >= 0) path.select(next);
  }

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
      if (changeURL) {
        if (group.classList.contains("stage-path")) stageChosen = true;
        history.replaceState(history.state, "", choices[index].hash);
      }
      followQuestion(group, panels[index]);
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
  const initialQuestion = document.querySelector(".student-questions .switch-panel:target");
  if (initialQuestion) followQuestion(initialQuestion.closest(".student-questions"), initialQuestion);

  function revealLinkedPanel() {
    for (const {group, choices, select} of groups) {
      const index = choices.findIndex(choice => choice.hash === location.hash);
      if (index >= 0) {
        if (group.classList.contains("stage-path")) stageChosen = true;
        select(index);
        group.scrollIntoView({ block: "start", behavior: "instant" });
      }
    }
  }
  window.addEventListener("hashchange", revealLinkedPanel);
  window.addEventListener("load", () => {
    if (initialHash && initialHash === location.hash) revealLinkedPanel();
  }, {once:true});
  // A native fragment scroll can obscure the stage tabs until images finish loading
  // in WebKit. Position the whole group, keeping the panel URL for sharing and Back.
  for (const jump of document.querySelectorAll(".stage-jump")) {
    jump.addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (location.hash !== jump.hash) history.pushState(history.state, "", jump.hash);
      revealLinkedPanel();
      document.querySelector(".stage-path [aria-selected=true]")?.focus({preventScroll:true});
    });
  }

  const album = document.querySelector("[data-album]");
  const main = album.querySelector(".album-photo");
  const player = album.querySelector(".album-player");
  const video = player.querySelector("video");
  const start = player.querySelector(".album-start");
  const full = main.querySelector("img");
  const caption = album.querySelector(".album-main figcaption");
  const controls = album.querySelector(".report-controls");
  const chapters = album.querySelector(".report-chapters");
  const cues = [...chapters.querySelectorAll("[data-cue]")];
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
    playVideo();
  }
  function playVideo() {
    video.play().catch(error => {
      if (player.hidden || error.name === "AbortError") return;
      // Keep the browser controls available for platforms with limited media APIs.
      video.controls = true;
      setPlayerActive(false);
      start.hidden = true;
    });
  }
  video.controls = false;
  start.hidden = false;
  let pendingCue = null;
  function markCue(time) {
    // Allow for a single decoded frame around a seek boundary (21 fps).
    const selected = cues.filter(button => Number(button.dataset.cue) <= time + .045).pop();
    for (const button of cues) {
      if (button === selected) {
        if (!button.hasAttribute("aria-current")) button.setAttribute("aria-current", "time");
      } else button.removeAttribute("aria-current");
    }
  }
  for (const button of cues) {
    button.addEventListener("click", () => {
      const seconds = Number(button.dataset.cue);
      pendingCue = seconds;
      if (video.readyState) video.currentTime = seconds;
      markCue(seconds);
      if (!video.controls) setPlayerActive(true);
      revealPlayer();
      playVideo();
    });
  }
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
    markCue(0);
    video.load();
  });
  video.addEventListener("loadedmetadata", () => {
    if (pendingCue !== null) video.currentTime = pendingCue;
    seek.max = video.duration;
    total.textContent = clock(Math.round(video.duration));
  });
  function updateProgress() {
    // Ignore timeupdate events from the old frame while a chapter is buffering.
    if (pendingCue !== null && !video.seeking && Math.abs(video.currentTime - pendingCue) < 2) pendingCue = null;
    const time = pendingCue ?? video.currentTime;
    markCue(time);
    current.textContent = clock(time);
    seek.value = time;
    seek.setAttribute("aria-valuetext", current.textContent + " / " + total.textContent);
  }
  // On its first seek WebKit can still report the start of the clip at seeked.
  video.addEventListener("seeked", updateProgress);
  video.addEventListener("timeupdate", updateProgress);
  seek.addEventListener("input", () => {
    pendingCue = null;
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
      pendingCue = null;
      video.pause();
      setPlayerActive(false);
      main.href = full.src = photo.src;
      full.alt = photo.alt;
      main.dataset.imageView = photo.caption;
      main.style.setProperty("--album-image", 'url("' + photo.src + '")');
      main.setAttribute("aria-label", "放大查看" + photo.caption);
    }
    player.hidden = !photo.isVideo;
    chapters.hidden = !photo.isVideo;
    if (photo.isVideo) markCue(video.currentTime);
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
