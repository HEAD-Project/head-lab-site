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
    "#publications": "research.html#representative-papers",
    "#members": "team.html#members",
    "#join": "team.html#admissions",
    "#wechat": "news.html#wechat",
  };
  let destination = formerSections[hash];
  if (hash.startsWith("#direction-")) destination = `research.html${hash}`;
  if (hash.startsWith("#member-")) destination = `team.html${hash}`;
  if (hash.startsWith("#story-")) destination = `head.html${hash}`;
  if (destination) location.replace(destination);
}

function protectChineseLineEnds(main) {
  const prose = "p, li, dd, dt, figcaption, h1, h2, h3, h4, summary";
  // Keep clause endings and short expressions such as “3 篇” on the same line.
  const protectedTail = /(?:\p{Script=Han}{2,4}|\b[A-Za-z0-9][A-Za-z0-9%+–—.-]{0,8}[ \u00a0]?\p{Script=Han})(?:[，。！？；：、）》」』】”’]+|(?=\s*$))/gu;
  const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement;
      if (!parent?.closest(prose) || parent.closest(".keep-together, code, pre, script, style")) {
        return NodeFilter.FILTER_REJECT;
      }
      // Keep an inline phrase from becoming a separate flex or grid item.
      return /\b(?:flex|grid)\b/.test(getComputedStyle(parent).display)
        ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
    },
  });
  const textNodes = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) textNodes.push(node);

  for (const node of textNodes) {
    const content = node.data;
    const matches = [...content.matchAll(protectedTail)];
    if (!matches.length) continue;

    const fragment = document.createDocumentFragment();
    let offset = 0;
    for (const match of matches) {
      const phrase = match[0];
      const { index } = match;
      fragment.append(content.slice(offset, index));
      const span = document.createElement("span");
      span.className = "keep-together";
      span.textContent = phrase;
      fragment.append(span);
      offset = index + phrase.length;
    }
    fragment.append(content.slice(offset));
    node.replaceWith(fragment);
  }
}

const mainContent = $("main");
if (mainContent) protectChineseLineEnds(mainContent);

const opening = $("[data-opening]");
const gallery = $("[data-hero-gallery]");

if (gallery) {
  const slides = $$("[data-gallery-slide]", gallery);
  const viewport = $(".hero-gallery-viewport", gallery);
  const controls = $("[data-gallery-controls]", gallery);
  const caption = $("[data-gallery-caption]", gallery);
  const position = $("[data-gallery-position]", gallery);
  const status = $("[data-gallery-status]", gallery);
  const pause = $("[data-gallery-pause]", gallery);
  let current = 0;
  let rotating = !reducedMotion.matches;
  let inView = !("IntersectionObserver" in window);
  let hovering = false;
  let timer;

  function showPhoto(direction, announce = false) {
    current = (current + direction + slides.length) % slides.length;
    slides.forEach((slide, index) => {
      slide.classList.toggle("is-current", index === current);
      slide.setAttribute("aria-hidden", String(index !== current));
    });
    caption.textContent = slides[current].dataset.gallerySlide;
    position.textContent = `${current + 1} / ${slides.length}`;
    if (announce) status.textContent = `第 ${current + 1} 张，共 ${slides.length} 张，${caption.textContent}`;
  }

  function schedulePhoto() {
    clearTimeout(timer);
    if (!rotating || !inView || hovering || document.hidden || opening?.open) return;
    timer = setTimeout(() => {
      if (!opening?.open) showPhoto(1);
      schedulePhoto();
    }, 5500);
  }

  function setRotation(enabled) {
    rotating = enabled;
    pause.textContent = enabled ? "暂停" : "播放";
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
  viewport.addEventListener("pointerenter", event => {
    if (event.pointerType === "mouse") {
      hovering = true;
      schedulePhoto();
    }
  });
  viewport.addEventListener("pointerleave", () => {
    hovering = false;
    schedulePhoto();
  });
  document.addEventListener("visibilitychange", schedulePhoto);
  opening?.addEventListener("close", schedulePhoto);
  reducedMotion.addEventListener("change", event => {
    if (event.matches) setRotation(false);
  });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      schedulePhoto();
    }, { threshold: .25 }).observe(viewport);
  }
  setRotation(rotating);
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
document.addEventListener("keydown", event => {
  if (event.key !== "Escape" || opening?.open || event.target.closest?.("dialog[open]")) return;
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

const progress = $("[data-progress]");
const parallax = $$("[data-parallax]");
const scrollTracks = $$("[data-scroll-nav]").map(nav => ({
  nav,
  active: null,
  entries: $$('a[href^="#"]', nav).flatMap(link => {
    const target = document.getElementById(link.hash.slice(1));
    return target ? [{ link, target }] : [];
  }),
})).filter(track => track.entries.length);

function updateScrollTracks(height, atBottom) {
  for (const track of scrollTracks) {
    const isRoute = track.nav.classList.contains("route-nav");
    const pivot = height * (isRoute ? .43 : .34);
    let next = track.entries[0];
    for (const entry of track.entries) {
      if (atBottom || entry.target.getBoundingClientRect().top <= pivot) next = entry;
    }
    if (track.active === next) continue;
    for (const entry of track.entries) {
      if (entry === next) entry.link.setAttribute("aria-current", "location");
      else entry.link.removeAttribute("aria-current");
      if (isRoute) entry.target.toggleAttribute("data-scroll-current", entry === next);
    }
    if (isRoute) {
      const index = track.entries.indexOf(next);
      track.nav.style.setProperty("--track-progress", index / Math.max(track.entries.length - 1, 1));
    } else if (track.nav.closest(".platform-page")) {
      const rail = next.link.parentElement;
      const { left, right } = next.link.getBoundingClientRect();
      const bounds = rail.getBoundingClientRect();
      if (left < bounds.left || right > bounds.right) {
        rail.scrollBy({ left: left - bounds.left, behavior: reducedMotion.matches ? "instant" : "smooth" });
      }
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
  dialog.innerHTML = '<div class="image-dialog-top"><p id="image-dialog-caption"></p><form method="dialog"><button type="submit" autofocus>关闭</button></form></div><img alt="">';
  document.body.append(dialog);
  const fullImage = $("img", dialog);
  const caption = $("#image-dialog-caption", dialog);
  let opener;
  for (const link of viewableImages) {
    link.addEventListener("click", event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      opener = link;
      fullImage.alt = $("img", link)?.alt ?? "";
      caption.textContent = link.dataset.imageView;
      fullImage.src = link.href;
      dialog.showModal();
    });
  }
  dialog.addEventListener("click", event => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener("close", () => opener?.focus({ preventScroll: true }));
}
const story = $("[data-story]");
const storySteps = story ? $$("[data-story-step]", story) : [];
const storyImages = story ? $$("[data-story-visual]", story) : [];
const storyButtons = story ? $$("[data-story-choice]", story) : [];
const storyCaption = story && $("[data-story-caption]", story);
const storyDisplay = story && $(".story-display", story);
const captions = {
  learn: "HEAD-Engine · 生成视景与规划",
  diagnose: "AutoDiagnose · 驾驶能力诊断",
  evolve: "AutoEvo · 诊断与迭代流程",
};
let activeStory = "learn";
let lastStoryClick = -1000;
let updateQueued = false;

function chooseStory(key) {
  if (key === activeStory) return;
  activeStory = key;
  storySteps.forEach(step => step.classList.toggle("is-current", step.dataset.storyStep === key));
  storyImages.forEach(image => { image.hidden = image.dataset.storyVisual !== key; });
  storyButtons.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.storyChoice === key)));
  if (storyCaption) storyCaption.textContent = captions[key];
}

for (const button of storyButtons) {
  button.addEventListener("click", () => {
    const key = button.dataset.storyChoice;
    const step = storySteps.find(item => item.dataset.storyStep === key);
    lastStoryClick = performance.now();
    chooseStory(key);
    step?.scrollIntoView({ block: "start", behavior: reducedMotion.matches ? "instant" : "smooth" });
  });
}

function onScroll() {
  updateQueued = false;
  const height = innerHeight;
  const available = Math.max(document.documentElement.scrollHeight - height, 1);
  progress?.style.setProperty("--progress", String(Math.min(1, scrollY / available)));
  updateScrollTracks(height, scrollY >= available - 2);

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

  if (storyDisplay && performance.now() - lastStoryClick > 620) {
    const pivot = smallStory.matches ? Math.max(height * .54, storyDisplay.getBoundingClientRect().bottom + 16) : height * .55;
    let next = storySteps[0]?.dataset.storyStep;
    for (const step of storySteps) {
      if (step.getBoundingClientRect().top < pivot) next = step.dataset.storyStep;
    }
    if (next) chooseStory(next);
  }
}

function queueScrollUpdate() {
  if (!updateQueued) requestAnimationFrame(onScroll);
  updateQueued = true;
}

window.addEventListener("scroll", queueScrollUpdate, { passive: true });
window.addEventListener("resize", queueScrollUpdate, { passive: true });
reducedMotion.addEventListener("change", queueScrollUpdate);
queueScrollUpdate();

const filters = $$("[data-paper-filter]");
const papers = $$("[data-paper]");
const resultStatus = $("[data-paper-status]");
for (const filter of filters) {
  filter.addEventListener("click", () => {
    const category = filter.dataset.paperFilter;
    filters.forEach(item => item.setAttribute("aria-pressed", String(item === filter)));
    papers.forEach(paper => { paper.hidden = category !== "all" && paper.dataset.paper !== category; });
    if (resultStatus) resultStatus.textContent = `显示 ${papers.filter(paper => !paper.hidden).length} 篇论文`;
  });
}

const copyButton = $("[data-copy]");
if (copyButton) {
  const status = $("[data-copy-status]");
  copyButton.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(copyButton.dataset.copy);
      status.textContent = "已复制";
    } catch {
      const name = $("#wechat h3");
      const selection = window.getSelection();
      if (name && selection) {
        const range = document.createRange();
        range.selectNodeContents(name);
        selection.removeAllRanges();
        selection.addRange(range);
      }
      status.textContent = "已选中名称，可手动复制";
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

const memberDirectory = $("#members");
if (memberDirectory && typeof adloMembers !== "undefined") {
  const list = $("[data-member-list]", memberDirectory);
  const search = $("[data-member-search]", memberDirectory);
  const buttons = $$("[data-member-filter]", memberDirectory);
  const total = $("[data-member-total]", memberDirectory);
  const status = $("[data-member-status]", memberDirectory);
  const categories = [
    { id: "postdoc", title: "博士后", degrees: ["博士后"] },
    { id: "doctor", title: "博士", degrees: ["博士", "硕转博"] },
    { id: "master", title: "硕士", degrees: ["硕士"] },
  ];
  const memberGroups = categories.map(category => ({
    ...category,
    members: adloMembers
      .filter(([, degree]) => category.degrees.includes(degree))
      .sort(([, , firstYear], [, , secondYear]) => Number(secondYear || 0) - Number(firstYear || 0)),
  }));
  let memberFilter = "all";
  total.textContent = `${adloMembers.length} 位成员`;

  function renderMembers() {
    const term = search.value.trim();
    const fragment = document.createDocumentFragment();
    let count = 0;
    for (const group of memberGroups) {
      if (memberFilter !== "all" && memberFilter !== group.id) continue;
      const matches = group.members.filter(([name]) => name.includes(term));
      if (!matches.length) continue;

      const section = document.createElement("section");
      section.className = "member-group";
      const heading = document.createElement("h3");
      heading.className = "member-group-title";
      heading.textContent = group.title;
      const grid = document.createElement("ul");
      grid.className = "member-grid";

      for (const [name, degree, year] of matches) {
        const member = document.createElement("li");
        member.id = `member-${name}`;
        member.tabIndex = -1;
        const label = document.createElement("strong");
        label.textContent = name;
        const descriptor = document.createElement("span");
        descriptor.textContent = year ? `${degree} · ${year} 级` : degree;
        member.append(label, descriptor);
        grid.append(member);
      }

      section.append(heading, grid);
      fragment.append(section);
      count += matches.length;
    }
    list.replaceChildren(fragment);
    status.textContent = count ? `显示 ${count} 位成员` : "没有匹配的成员";
  }

  $$('a[href="#members"]').forEach(link => {
    link.addEventListener("click", () => { memberDirectory.open = true; });
  });
  const memberAnchors = new Map(adloMembers.map(([name]) => [`#member-${encodeURIComponent(name)}`, name]));

  function revealMembers() {
    const name = memberAnchors.get(location.hash);
    if (location.hash === "#members" || name) memberDirectory.open = true;
    if (!name) return;
    if (search.value || memberFilter !== "all") {
      search.value = "";
      memberFilter = "all";
      buttons.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.memberFilter === "all")));
      renderMembers();
    }
    const member = document.getElementById(`member-${name}`);
    requestAnimationFrame(() => {
      member.focus({ preventScroll: true });
      member.scrollIntoView({ block: "center", behavior: "instant" });
    });
  }
  window.addEventListener("hashchange", revealMembers);
  search.addEventListener("input", renderMembers);
  buttons.forEach(button => {
    button.addEventListener("click", () => {
      memberFilter = button.dataset.memberFilter;
      buttons.forEach(item => item.setAttribute("aria-pressed", String(item === button)));
      renderMembers();
    });
  });
  renderMembers();
  revealMembers();
}
