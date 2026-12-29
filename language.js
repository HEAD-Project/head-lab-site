"use strict";
// Keep any active chapter, member or paper filters when changing language.
// No cookies, analytics or external translation services.
(() => {
  const en = document.documentElement.lang === "en";
  const change = document.querySelector("[data-language]");
  if (!change) return;
  const alternate = change.getAttribute("href");
  function updateURL() {
    const url = new URL(alternate, location.href);
    url.search = location.search;
    url.searchParams.delete("lang");
    url.hash = location.hash;
    change.href = url.href;
  }
  change.lang = change.hreflang = en ? "zh-CN" : "en";
  change.textContent = en ? "中文" : "EN";
  change.setAttribute("aria-label", en ? "简体中文" : "English");
  change.hidden = false;
  updateURL();
  change.addEventListener("click", updateURL);
  change.addEventListener("focus", updateURL);
  window.addEventListener("hashchange", updateURL);
  if (!en) return;

  const words = {...window.HEAD_EN, ...window.HEAD_I18N, ...window.HEAD_ARTICLES};
  const clean = text => text.trim().replace(/\s+/g, " ");
  const hasHan = text => /[\u3400-\u9fff]/.test(text);
  const months = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
  function translation(key) {
    if (Object.hasOwn(words,key)) return words[key];
    if (key.startsWith("切换到视频，")) return "Play video · " + translation(key.slice(6));
    if (key.startsWith("切换到")) return "Show photo · " + translation(key.slice(3));
    const count = key.match(/^(?:找到 |显示 |共 )?(\d+) (条结果|位成员|篇论文)$/);
    if (count) {
      const noun = { "条结果": "result", "位成员": "member", "篇论文": "paper" }[count[2]];
      return count[1] + " " + noun + (count[1] === "1" ? "" : "s") + (key.startsWith("显示 ") ? " shown" : "");
    }
    const base = key.replace(/章节$/, "");
    if (key !== base && words[base]) return words[base] + " sections";
    if (key.startsWith("引用 ")) return "Cite " + key.slice(3);
    if (key.startsWith("放大查看")) {
      const subject = key.slice(4).trim();
      const detail = words[subject] || words[subject.replace(/照片$/, "")];
      return "Enlarge image" + (detail ? " · " + detail : "");
    }
    if (key.startsWith("了解详情：")) return words[key.slice(5)] || "Learn more";
    const returning = key.match(/^(\d+) 位毕业生现为/);
    if (returning) return returning[1] === "1"
      ? "One of our graduates is now a postdoc in the lab. "
      : returning[1] + " of our graduates are now postdocs in the lab. ";
    if (key === "同一成员可在两栏中显示，") return "Some members appear in both lists. ";
    return key
      .replace(/^第 (\d+) 张，共 (\d+) 张，/, "Photo $1 of $2 · ")
      .replace(/^(\d+) (?:位|篇|项|条)$/, "$1")
      .replace(/^(\d{4}) 级$/, "$1 cohort")
      .replace(/(\d{4}) 年 (\d{1,2}) 月(?: (\d+) 日)?/g, (_,y,m,d) => (d ? d + " " : "") + months[m-1] + " " + y)
      .replace(/(\d{4}) 年$/,"$1")
      .replace(/第 (\S+) 卷/g, "vol. $1").replace(/第 (\S+) 期/g, "no. $1")
      .replace(/出版元数据年份/g,"Publication year").replace(/论文集出版于/g,"Proceedings published in")
      .replace(/综述/g,"Review").replace(/数据论文/g,"Data paper").replace(/（论文集章节）/g," (chapter)")
      .replace(/年份据 Crossref/g, "Year from Crossref").replace(/在线发表/g,"Online")
      .replace(/Proceedings published in (\d+) 年/,"Proceedings published in $1")
      .replace(/中国图象图形学报/g,"Journal of Image and Graphics")
      .replace(/会议论文/g,"Conference paper").replace(/期刊论文/g,"Journal article")
      .replace(/技术论文/g,"Technical paper").replace(/预印本/g,"preprint")
      .replace(/国家级金奖/g,"National gold").replace(/国家级铜奖/g,"National bronze")
      .replace(/国家级一等奖/g,"National first prize").replace(/国家级二等奖/g,"National second prize")
      .replace(/银奖/g,"Silver").replace(/一等奖/g,"First prize")
      .replace(/黄岩军/g,"Yanjun Huang").replace(/的照片$/,"")
      // Translate standalone degree labels, never part of an original award or program name.
      .replace(/(^|[^\u3400-\u9fff])(硕转博|博士后|硕士|博士)(?=$|[^\u3400-\u9fff])/g,
               (_, prefix, degree) => prefix + (words[degree] || degree));
  }
  const attrs = ["data-label","placeholder","title","aria-label","data-image-view","data-gallery-slide","alt","aria-roledescription"];
  const containers = "p,h1,h2,h3,h4,h5,h6,dt,dd,li,blockquote,figcaption,span,strong,td,a";
  function localLink(link) {
    const href = link.getAttribute("href");
    if (!href || !/^[\w-]+\.html(?:#|$|\?)/.test(href) || link === change) return;
    if (!href.startsWith("en-")) link.setAttribute("href", "en-" + href);
  }
  function update(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      const key = clean(node.data);
      if (!key || (!hasHan(key) && !Object.hasOwn(words,key))) return;
      const val = translation(key);
      if (val !== key) node.data = node.data.replace(node.data.trim(), () => val);
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE || node === change ||
        node.matches('script,style,template,noscript,textarea,.member-profile-fields dd,[lang="zh-CN"]')) return;
    if (node.matches("a")) localLink(node);
    if (node.matches(".research-record[id^=paper-] h4, .research-record[id^=paper-] p:nth-of-type(2), .member-card-destination")) return;
    if (node.dataset?.figureEn) {
      const attr = node.matches("a") ? "href" : "src";
      node.setAttribute(attr, node.dataset.figureEn);
    }
    for (const attr of attrs) {
      const raw = node.getAttribute(attr);
      if (!raw || !hasHan(raw)) continue;
      const val = translation(clean(raw));
      if (val !== raw) node.setAttribute(attr, val);
    }
    // Translate grouped Chinese clauses as a single phrase, preserving interactive children.
    if (node.childElementCount && node.matches(containers) &&
        !node.querySelector("a,button,input,select,textarea,img,[id],[aria-hidden]:not(svg)")) {
      const key = clean(node.textContent);
      if (hasHan(key) && Object.hasOwn(words, key) && words[key] !== key) {
        const icon = node.querySelector(":scope > svg");
        node.replaceChildren(...(icon ? [icon] : []), words[key]);
        return;
      }
    }
    for (const child of [...node.childNodes]) update(child);
  }
  document.querySelectorAll("a[href]").forEach(localLink);
  update(document.body);
  // The text can reflow at a fixed column width when the font size changes.
  // Batch reads before writes and relax alignment as a last resort.
  if ("ResizeObserver" in window) {
    const measures = new WeakMap();
    const range = document.createRange();
    function hasWideSpace(block) {
      const style = getComputedStyle(block);
      if (style.textAlign !== "justify" || block.clientHeight < 1.5 * parseFloat(style.lineHeight)) return false;
      // Keep a justified line only while its word spaces stay close to normal.
      const limit = .6 * parseFloat(style.fontSize);
      const walk = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
      for (let node; (node = walk.nextNode());) {
        for (const space of node.data.matchAll(/ /g)) {
          range.setStart(node, space.index);
          range.setEnd(node, space.index + 1);
          if (range.getBoundingClientRect().width > limit) return true;
        }
      }
      return false;
    }
    const measure = new ResizeObserver(entries => {
      let blocks = [];
      for (const {target, contentRect: {width}} of entries) {
        if (!width) continue;
        const measureEm = width / parseFloat(getComputedStyle(target).fontSize);
        if (measures.get(target) === measureEm) continue;
        measures.set(target, measureEm);
        blocks.push(target);
      }
      if (!blocks.length) return;
      requestAnimationFrame(() => {
        for (const block of blocks) delete block.dataset.spacing;
        for (const spacing of ["compact", "open", "natural"]) {
          blocks = blocks.filter(hasWideSpace);
          if (!blocks.length) break;
          for (const block of blocks) block.dataset.spacing = spacing;
        }
      });
    });
    document.fonts.ready.then(() => {
      for (const block of document.querySelectorAll("main p, main dd, .news-article-body li")) {
        if (block.textContent.length >= 32 && !block.closest(".research-record, .head-project-list, .member-profile-fields")) measure.observe(block);
      }
    });
  }
  // Translate captions, search results, paper counts and controls created after load.
  const observer = new MutationObserver(changes => {
    for (const change of changes) {
      if (change.type === "childList") change.addedNodes.forEach(update);
      else if (change.type === "characterData") update(change.target);
      else {
        const raw = change.target.getAttribute(change.attributeName);
        if (raw && hasHan(raw)) {
          const val = translation(clean(raw));
          if (val !== raw) change.target.setAttribute(change.attributeName, val);
        }
      }
    }
  });
  observer.observe(document.body, {subtree:true, childList:true, characterData:true, attributes:true, attributeFilter:attrs});
  window.dispatchEvent(new Event("resize"));
})();
