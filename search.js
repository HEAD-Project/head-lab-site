"use strict";

// Global results and the publication catalogue use the same tokens and ranking.
// Only a standalone year filters by archive year. Digits in a DOI stay intact.
window.headPaperSearch = (() => {
  const aliases = new Map([
    ["team.html#admissions", ["加入我们", "申请者", "申请人", "合作方", "招新", "招生简章", "招收学生", "报考", "申请博士", "申请硕士",
      "博士招生", "硕士招生", "研究生招生", "博士后", "博士后招聘", "联系", "联系方式", "联系实验室",
      "合作", "企业合作", "产学研合作", "合作咨询", "实验室邮箱"]],
    ["head.html#case-quadruped", ["四足机器人", "四足机器狗", "机械狗","quadruped","robot dog"]],
    ["head.html#case-lunar", ["VIPER", "月球车", "月球越野车", "lunar rover", "moon rover"]],
    ["head.html#case-rover", ["UTV", "越野车", "off-road vehicle"]],
    ["head.html#benchmark", ["评测基准", "基准测试", "递归自改进", "RSI"]],
    ["news.html#wechat", ["ADLO", "微信公众号", "公众号"]],
    ["research.html#publications", ["学术论文", "发表论文", "论文检索", "论文","papers","publications"]],
  ]);
  const fold = value => value.normalize("NFKC").toLowerCase()
    .replace(/黄岩军/g, "yanjun huang")
    .replace(/(?:https?:\/\/(?:dx\.)?doi\.org\/|doi:\s*)/gi, "")
    .replace(/[\s·,‐‑–—-]+/g, "");
  function entry([category, title, href, body]) {
    return {
      category, title, href, body, name: fold(title), tag: fold(category), text: fold(body),
      year: (category === "论文" || category === "Papers") ? body.match(/^\d{4}/)?.[0] : null,
      aliases: [...(aliases.get(href) || []), window.HEAD_EN?.[title], window.HEAD_EN?.[category],
        ...(href === "team.html#admissions" ? ["admissions", "join us", "collaboration", "contact"] : [])].filter(Boolean).map(fold),
    };
  }
  function query(value) {
    const raw = value.normalize("NFKC").toLowerCase().trim();
    const words = raw.split(/[\s,]+/).filter(word => fold(word));
    return { words, keys: words.map(fold), exact: fold(raw) };
  }
  function score(item, terms) {
    let value = item.name === terms.exact ? 220 : item.aliases.includes(terms.exact) ? 180 :
      item.name.startsWith(terms.exact) ? 45 : 0;
    for (const key of terms.keys) {
      if (item.year && /^(?:19|20)\d{2}年?$/.test(key)) {
        if (item.year !== key.slice(0, 4)) return -1;
        value += 8;
        continue;
      }
      const weight = item.name.includes(key) ? 30 : item.aliases.some(alias => alias.includes(key)) ? 16 :
        item.tag.includes(key) ? 8 : item.text.includes(key) ? 2 : 0;
      if (!weight) return -1;
      value += weight;
    }
    return value;
  }
  return { entry, query, score, fold };
})();

// Load the local index only when someone opens search. No query leaves this page.
(() => {
  const trigger = document.querySelector("[data-site-search]");
  if (!trigger || typeof HTMLDialogElement === "undefined") return;
  const dialog = document.createElement("dialog");
  dialog.className = "site-search";
  dialog.setAttribute("aria-label", "站内搜索");
  dialog.innerHTML = `
    <div class="search-box">
      ${trigger.querySelector("svg").outerHTML}
      <input type="search" role="combobox" aria-expanded="true" aria-autocomplete="list"
        aria-label="搜索全站内容" aria-controls="search-hits" placeholder="搜索栏目、成员、论文、新闻…"
        spellcheck="false" autocomplete="off" maxlength="300" enterkeyhint="search" autofocus>
      <button type="button" aria-label="关闭搜索" title="关闭搜索 (Esc)">
        关闭
      </button>
    </div>
    <div class="search-summary"><span role="status"></span><span aria-hidden="true">↑ ↓ 选择　↵ 打开　Esc 关闭</span></div>
    <div id="search-hits" class="search-results" role="listbox" aria-label="搜索结果"></div>`;
  document.body.append(dialog);
  trigger.hidden = false;
  const field = dialog.querySelector("input");
  const list = dialog.querySelector(".search-results");
  const status = dialog.querySelector("[role=status]");
  const { entry: build, fold: tidy, score, query } = window.headPaperSearch;
  const sections = [...document.querySelectorAll(".nav-submenu a")].map(a =>
    build([a.closest(".nav-item").querySelector(".nav-link").textContent, a.textContent, a.getAttribute("href"), ""]));
  const english = document.documentElement.lang === "en";
  const shortcuts = ["workbenches", "applications", "members", "publications", "admissions", "latest"]
    .map(id => sections.find(item => item.href.endsWith("#" + id))).filter(Boolean);
  let entries, loading = false, selected = -1;
  const arrow = document.createElement("template");
  arrow.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h15m-6-6 6 6-6 6"/></svg>';

  function select(index) {
    list.children[selected]?.setAttribute("aria-selected", "false");
    selected = index;
    const item = list.children[index];
    if (item) {
      item.setAttribute("aria-selected", "true");
      field.setAttribute("aria-activedescendant", item.id);
      item.scrollIntoView({block: "nearest", behavior: "instant"});
    } else field.removeAttribute("aria-activedescendant");
  }

  function highlight(node, value, terms) {
    const lower = value.toLowerCase();
    const hits = terms.map(t => ({offset: lower.indexOf(t), length:t.length}))
      .filter(hit => hit.offset >= 0).sort((a,b) => a.offset - b.offset);
    let start = 0;
    for (const {offset, length} of hits) {
      if (offset < start) continue;
      const mark = document.createElement("mark");
      mark.textContent = value.slice(offset, offset + length);
      node.append(value.slice(start, offset), mark);
      start = offset + length;
    }
    node.append(value.slice(start));
  }

  function result(entry, index, terms) {
    const link = document.createElement("a");
    link.className = "search-hit";
    link.href = english && !entry.href.startsWith("en-") ? "en-" + entry.href : entry.href;
    link.id = "search-hit-" + index;
    link.role = "option";
    link.tabIndex = -1;
    link.setAttribute("aria-selected", "false");
    const title = document.createElement("strong");
    const label = document.documentElement.lang === "en" ? window.HEAD_EN?.[entry.title] : null;
    highlight(title, label || entry.title, terms);
    const tag = document.createElement("small");
    tag.textContent = entry.category;
    link.append(title, tag, arrow.content.cloneNode(true));
    const where = terms.map(t => entry.body.toLowerCase().indexOf(t)).find(i => i >= 0);
    if (where !== undefined && !terms.every(t => entry.name.includes(tidy(t)))) {
      const snippet = document.createElement("p");
      const start = Math.max(0, where - (english ? 36 : 18));
      const end = start + (english ? 150 : 78);
      const excerpt = entry.body.slice(start, end)
        .replace(start > 0 ? /^[a-zA-Z]{1,16}\s/ : /^$/, "")
        .replace(end < entry.body.length ? /\s[a-zA-Z]+$/ : /^$/, "").trim();
      highlight(snippet, (start ? "…" : "") + excerpt + (end < entry.body.length ? "…" : ""), terms);
      link.append(snippet);
    }
    return link;
  }

  function render() {
    const terms = query(field.value);
    const { words, keys } = terms;
    let hits = shortcuts;
    if (!keys.length) status.textContent = "快速访问";
    else {
      hits = (entries || sections)
        .map(entry => ({ entry, rank: score(entry, terms) }))
        .filter(row => row.rank >= 0)
        .sort((a, b) => b.rank - a.rank)
        .map(row => row.entry);
      status.textContent = loading ? "正在加载站内内容…" : !entries ? "索引加载失败，当前仅搜索栏目" :
        hits.length ? "找到 " + hits.length + " 条结果" : "未找到匹配内容，请尝试其他关键词";
    }
    select(-1);
    list.replaceChildren(...hits.map((entry, i) => result(entry, i, words)));
    list.scrollTop = 0;
    if (keys.length && hits.length) select(0);
  }

  function openSearch() {
    if (dialog.open || document.querySelector("dialog[open]")) return;
    window.setNavigation?.(false);
    field.value = "";
    dialog.showModal();
    field.focus();
    if (!entries && !loading) {
      loading = true;
      const script = document.createElement("script");
      script.src = english ? "search-index-en.js?v=49fd2c86cc" : "search-index.js?v=5db66dfaa4";
      script.onload = script.onerror = () => {
        loading = false;
        if (Array.isArray(window.headSearchIndex)) entries = window.headSearchIndex.map(build);
        script.remove();
        if (dialog.open) render();
      };
      document.head.append(script);
    }
    render();
  }

  trigger.addEventListener("click", openSearch);
  document.addEventListener("keydown", event => {
    if (event.isComposing || event.altKey || event.shiftKey || document.querySelector("dialog[open]")) return;
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      openSearch();
    }
  });
  dialog.querySelector("button").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", event => {
    if (event.target === dialog) dialog.close();
  });
  list.addEventListener("click", event => {
    const hit = event.target.closest("a");
    if (!hit || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    dialog.close();
    // A second jump to the same fragment must also restore a collapsed panel.
    if (hit.hash && hit.href === location.href) {
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    }
  });
  field.addEventListener("input", render);
  field.addEventListener("keydown", event => {
    if (event.isComposing) return;
    if (event.key === "Escape") {
      event.preventDefault();
      dialog.close();
      return;
    }
    if (!list.children.length) return;
    const n = list.children.length;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      select(event.key === "ArrowDown" ? (selected + 1) % n : selected < 1 ? n - 1 : selected - 1);
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (selected >= 0) list.children[selected].click();
    }
  });
})();
