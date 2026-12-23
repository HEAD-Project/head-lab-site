"use strict";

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
        spellcheck="false" autocomplete="off" maxlength="120" enterkeyhint="search" autofocus>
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
  const tidy = value => value.normalize("NFKC").toLowerCase().replace(/([a-z0-9])\s+(?=[a-z0-9])/g, "$1_").replace(/[\s·‐‑–—-]+/g, "");
  const build = ([category, title, href, body]) => ({
    category, title, href, body, name: tidy(title), tag: tidy(category), text: tidy(body)
  });
  const sections = [...document.querySelectorAll(".nav-submenu a")].map(a =>
    build([a.closest(".nav-item").querySelector(".nav-link").textContent, a.textContent, a.getAttribute("href"), ""]));
  const shortcuts = ["功能模块", "应用案例", "组内成员", "论文目录", "招生与科研合作", "最新推送"]
    .map(name => sections.find(item => item.title === name)).filter(Boolean);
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
    link.href = entry.href;
    link.id = "search-hit-" + index;
    link.role = "option";
    link.tabIndex = -1;
    link.setAttribute("aria-selected", "false");
    const title = document.createElement("strong");
    highlight(title, entry.title, terms);
    const tag = document.createElement("small");
    tag.textContent = entry.category;
    link.append(title, tag, arrow.content.cloneNode(true));
    const where = terms.map(t => entry.body.toLowerCase().indexOf(t)).find(i => i >= 0);
    if (where !== undefined && !terms.every(t => entry.name.includes(tidy(t)))) {
      const snippet = document.createElement("p");
      const start = Math.max(0, where - 18);
      const excerpt = entry.body.slice(start, start + 78)
        .replace(start > 0 ? /^[a-zA-Z]{1,16}\s/ : /^$/, "")
        .replace(start + 78 < entry.body.length ? /\s[a-zA-Z]+$/ : /^$/, "").trim();
      highlight(snippet, (start ? "…" : "") + excerpt + (start + 78 < entry.body.length ? "…" : ""), terms);
      link.append(snippet);
    }
    return link;
  }

  function render() {
    const words = field.value.trim().toLowerCase().split(/\s+/).filter(w => tidy(w));
    const keys = words.map(tidy);
    const query = tidy(field.value.trim());
    let hits = shortcuts;
    if (!keys.length) status.textContent = "快速访问";
    else {
      const scores = [];
      for (const entry of entries || sections) {
        let score = entry.name === query ? 200 : entry.name.startsWith(query) ? 45 : 0;
        if (!keys.every(key => {
          const weight = entry.name.includes(key) ? 30 : entry.tag.includes(key) ? 8 : entry.text.includes(key) ? 2 : 0;
          score += weight;
          return weight > 0;
        })) continue;
        scores.push({entry, score});
      }
      hits = scores.sort((a,b) => b.score - a.score).map(row => row.entry);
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
    setNavigation(false);
    field.value = "";
    dialog.showModal();
    field.focus();
    if (!entries && !loading) {
      loading = true;
      const script = document.createElement("script");
      script.src = "search-index.js?v=d8a565a0aa";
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
