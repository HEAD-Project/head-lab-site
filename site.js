"use strict";

document.documentElement.classList.add("js");

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const smallScreen = matchMedia("(max-width: 940px)");
const smallStory = matchMedia("(max-width: 600px)");
const hoverPointer = matchMedia("(hover: hover) and (pointer: fine)");

if ($("[data-home-overview]")) {
  const hash = location.hash;
  const formerSections = {
    "#head-method": "head.html#head-method",
    "#publications": "research.html#publications",
    "#members": "team.html#members",
    "#join": "team.html#admissions",
    "#wechat": "news.html#wechat",
  };
  let destination = formerSections[hash];
  if (hash.startsWith("#direction-")) destination = `research.html${hash}`;
  if (hash.startsWith("#member-")) destination = `team.html${hash}`;
  if (hash.startsWith("#story-")) destination = `head.html${hash}`;
  if (destination) location.replace(document.documentElement.lang === "en" ? "en-" + destination : destination);
}

// Keep the current inline clip visible while the page reflows after rotation.
function trackInlineVideo(videos, inView, align) {
  if (!matchMedia("(pointer: coarse)").matches) return () => {};
  let wide = innerWidth > innerHeight;
  let watched;
  let settling;
  const observer = typeof ResizeObserver === "function" ? new ResizeObserver(adjust) : null;

  function remember() {
    if (settling || wide !== (innerWidth > innerHeight)) return;
    watched = videos.find(video => !video.paused && inView(video)) || videos.find(inView);
  }
  function adjust() {
    if (watched && !document.fullscreenElement && !watched.webkitDisplayingFullscreen &&
        watched.getClientRects().length) align(watched);
  }
  function release() {
    observer?.disconnect();
    clearTimeout(settling);
    settling = undefined;
  }

  window.addEventListener("scroll", remember, { passive: true });
  window.addEventListener("load", remember);
  document.addEventListener("play", remember, true);
  for (const event of ["touchstart", "wheel", "keydown"]) {
    window.addEventListener(event, release, { passive: true });
  }
  window.addEventListener("resize", () => {
    if (wide === (innerWidth > innerHeight)) return;
    wide = !wide;
    if (!watched) return;
    // Images above the player can finish resizing after the first layout pass.
    release();
    settling = setTimeout(() => { adjust(); release(); remember(); }, 350);
    observer?.observe(document.body);
    adjust();
  });
  return (video = videos[0]) => {
    release();
    watched = video;
    adjust();
  };
}

// Protect only the end of a block. Grouping each clause leaves gaps within justified prose.
function protectParagraphEnds() {
  const tails = [];
  for (const block of $$("main :is(p, li, dd, .direction-summary):lang(zh)")) {
    const node = block.lastChild;
    if (node?.nodeType !== Node.TEXT_NODE || block.matches(".story-trace li, .news-meta, .eyebrow")) continue;
    const tail = node.data.match(/(?:\d{1,5}\s*[日年月字章节项篇名人个场次辆页]|\p{Script=Han}{2,3})[。！？）】》”’]*\s*$/u);
    if (tail && (tail.index || node.previousSibling) && !/flex|grid/.test(getComputedStyle(block).display)) {
      tails.push([node, tail.index]);
    }
  }
  for (const [node, index] of tails) {
    const end = index ? node.splitText(index) : node;
    const span = document.createElement("span");
    span.className = "keep-together";
    end.replaceWith(span);
    span.append(end);
  }
}
protectParagraphEnds();

// WebKit versions without inter-character justification can put all the
// spare width into a single space after a Latin acronym. Use their native
// line breaks and distribute small gaps across the Chinese text only.
function fitChineseProse() {
  if (!document.documentElement.matches(":lang(zh)") || !("ResizeObserver" in window)) return;
  const native = CSS.supports("text-justify: inter-character");
  const widths = new WeakMap();
  const range = new Range();
  // A name, model number or other unbreakable phrase can force a browser
  // to spread the preceding line too far. Check runs of full-width glyphs
  // before falling back to bounded spacing in the affected paragraph.
  function needsFallback(block) {
    if (!native) return true;
    const style = getComputedStyle(block);
    if (style.textAlign !== "justify" || block.clientHeight < 1.5 * parseFloat(style.lineHeight)) return false;
    const limit = parseFloat(style.fontSize) * 1.125;
    const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
    for (let node; (node = walker.nextNode());) {
      for (const run of node.data.matchAll(/\p{Script=Han}{2,}/gu)) {
        range.setStart(node, run.index);
        range.setEnd(node, run.index + run[0].length);
        let advance = 0;
        for (const rect of range.getClientRects()) advance += rect.width;
        if (advance > limit * run[0].length) return true;
      }
    }
    return false;
  }
  function measure(block, width) {
    const style = getComputedStyle(block);
    if (!style.getPropertyValue("--zh-prose") || block.clientHeight < 1.5 * parseFloat(style.lineHeight)) return [];
    const lines = [];
    const em = parseFloat(style.fontSize);
    const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
    for (let node; (node = walker.nextNode());) {
      let run;
      for (const token of node.data.matchAll(/\p{Script=Han}|[a-zA-Z0-9]+|[^\s]/gu)) {
        range.setStart(node, token.index);
        range.setEnd(node, token.index + token[0].length);
        const rect = range.getBoundingClientRect();
        if (!rect.width) continue;
        let line = lines.at(-1);
        if (!line || Math.abs(line.y - rect.y) > em / 2) {
          line = { y:rect.y, left:rect.left, count:0, runs:[] };
          lines.push(line);
          run = null;
        }
        line.right = rect.right;
        if (!/\p{Script=Han}/u.test(token[0])) { run = null; continue; }
        if (!run || run.end !== token.index) {
          run = { node, start:token.index };
          line.runs.push(run);
        }
        run.end = token.index + token[0].length;
        line.count++;
      }
    }
    return lines.slice(0,-1).flatMap(line => {
      if (line.count < 6) return [];
      const space = (width - (line.right - line.left) - 1) / line.count;
      if (space <= 0 || space > em * .075) return [];
      return line.runs.map(run => ({ ...run, space }));
    });
  }
  const observer = new ResizeObserver(entries => {
    const changed = entries.filter(({target, contentRect}) =>
      contentRect.width && widths.get(target) !== contentRect.width);
    if (!changed.length) return;
    requestAnimationFrame(() => {
      for (const {target, contentRect} of changed) {
        widths.set(target, contentRect.width);
        if (native) target.style.removeProperty("--zh-flow");
        const previous = target.querySelectorAll(".zh-run");
        for (const run of previous) run.replaceWith(...run.childNodes);
        if (previous.length) target.normalize();
      }
      const fallback = changed.filter(({target}) => needsFallback(target));
      if (native) {
        for (const {target} of fallback) target.style.setProperty("--zh-flow", "start");
      }
      const runs = fallback.flatMap(({target, contentRect}) => measure(target, contentRect.width));
      for (const {node, start, end, space} of runs.reverse()) {
        const span = document.createElement("span");
        span.className = "zh-run";
        span.style.letterSpacing = space.toFixed(3) + "px";
        range.setStart(node, start);
        range.setEnd(node, end);
        range.surroundContents(span);
      }
    });
  });
  for (const block of $$("main p, main dd, .news-article-body li, .experiment-steps li > span")) {
    if (getComputedStyle(block).getPropertyValue("--zh-prose") && block.textContent.length >= 14) observer.observe(block);
  }
}
document.addEventListener("DOMContentLoaded", () => document.fonts.ready.then(fitChineseProse), { once: true });

const newsTopics = $(".news-topics");
if (newsTopics) {
  const choices = $$("button[data-topic]", newsTopics);
  const grid = $(".news-card-grid");
  const stories = $$(".news-card", grid);
  function selectTopic(topic) {
    if (!choices.some(button => button.dataset.topic === topic)) topic = "all";
    for (const button of choices) {
      button.setAttribute("aria-pressed", String(button.dataset.topic === topic));
    }
    for (const card of stories) {
      card.hidden = topic !== "all" && card.dataset.topic !== topic;
      card.removeAttribute("data-solo");
    }
    const visible = stories.filter(card => !card.hidden);
    if (visible.length % 3 === 1) visible.at(-1).setAttribute("data-solo", "");
  }
  // Let rapid taps redraw immediately while keeping URL writes below WebKit's limit.
  let pending, lastWrite = -Infinity;
  function saveTopic() {
    clearTimeout(pending);
    pending = null;
    const topic = newsTopics.querySelector('[aria-pressed="true"]').dataset.topic;
    const url = new URL(location.href);
    if (topic === "all") url.searchParams.delete("topic");
    else url.searchParams.set("topic", topic);
    url.hash = "articles";
    if (url.href !== location.href) {
      history.replaceState(history.state, "", url);
      lastWrite = performance.now();
    }
  }
  function restore() {
    clearTimeout(pending);
    pending = null;
    selectTopic(new URL(location.href).searchParams.get("topic"));
  }
  for (const button of choices) {
    button.addEventListener("click", () => {
      selectTopic(button.dataset.topic);
      clearTimeout(pending);
      const delay = lastWrite + 150 - performance.now();
      if (delay > 0) pending = setTimeout(saveTopic, delay);
      else saveTopic();
    });
  }
  document.addEventListener("click", event => {
    if (pending && event.target.closest("a")) saveTopic();
  }, true);
  restore();
  newsTopics.hidden = choices.length < 3;
  window.addEventListener("popstate", restore);
  // The initial restore already ran. A late image load must not cancel a pending filter choice.
  window.addEventListener("pageshow", event => { if (event.persisted) restore(); });
}

const gallery = $("[data-hero-gallery]");

if (gallery) {
  const slides = $$("[data-gallery-slide]", gallery);
  const viewport = $(".hero-gallery-viewport", gallery);
  const controls = $("[data-gallery-controls]", gallery);
  const caption = $("[data-gallery-caption]", gallery);
  const destination = $(".gallery-jump", gallery);
  const position = $("[data-gallery-position]", gallery);
  const status = $("[data-gallery-status]", gallery);
  const pause = $("[data-gallery-pause]", gallery);
  const concepts = $$(".hero-introduction [data-concept]");
  const diagrams = concepts.map(word => document.getElementById("preview-" + word.dataset.concept));
  let preview = null;
  let pinned = null;
  let current = 0;
  let rotating = !reducedMotion.matches;
  let inView = !("IntersectionObserver" in window);
  let hovering = false;
  let timer;

  function showPhoto(direction, announce = false) {
    if (preview) displayConcept(null);
    current = (current + direction + slides.length) % slides.length;
    slides.forEach((slide, index) => {
      slide.classList.toggle("is-current", index === current);
      slide.setAttribute("aria-hidden", String(index !== current));
    });
    caption.textContent = slides[current].dataset.gallerySlide;
    destination.setAttribute("href", slides[current].dataset.galleryHref);
    position.textContent = [current + 1, slides.length].map(n => String(n).padStart(2, "0")).join(" / ");
    if (announce) status.textContent = `第 ${current + 1} 张，共 ${slides.length} 张，${caption.textContent}`;
  }

  function schedulePhoto() {
    clearTimeout(timer);
    if (!rotating || preview || !inView || hovering || document.activeElement === destination || document.hidden) return;
    timer = setTimeout(() => {
      showPhoto(1);
      schedulePhoto();
    }, 7500);
  }

  // Preview an idea without changing the three-photo sequence, its position or pause state.
  function displayConcept(word, lock = null) {
    pinned = lock;
    preview = word;
    const diagram = diagrams[concepts.indexOf(word)];
    for (const [index, panel] of diagrams.entries()) {
      panel.classList.toggle("is-shown", panel === diagram);
      panel.setAttribute("aria-hidden", String(panel !== diagram));
      concepts[index].setAttribute("aria-pressed", String(concepts[index] === word));
    }
    slides[current].setAttribute("aria-hidden", String(!!word));
    gallery.classList.toggle("is-previewing", !!word);
    caption.textContent = diagram ? diagram.dataset.label : slides[current].dataset.gallerySlide;
    destination.href = (diagram || slides[current]).dataset.galleryHref;
    if (lock) status.textContent = caption.textContent;
    schedulePhoto();
  }
  for (const [i, word] of concepts.entries()) {
    word.tabIndex = 0;
    word.setAttribute("role", "button");
    word.setAttribute("aria-controls", diagrams[i].id);
    word.setAttribute("aria-pressed", "false");
    word.addEventListener("pointerenter", event => {
      if (event.pointerType === "mouse") displayConcept(word);
    });
    word.addEventListener("pointerleave", event => {
      if (event.pointerType === "mouse" && !pinned && preview === word) displayConcept(null);
    });
    word.addEventListener("focus", () => {
      if (word.matches(":focus-visible")) displayConcept(word);
    });
    word.addEventListener("blur", e => {
      if (!pinned && preview === word && e.relatedTarget !== destination) displayConcept(null);
    });
    word.addEventListener("click", () => {
      const next = pinned === word ? null : word;
      displayConcept(next, next);
      if (next && smallScreen.matches && viewport.getBoundingClientRect().bottom > innerHeight) {
        gallery.scrollIntoView({ block:"nearest", behavior:reducedMotion.matches ? "instant" : "smooth" });
      }
    });
    word.addEventListener("keydown", event => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      if (!event.repeat) word.click();
    });
  }
  document.addEventListener("pointerdown", e => {
    if (preview && !e.target.closest("[data-concept], [data-hero-gallery]")) displayConcept(null);
  });
  document.addEventListener("keydown", e => {
    if (preview && e.key === "Escape") displayConcept(null);
  });
  destination.addEventListener("blur", () => { if (preview) displayConcept(null); });

  function setRotation(enabled) {
    if (preview) displayConcept(null);
    rotating = enabled;
    pause.classList.toggle("paused", !enabled);
    pause.title = enabled ? "暂停轮播" : "播放轮播";
    pause.setAttribute("aria-label", enabled ? "暂停轮播" : "播放轮播");
    schedulePhoto();
  }

  controls.hidden = false;
  position.hidden = false;
  showPhoto(0);
  for (const [selector, direction] of [["[data-gallery-prev]", -1], ["[data-gallery-next]", 1]]) {
    $(selector, gallery).addEventListener("click", () => {
      showPhoto(direction, true);
      schedulePhoto();
    });
  }
  pause.addEventListener("click", () => setRotation(!rotating));
  let start;
  viewport.addEventListener("touchstart", event => {
    start = event.touches.length === 1 ? event.touches[0] : null;
  }, { passive:true });
  viewport.addEventListener("touchend", event => {
    if (!start || event.touches.length) return;
    const dx = event.changedTouches[0].clientX - start.clientX;
    const dy = event.changedTouches[0].clientY - start.clientY;
    start = null;
    if (Math.abs(dx) > Math.max(42, 1.5 * Math.abs(dy))) {
      showPhoto(dx > 0 ? -1 : 1, true);
      schedulePhoto();
    }
  }, { passive:true });
  destination.addEventListener("focus", schedulePhoto);
  destination.addEventListener("blur", schedulePhoto);
  gallery.addEventListener("pointerenter", event => {
    if (event.pointerType === "mouse") {
      hovering = true;
      schedulePhoto();
    }
  });
  gallery.addEventListener("pointerleave", () => {
    hovering = false;
    schedulePhoto();
  });
  document.addEventListener("visibilitychange", schedulePhoto);
  reducedMotion.addEventListener("change", event => {
    if (event.matches) setRotation(false);
  });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      inView = entry.intersectionRatio >= .5;
      schedulePhoto();
    }, { threshold: .5 }).observe(viewport);
  }
  setRotation(rotating);
}

// Keep the full row and its preview inside a single native link.
const topics = $(".home-overviews");
if (topics) {
  const items = $$(".home-overview", topics);
  // Wait for a deliberate hover, but never delay keyboard or deep-link navigation.
  let pending;
  const cancelPreview = () => clearTimeout(pending);
  function feature(item) {
    cancelPreview();
    if (item.classList.contains("is-selected")) return;
    for (const other of items) {
      other.classList.toggle("was-selected", other.classList.contains("is-selected"));
      other.classList.toggle("is-selected", other === item);
    }
  }
  for (const item of items) {
    item.addEventListener("pointerenter", e => {
      if (e.pointerType !== "mouse" || !hoverPointer.matches || smallScreen.matches) return;
      cancelPreview();
      pending = setTimeout(() => feature(item), 120);
    });
    item.addEventListener("pointerleave", cancelPreview);
    item.addEventListener("focusin", () => feature(item));
  }
  const fromHash = () => feature(items.find(item => "#" + item.id === location.hash) || items[0]);
  fromHash();
  topics.toggleAttribute("data-preview", true);
  window.addEventListener("hashchange", fromHash);
}

const menuButton = $("[data-menu]");
const navigation = $("#main-navigation");
const navItems = $$(".nav-item", navigation ?? document);
let hoverOpenedItem = null;

function openSubmenu(activeItem = null, openedByHover = false) {
  hoverOpenedItem = openedByHover ? activeItem : null;
  for (const item of navItems) {
    const open = item === activeItem;
    item.classList.toggle("is-open", open);
    $("[data-nav-expand]", item).setAttribute("aria-expanded", String(open));
  }
}

function setNavigation(open) {
  navigation?.classList.toggle("is-open", open);
  menuButton?.setAttribute("aria-expanded", String(open));
  if (!open) openSubmenu();
}

for (const item of navItems) {
  const button = $("[data-nav-expand]", item);
  button.addEventListener("click", () => {
    const isPinned = item.classList.contains("is-open") && hoverOpenedItem !== item;
    openSubmenu(isPinned ? null : item);
  });
  item.addEventListener("pointerenter", event => {
    if (event.pointerType !== "touch" && hoverPointer.matches && !smallScreen.matches && !item.classList.contains("is-open")) {
      openSubmenu(item, true);
    }
  });
  item.addEventListener("pointerleave", event => {
    if (event.pointerType !== "touch" && hoverPointer.matches && !smallScreen.matches && item.classList.contains("is-open") && !item.contains(document.activeElement)) openSubmenu();
  });
  item.addEventListener("focusout", event => {
    // Do not move the next touch target between pointerdown and click in the stacked menu.
    if (smallScreen.matches && navigation.contains(event.relatedTarget)) return;
    if (item.classList.contains("is-open") && !item.contains(event.relatedTarget)) openSubmenu();
  });
}

menuButton?.addEventListener("click", () => setNavigation(menuButton.getAttribute("aria-expanded") !== "true"));
navigation?.addEventListener("click", event => {
  if (event.target.closest("a")) setNavigation(false);
});

document.addEventListener("pointerdown", event => {
  if (!event.target.closest("[data-header]")) setNavigation(false);
});
document.addEventListener("focusin", event => {
  if (menuButton?.getAttribute("aria-expanded") === "true" && !event.target.closest("[data-header]")) {
    setNavigation(false);
  }
});
document.addEventListener("keydown", event => {
  if (event.key !== "Escape" || event.target.closest?.("dialog[open]")) return;
  const openItem = $(".nav-item.is-open");
  if (openItem) {
    openSubmenu();
    $("[data-nav-expand]", openItem).focus();
  } else if (menuButton?.getAttribute("aria-expanded") === "true") {
    setNavigation(false);
    menuButton.focus();
  }
});
smallScreen.addEventListener("change", () => setNavigation(false));

const backToTop = document.createElement("button");
backToTop.className = "back-to-top";
backToTop.type = "button";
backToTop.innerHTML = '<span>返回顶部</span><span aria-hidden="true">↑</span>';
backToTop.hidden = true;
($(".site-footer") ?? document.body).append(backToTop);
backToTop.addEventListener("click", () => {
  $(".header-identity")?.focus({ preventScroll: true });
  window.scrollTo({ top: 0, behavior: reducedMotion.matches ? "instant" : "smooth" });
});

// Fine trajectories echo the motion paths of the lab's driving experiments.
const masthead = $("#main > .detail-hero");
if (masthead && !smallScreen.matches) {
  const field = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  field.setAttribute("class", "trajectory-field");
  field.setAttribute("viewBox", "0 0 1440 660");
  field.setAttribute("preserveAspectRatio", "none");
  field.setAttribute("aria-hidden", "true");
  for (let i = -4; i < 6; i++) {
    const line = document.createElementNS(field.namespaceURI, "path");
    const route = "M -80 " + (575 + i * 10)
      + " C 265 " + (732 + i * 8) + " 596 " + (680 + i * 4)
      + " 756 " + (484 + i * 6) + " S 1060 " + (-46 + i * 17)
      + " 1550 " + (72 + i * 15);
    line.setAttribute("d", route);
    line.setAttribute("fill", "none");
    line.setAttribute("stroke", "#73d4d8");
    line.setAttribute("opacity", i === 0 ? ".34" : ".12");
    if (i === 2) line.setAttribute("stroke-dasharray", "4 8");
    field.append(line);
    if (!i && !reducedMotion.matches) {
      const pulse = line.cloneNode();
      pulse.setAttribute("class", "trajectory-pulse");
      pulse.setAttribute("opacity", ".68");
      pulse.setAttribute("pathLength", "1510");
      pulse.setAttribute("stroke-width", "1.5");
      field.append(pulse);
    }
  }
  masthead.prepend(field);
}

const pageHeader = $("[data-header]");
const parallax = $$("[data-parallax]");
const scrollTracks = $$("[data-scroll-nav]").map(nav => ({
  nav,
  active: null,
  entries: $$('a[href^="#"]', nav).flatMap(link => {
    const target = document.getElementById(link.hash.slice(1));
    return target ? [{ link, target }] : [];
  }),
})).filter(track => track.entries.length);

function revealChapter(link, instant = false) {
  const rail = link.parentElement;
  const { left, right } = link.getBoundingClientRect();
  const bounds = rail.getBoundingClientRect();
  if (left < bounds.left - 1 || right > bounds.right + 1) {
    const distance = (left + right - bounds.left - bounds.right) / 2;
    rail.scrollBy({ left: distance, behavior: instant || reducedMotion.matches ? "instant" : "smooth" });
  }
}

// The complete mobile directory shares its labels, icons and destinations with the sticky rail.
function installChapterPicker(track) {
  const picker = document.createElement("dialog");
  picker.className = "chapter-picker";
  picker.setAttribute("aria-label", track.nav.getAttribute("aria-label") || "章节目录");
  picker.innerHTML = '<header><strong>章节目录</strong><form method="dialog"><button>关闭</button></form></header><nav></nav>';
  const links = $("nav", picker);
  picker.addEventListener("click", event => {
    if (event.target === picker || event.target.closest("a")) picker.close();
  });
  document.body.append(picker);
  const createTrigger = () => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "chapter-menu";
    button.setAttribute("aria-haspopup", "dialog");
    button.setAttribute("aria-label", "打开章节目录");
    button.textContent = "目录";
    button.addEventListener("click", () => {
      links.replaceChildren(...track.entries.map(({ link }) => link.cloneNode(true)));
      picker.showModal();
    });
    return button;
  };
  track.nav.prepend(createTrigger());
  $(".detail-hero .hero-label")?.append(createTrigger());
}

for (const track of scrollTracks) {
  if (!track.nav.classList.contains("content-rail")) continue;
  const rail = $(".content-rail-links", track.nav);
  if (track.entries.length > 6 || (document.documentElement.lang === "en" && track.entries.length >= 5)) {
    rail.classList.add("wide-rail");
    installChapterPicker(track);
    const step = direction => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "chapter-step";
      button.setAttribute("aria-label", direction < 0 ? "显示前面的章节" : "显示后面的章节");
      button.addEventListener("click", () => rail.scrollBy({
        left: direction * rail.clientWidth,
        behavior: reducedMotion.matches ? "instant" : "smooth",
      }));
      return button;
    };
    const prev = step(-1), next = step(1);
    track.nav.prepend(prev);
    track.nav.append(next);
    const updateSteps = () => {
      prev.disabled = rail.scrollLeft < 1;
      next.disabled = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 1;
    };
    rail.addEventListener("scroll", updateSteps, { passive: true });
    window.addEventListener("resize", updateSteps, { passive: true });
    updateSteps();
  }
  rail.addEventListener("focusin", event => {
    if (event.target.matches("a:focus-visible")) revealChapter(event.target, true);
  });
  // Keep the selected chapter in view while a long jump scrolls past other sections.
  let timer;
  const settle = () => {
    if (!track.requested) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      track.requested = null;
      queueScrollUpdate();
    }, 160);
  };
  rail.addEventListener("click", event => {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest("a");
    if (!link) return;
    track.requested = track.entries.find(entry => entry.link === link);
    settle();
    queueScrollUpdate();
  });
  window.addEventListener("scroll", settle, { passive:true });
}

function updateScrollTracks(height, atBottom) {
  for (const track of scrollTracks) {
    const isRoute = track.nav.classList.contains("route-nav");
    // Fragment navigation leaves 24px below the two sticky bars, even in landscape.
    const pivot = isRoute ? height * .43
      : Math.max(height * .34, (pageHeader?.offsetHeight || 0) + track.nav.offsetHeight + 25);
    let next = track.requested || track.entries[0];
    if (!track.requested) {
      for (const entry of track.entries) {
        if (atBottom || entry.target.getBoundingClientRect().top <= pivot) next = entry;
      }
      // A deep link near the end can hit the scroll limit before its section reaches the rail.
      if (atBottom && !isRoute && location.hash) {
        const anchor = document.getElementById(location.hash.slice(1));
        if (anchor && anchor.getBoundingClientRect().top >= track.nav.getBoundingClientRect().bottom) {
          next = track.entries.find(entry => entry.target.contains(anchor)) ?? next;
        }
      }
    }
    const resized = track.width !== track.nav.clientWidth;
    track.width = track.nav.clientWidth;
    if (track.active === next && !resized) continue;
    for (const entry of track.entries) {
      if (entry === next) entry.link.setAttribute("aria-current", "location");
      else entry.link.removeAttribute("aria-current");
      if (isRoute) entry.target.toggleAttribute("data-scroll-current", entry === next);
    }
    if (isRoute) {
      const index = track.entries.indexOf(next);
      track.nav.style.setProperty("--track-progress", index / Math.max(track.entries.length - 1, 1));
    } else if (track.nav.classList.contains("content-rail")) {
      const rail = next.link.parentElement;
      if (!smallScreen.matches) {
        rail.style.setProperty("--marker-left", next.link.offsetLeft + "px");
        rail.style.setProperty("--marker-width", next.link.offsetWidth + "px");
        rail.toggleAttribute("data-indicator", true);
      } else {
        rail.removeAttribute("data-indicator");
      }
      revealChapter(next.link, resized);
    }
    track.active = next;
  }
}

if ("IntersectionObserver" in window && !reducedMotion.matches) {
  const reveal = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add("has-entered");
      reveal.unobserve(entry.target);
    }
  }, { rootMargin: "0px 0px -7%" });
  $$("[data-reveal]").forEach(item => reveal.observe(item));
}

const viewableImages = $$("[data-image-view]");
if (viewableImages.length && typeof HTMLDialogElement !== "undefined" && "showModal" in HTMLDialogElement.prototype) {
  const dialog = document.createElement("dialog");
  dialog.className = "image-dialog";
  dialog.setAttribute("aria-labelledby", "image-dialog-caption");
  dialog.innerHTML = `<div class="image-dialog-top"><p id="image-dialog-caption"></p>
    <a class="figure-source" target="_blank" rel="noopener" hidden>原始详图 ↗</a>
    <form method="dialog"><button type="submit" autofocus>关闭</button></form></div>
    <div class="image-stage" tabindex="0" role="region" aria-label="图片预览，按回车缩放，放大后可拖动或用方向键查看">
      <img alt="" draggable="false">
    </div>
    <div class="image-tools">
      <button type="button" aria-pressed="false">放大</button>
      <a target="_blank" rel="noopener">查看原图</a>
    </div>`;
  document.body.append(dialog);
  const fullImage = $("img", dialog);
  const caption = $("#image-dialog-caption", dialog);
  const stage = $(".image-stage", dialog);
  const zoom = $(".image-tools button", dialog);
  const original = $(".image-tools a", dialog);
  let opener, openerTop, drag;
  function setZoom(enlarge, point = null) {
    const box = fullImage.getBoundingClientRect();
    const x = point && box.width ? (point.clientX - box.left) / box.width : .5;
    const y = point && box.height ? (point.clientY - box.top) / box.height : .5;
    stage.classList.toggle("is-zoomed", enlarge);
    zoom.setAttribute("aria-pressed", String(enlarge));
    zoom.textContent = enlarge ? "适应屏幕" : "放大";
    if (enlarge) {
      fullImage.style.width = Math.max(stage.clientWidth * 2, fullImage.naturalWidth) + "px";
      requestAnimationFrame(() => {
        if (!stage.classList.contains("is-zoomed")) return;
        stage.scrollTo(fullImage.offsetWidth * x - stage.clientWidth / 2,
                       fullImage.offsetHeight * y - stage.clientHeight / 2);
      });
    } else {
      fullImage.style.removeProperty("width");
      stage.scrollTo(0, 0);
    }
  }
  const toggleZoom = point => setZoom(!stage.classList.contains("is-zoomed"), point);
  zoom.addEventListener("click", () => toggleZoom());
  stage.addEventListener("keydown", event => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      toggleZoom();
    }
  });
  // Touch pans natively inside the viewport. Mouse dragging uses the same scroll coordinates.
  stage.addEventListener("pointerdown", event => {
    drag = null;
    if (event.pointerType !== "mouse" || event.button !== 0 || !stage.classList.contains("is-zoomed")) return;
    drag = { x: event.clientX, y: event.clientY, left: stage.scrollLeft, top: stage.scrollTop };
    stage.setPointerCapture(event.pointerId);
  });
  stage.addEventListener("pointermove", event => {
    if (!drag || !stage.hasPointerCapture(event.pointerId)) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
    stage.scrollTo(drag.left - dx, drag.top - dy);
  });
  stage.addEventListener("click", event => {
    if (!drag?.moved) toggleZoom(event.target === fullImage ? event : null);
  });
  // A thumbnail and its full-size image can be different files.
  fullImage.addEventListener("load", () => {
    const { naturalWidth: w, naturalHeight: h } = fullImage;
    if (!w || !h) return;
    const limit = Math.max(340, w * 1.8);
    const fitHeight = `calc((100dvh - 108px) * ${w / h} + 22px)`;
    dialog.style.setProperty("--preview-width", `min(${Math.round(limit) + 22}px, max(290px, ${fitHeight}))`);
  });
  let albumLinks = [], albumIndex, pager;
  function displayPhoto(link) {
    original.href = link.href;
    const source = $(".figure-source", dialog);
    source.hidden = !link.dataset.figureSource;
    if (source.hidden) source.removeAttribute("href");
    else source.href = link.dataset.figureSource;
    setZoom(false);
    fullImage.alt = $("img", link)?.alt ?? "";
    const occasion = link.nextElementSibling?.querySelector("span");
    caption.textContent = albumLinks.length && occasion
      ? occasion.textContent + " · " + link.dataset.imageView
      : link.dataset.imageView;
    if (albumLinks.length) $("span", pager).textContent = (albumIndex + 1) + " / " + albumLinks.length;
    fullImage.src = link.href;
  }
  const galleries = $$(".mentor-gallery");
  if (galleries.length) {
    pager = document.createElement("div");
    pager.className = "photo-pager";
    pager.hidden = true;
    pager.innerHTML = `<button type="button" aria-label="上一张"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg></button>
      <span aria-live="polite"></span>
      <button type="button" aria-label="下一张"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></button>`;
    stage.after(pager);
    for (const gallery of galleries) gallery.dataset.browse = "";
    function movePhoto(step) {
      if (!albumLinks.length) return;
      albumIndex = (albumIndex + step + albumLinks.length) % albumLinks.length;
      displayPhoto(albumLinks[albumIndex]);
    }
    $$("button", pager).forEach((button, i) => button.addEventListener("click", () => movePhoto(i ? 1 : -1)));
    dialog.addEventListener("keydown", event => {
      if (!albumLinks.length || stage.classList.contains("is-zoomed") || event.altKey || event.metaKey || event.ctrlKey) return;
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      movePhoto(event.key === "ArrowLeft" ? -1 : 1);
    });
  }
  for (const link of viewableImages) {
    link.addEventListener("click", event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      opener = link;
      if (link.matches("[data-story-visual]") && performance.now() < manualStoryUntil) {
        storySteps[activeStory].card.scrollIntoView({ block: "center", behavior: "instant" });
      }
      openerTop = link.getBoundingClientRect().top;
      const album = link.closest(".mentor-gallery");
      albumLinks = album ? $$("[data-image-view]", album) : [];
      albumIndex = albumLinks.indexOf(link);
      dialog.classList.toggle("has-album", !!album);
      if (pager) pager.hidden = !album;
      displayPhoto(link);
      dialog.showModal();
      stage.scrollTo(0, 0);
    });
  }
  dialog.addEventListener("click", event => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener("close", () => {
    if (dialog.open || !opener?.isConnected) return;
    // A queued close event must not steal focus from the next interaction.
    const focus = document.activeElement;
    if (focus !== document.body && focus !== opener && !dialog.contains(focus)) return;
    opener.focus({ preventScroll: true });
    const offset = opener.getBoundingClientRect().top - openerTop;
    if (Math.abs(offset) > 1) window.scrollBy({ top: offset, behavior: "instant" });
  });
}
const story = $("[data-story]");
const storyWide = matchMedia("(min-width: 761px) and (min-height: 580px)");
const storySteps = story ? $$("[data-story-step]", story).map(step => ({
  step,
  card: $("[data-story-card]", step),
})) : [];
const storyVisuals = story ? $$("[data-story-visual]", story) : [];
const storyButtons = story ? $$("[data-story-choice]", story) : [];
const storyCaption = story && $("[data-story-caption]", story);
let activeStory = 0;
let lastStoryChange = -Infinity;
let manualStoryUntil = 0;
let storyTimer = 0;
let updateQueued = false;

function selectStory(index) {
  if (index === activeStory) return;
  activeStory = index;
  lastStoryChange = performance.now();
  const key = storySteps[index].step.dataset.storyStep;
  for (const { step } of storySteps) step.classList.toggle("is-current", step.dataset.storyStep === key);
  for (const visual of storyVisuals) {
    const current = visual.dataset.storyVisual === key;
    visual.classList.toggle("is-current", current);
    visual.setAttribute("aria-hidden", String(!current));
    visual.tabIndex = current ? 0 : -1;
    if (current) storyCaption.textContent = visual.dataset.imageView;
  }
  for (const button of storyButtons) button.setAttribute("aria-pressed", String(button.dataset.storyChoice === key));
}

function scheduleStoryCheck(delay) {
  if (storyTimer) return;
  storyTimer = setTimeout(() => {
    storyTimer = 0;
    queueScrollUpdate();
  }, delay);
}

for (const button of storyButtons) {
  button.addEventListener("click", () => {
    const index = storySteps.findIndex(({ step }) => step.dataset.storyStep === button.dataset.storyChoice);
    const reduced = reducedMotion.matches;
    manualStoryUntil = performance.now() + (reduced ? 0 : 900);
    selectStory(index);
    storySteps[index].card.scrollIntoView({ block: "center", behavior: reduced ? "instant" : "smooth" });
    if (!reduced) scheduleStoryCheck(900);
  });
}

function updateStory(height) {
  if (!story || !storyWide.matches) return;
  const { top, bottom, height: distance } = story.getBoundingClientRect();
  if (top > height || bottom < 0) return;
  const pivot = height * .63;
  story.style.setProperty("--story-progress", String(Math.max(0, Math.min(1, (pivot - top) / distance))));
  const now = performance.now();
  if (now < manualStoryUntil) {
    scheduleStoryCheck(manualStoryUntil - now);
    return;
  }

  // Wait for each text card to reach the reading area and ignore tiny scroll reversals.
  let next = 0;
  for (const [index, { card }] of storySteps.entries()) {
    const threshold = pivot + (index <= activeStory ? 26 : -26);
    if (card.getBoundingClientRect().top <= threshold) next = index;
  }
  if (next === activeStory) return;
  const wait = 520 - (now - lastStoryChange);
  if (wait > 0 && !reducedMotion.matches) scheduleStoryCheck(wait);
  else selectStory(next);
}

function onScroll() {
  updateQueued = false;
  const height = innerHeight;
  const available = Math.max(document.documentElement.scrollHeight - height, 1);
  if (pageHeader) {
    pageHeader.style.setProperty("--glass", String(Math.max(0, Math.min(1, scrollY / 70))));
    if (!smallScreen.matches) {
      const shrink = Math.max(0, Math.min(scrollY / 122, 1));
      pageHeader.style.setProperty("--expansion", Math.round(16 * (1 - shrink)) + "px");
      pageHeader.style.setProperty("--logo-scale", String(1 - shrink * .075));
      pageHeader.style.setProperty("--read-progress", String(Math.max(0, Math.min(scrollY / available, 1))));
    }
  }
  const atBottom = scrollY >= available - 2;
  backToTop.hidden = scrollY < height * 1.45 && !(atBottom && scrollY > 0);
  updateScrollTracks(height, atBottom);

  for (const item of parallax) {
    const bounds = item.parentElement.getBoundingClientRect();
    if (reducedMotion.matches || smallStory.matches) {
      item.style.removeProperty("--offset");
    } else if (bounds.bottom >= 0 && bounds.top < height) {
      const offset = (height / 2 - (bounds.top + bounds.height / 2)) * Number(item.dataset.parallax);
      const travel = item.classList.contains("detail-photo") ? 11 : Math.min(18, bounds.height * .03);
      item.style.setProperty("--offset", `${Math.max(-travel, Math.min(travel, offset))}px`);
    }
  }

  updateStory(height);
}

function queueScrollUpdate() {
  if (!updateQueued) requestAnimationFrame(onScroll);
  updateQueued = true;
}

window.addEventListener("scroll", queueScrollUpdate, { passive: true });
window.addEventListener("resize", queueScrollUpdate, { passive: true });
reducedMotion.addEventListener("change", queueScrollUpdate);
storyWide.addEventListener("change", queueScrollUpdate);
queueScrollUpdate();

const copyButton = $("[data-copy], [data-copy-email]");
if (copyButton) {
  const status = $("[data-copy-status]");
  const email = $("#lab-email");
  copyButton.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(email?.textContent.trim() ?? copyButton.dataset.copy);
      status.textContent = email ? "邮箱已复制" : "已复制";
    } catch {
      const name = email ?? $("#wechat h3");
      const selection = window.getSelection();
      if (name && selection) {
        const range = document.createRange();
        range.selectNodeContents(name);
        selection.removeAllRanges();
        selection.addRange(range);
      }
      status.textContent = email ? "已选中邮箱，可手动复制" : "已选中名称，可手动复制";
    }
  });
}

function openLinkedDirection() {
  if (!location.hash.startsWith("#direction-")) return;
  const direction = document.getElementById(location.hash.slice(1));
  if (!(direction instanceof HTMLDetailsElement)) return;
  direction.open = true;
  requestAnimationFrame(() => direction.scrollIntoView({ block: "start", behavior: "instant" }));
}
if ($(".direction-list")) {
  openLinkedDirection();
  window.addEventListener("hashchange", openLinkedDirection);
}

let highlightedResult;
let highlightTimer;
function revealSearchTarget() {
  clearTimeout(highlightTimer);
  highlightedResult?.classList.remove("search-landing");
  const target = document.getElementById(location.hash.slice(1));
  if (!target) return;
  if (target.matches(".workbench-card")) target.querySelector("details").open = true;
  else if (target.matches("#patents .research-record, .news-history-list li")) target.closest("details").open = true;
  else if (target.matches("#members")) target.open = true;
  else if (/^(support|report)-\d+$/.test(target.id)) {
    highlightedResult = target;
    target.classList.add("search-landing");
    highlightTimer = setTimeout(() => target.classList.remove("search-landing"), 3600);
  } else return;
  requestAnimationFrame(() => {
    target.scrollIntoView({ block: "start", behavior: "instant" });
    queueScrollUpdate();
  });
}
revealSearchTarget();
window.addEventListener("hashchange", revealSearchTarget);

const memberDirectory = $("#members");
if (memberDirectory && typeof adloMembers === "undefined") {
  $("[data-retry-members]", memberDirectory).addEventListener("click", () => location.reload());
  $("[data-member-status]", memberDirectory).textContent = "成员名录加载失败，请重新加载。";
  $("[data-retry-members]", memberDirectory).hidden = false;
} else if (memberDirectory) {
  const memberEnglish = document.documentElement.lang === "en" && window.headMembersEn;
  $(".member-state-tabs", memberDirectory).hidden = false;
  $(".member-controls", memberDirectory).hidden = false;
  const list = $("[data-member-list]", memberDirectory);
  const search = $("[data-member-search]", memberDirectory);
  const buttons = $$("[data-member-filter]", memberDirectory);
  if (memberEnglish) {
    for (const button of buttons) {
      const title = memberEnglish.groups[button.dataset.memberFilter];
      if (title) button.textContent = title;
    }
  }
  const rosterButtons = $$("[data-member-state]", memberDirectory);
  const total = $("[data-member-total]", memberDirectory);
  const status = $("[data-member-status]", memberDirectory);
  const dialog = $("#member-profile");
  const portrait = $("[data-profile-photo]", dialog);
  const profileName = $("#member-profile-name", dialog);
  const profileDegree = $("[data-profile-degree]", dialog);
  const profileFields = $("[data-profile-fields]", dialog);
  const profileEmpty = $("[data-profile-empty]", dialog);
  const directions = $("#member-directions")?.content.querySelectorAll("a") ?? [];
  const categories = [
    { id: "postdoc", title: "博士后", degrees: ["博士后"] },
    { id: "doctor", title: "博士", degrees: ["博士", "硕转博"] },
    { id: "master", title: "硕士", degrees: ["硕士"] },
  ];
  const memberGroups = categories.map(category => ({
    ...category,
    members: adloMembers
      .filter(member => category.degrees.includes(member.degree))
      .sort((first, second) => Number(second.year) - Number(first.year)),
  }));
  const memberAnchors = new Map(adloMembers.map(member => [memberHash(memberId(member)), member]));
  for (const member of adloMembers) {
    if (member.previousName) memberAnchors.set(memberHash("member-" + member.previousName), member);
  }
  let memberFilter = "all";
  let memberState = "current";
  let activeMember;
  let profileOpener;
  let renderedTerm;

  const rosterCounts = { current: 0, alumni: 0 };
  for (const member of adloMembers) rosterCounts[member.status] += 1;
  rosterButtons.forEach(button => {
    const count = $("[data-member-state-count]", button);
    count.textContent = rosterCounts[button.dataset.memberState] + " 位";
  });
  const uniqueMembers = new Set(adloMembers.map(member => member.name));
  total.textContent = uniqueMembers.size + " 位成员";
  const rosterNote = $("[data-roster-note]", memberDirectory);
  const overlapLabel = rosterNote?.querySelector("[data-roster-overlap]");
  const overlap = adloMembers.length - uniqueMembers.size;
  if (overlap && overlapLabel) {
    const graduates = new Set(adloMembers.filter(m => m.status === "alumni").map(m => m.name));
    const returningPostdocs = adloMembers.filter(m =>
      m.status === "current" && m.degree === "博士后" && graduates.has(m.name)
    ).length;
    overlapLabel.textContent = returningPostdocs === overlap
      ? overlap + " 位毕业生现为组内博士后，"
      : "同一成员可在两栏中显示，";
    rosterNote.hidden = false;
  }

  function memberId(member) {
    return member.profileId ?? "member-" + member.name;
  }

  function memberHash(id) {
    return "#" + encodeURIComponent(id);
  }

  function memberDescriptor(member) {
    if (memberEnglish) return [memberEnglish.role(member), memberEnglish.cohort(member)].filter(Boolean).join(" · ");
    return member.year ? member.degree + " · " + member.year + " 级" : member.degree;
  }

  function createMemberPortrait(member, detailed = false) {
    if (!member.photo) {
      const initial = document.createElement("span");
      initial.className = "member-initial";
      initial.textContent = member.name[0];
      initial.setAttribute("aria-hidden", "true");
      return initial;
    }
    const image = document.createElement("img");
    image.src = member.photo;
    image.alt = detailed ? (memberEnglish ? "Portrait of " + member.name : member.name + "的照片") : "";
    image.width = detailed ? 120 : 64;
    image.height = detailed ? 145 : 78;
    if (!detailed) image.loading = "lazy";
    image.decoding = "async";
    return image;
  }

  function createMemberCard(member) {
    const item = document.createElement("li");
    item.id = memberId(member);

    const card = document.createElement("a");
    card.className = "member-card";
    card.href = memberHash(item.id);
    card.setAttribute("aria-haspopup", "dialog");

    const text = document.createElement("span");
    const name = document.createElement("strong");
    name.textContent = member.name;
    const descriptor = document.createElement("span");
    descriptor.className = "member-card-degree";
    const degree = document.createElement("span");
    degree.textContent = memberEnglish ? memberEnglish.role(member) : member.degree;
    const cohort = document.createElement("span");
    cohort.textContent = memberEnglish ? memberEnglish.cohort(member) : member.year + " 级";
    descriptor.append(degree, cohort);

    text.append(name, descriptor);
    card.append(createMemberPortrait(member), text);
    if (member.graduationDestination) {
      const destination = document.createElement("span");
      destination.className = "member-card-destination";
      destination.textContent = memberEnglish ? memberEnglish.destination(member.graduationDestination) : member.graduationDestination;
      card.append(destination);
    }
    item.append(card);
    return item;
  }

  function renderMembers() {
    const term = search.value.trim();
    renderedTerm = term;
    const fragment = document.createDocumentFragment();
    let count = 0;
    for (const group of memberGroups) {
      if (memberFilter !== "all" && memberFilter !== group.id) continue;
      const matches = group.members.filter(member => member.status === memberState && member.name.includes(term));
      if (!matches.length) continue;

      const section = document.createElement("section");
      section.className = "member-group";
      const heading = document.createElement("h3");
      heading.className = "member-group-title";
      heading.textContent = memberEnglish ? memberEnglish.groups[group.id] : group.title;
      const grid = document.createElement("ul");
      grid.className = "member-grid";

      for (const member of matches) grid.append(createMemberCard(member));

      section.append(heading, grid);
      fragment.append(section);
      count += matches.length;
    }
    list.replaceChildren(fragment);
    status.textContent = count ? "显示 " + count + " 位成员" : "没有匹配的成员";
  }

  function updateFilter(filter) {
    memberFilter = filter;
    buttons.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.memberFilter === filter)));
    renderMembers();
  }

  function updateMemberState(state, selectedFilter = "all") {
    memberState = state;
    rosterButtons.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.memberState === state)));
    buttons.forEach(button => {
      const filter = button.dataset.memberFilter;
      button.hidden = filter !== "all" && !memberGroups.some(group =>
        group.id === filter && group.members.some(member => member.status === state)
      );
    });
    updateFilter(selectedFilter);
  }

  // Remember the directory per history entry without adding a name to the URL.
  function rememberRoster() {
    const roster = { state: memberState, filter: memberFilter, query: search.value };
    history.replaceState({ ...history.state, roster }, "");
  }

  function restoreRoster() {
    const roster = history.state?.roster;
    if (roster) search.value = roster.query;
    if (renderedTerm !== search.value.trim() ||
        (roster && (memberState !== roster.state || memberFilter !== roster.filter))) {
      updateMemberState(roster?.state ?? memberState, roster?.filter ?? memberFilter);
    }
    syncProfile();
  }

  function setProfile(member) {
    const details = memberEnglish ? memberEnglish.profile(member) : member;
    const links = [...directions].filter(link =>
      link.dataset.members.split(" ").includes(encodeURIComponent(memberId(member)))
    );
    const contact = [
      member.wechat && (memberEnglish ? "WeChat · " : "微信：") + member.wechat,
      member.email && (memberEnglish ? "Email · " : "邮箱：") + member.email,
    ].filter(Boolean).join("\n");
    const fields = [
      ["毕业去向", details.graduationDestination],
      ["教育经历", details.education],
      ["研究方向", details.research, links],
      ["联系方式", contact],
      ["生日", details.birthday],
      ["家乡", details.hometown],
      ["成果与荣誉", details.achievements],
      ["兴趣爱好", details.interests],
    ].filter(([, content, areas]) => content || areas?.length);
    const fragment = document.createDocumentFragment();
    for (const [title, content, areas] of fields) {
      const group = document.createElement("div");
      const label = document.createElement("dt");
      const description = document.createElement("dd");
      label.textContent = title;
      description.textContent = content ?? "";
      for (const source of areas ?? []) {
        const link = source.cloneNode(true);
        link.removeAttribute("data-members");
        link.className = "member-direction";
        description.append(link);
      }
      group.append(label, description);
      fragment.append(group);
    }
    portrait.replaceChildren(createMemberPortrait(member, true));
    profileName.textContent = member.name;
    profileDegree.textContent = memberDescriptor(member);
    profileFields.replaceChildren(fragment);
    profileFields.hidden = fields.length === 0;
    profileEmpty.hidden = fields.length > 0 || member.status === "alumni";
    activeMember = member;
  }

  function syncProfile() {
    const member = memberAnchors.get(location.hash);
    if (location.hash === "#members" || member) memberDirectory.open = true;
    if (!member) {
      if (dialog.open) dialog.close();
      return;
    }

    const id = memberId(member);
    let item = document.getElementById(id);
    if (!item) {
      search.value = "";
      updateMemberState(member.status);
      item = document.getElementById(id);
    }
    if (activeMember !== member) setProfile(member);
    if (!dialog.open) {
      if (!profileOpener) item.scrollIntoView({ block: "center", behavior: "instant" });
      dialog.showModal();
      dialog.scrollTop = 0;
    }
  }

  list.addEventListener("click", event => {
    const card = event.target.closest(".member-card");
    if (!card || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    profileOpener = card;
    history.pushState({ ...history.state, memberProfile: true }, "", card.hash);
    syncProfile();
  });
  dialog.addEventListener("click", event => {
    if (event.target === dialog) dialog.close();
    const area = event.target.closest(".member-direction");
    if (!area || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    // WebKit may otherwise realign the member hash at the top when returning from research.
    const profileView = { hash: location.hash, area: area.hash, y: scrollY, top: dialog.scrollTop, width: innerWidth };
    history.replaceState({ ...history.state, profileView }, "");
  });
  dialog.addEventListener("close", () => {
    // A queued close event can arrive after a different profile has opened.
    if (dialog.open) return;
    const id = activeMember && memberId(activeMember);
    profileOpener = undefined;
    const restoreFocus = () => requestAnimationFrame(() => {
      if (dialog.open) return;
      const card = document.getElementById(id)?.querySelector(".member-card");
      const target = card ?? search;
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: "nearest", behavior: "instant" });
    });
    // Wait for popstate and native fragment navigation before restoring keyboard focus.
    if (memberAnchors.has(location.hash) && history.state?.memberProfile) {
      window.addEventListener("popstate", restoreFocus, { once: true });
      history.back();
    } else {
      if (memberAnchors.has(location.hash)) history.replaceState(history.state, "", "#members");
      restoreFocus();
    }
  });

  $$('a[href="#members"]').forEach(link => {
    link.addEventListener("click", () => { memberDirectory.open = true; });
  });
  window.addEventListener("hashchange", syncProfile);
  window.addEventListener("pageshow", () => requestAnimationFrame(() => {
    restoreRoster();
    const view = history.state?.profileView;
    if (!dialog.open || view?.hash !== location.hash) return;
    const area = $$(".member-direction", dialog).find(link => link.hash === view.area);
    if (view.width === innerWidth) {
      window.scrollTo({ top: view.y, behavior: "instant" });
      dialog.scrollTop = view.top;
      area?.focus({ preventScroll: true });
    } else {
      area?.focus();
    }
  }));
  window.addEventListener("popstate", () => requestAnimationFrame(restoreRoster));
  search.addEventListener("input", () => {
    renderMembers();
    rememberRoster();
  });
  rosterButtons.forEach(button => {
    button.addEventListener("click", () => {
      updateMemberState(button.dataset.memberState);
      rememberRoster();
    });
  });
  buttons.forEach(button => {
    button.addEventListener("click", () => {
      updateFilter(button.dataset.memberFilter);
      rememberRoster();
    });
  });
  restoreRoster();
}
