"use strict";
// A query parameter keeps language, anchors and shared paper filters independent.
// No cookies, analytics or external translation services.
(() => {
  const en = document.documentElement.lang === "en";
  const change = document.querySelector("[data-language]");
  if (!change) return;
  function updateURL() {
    const url = new URL(location.href);
    if (en) url.searchParams.delete("lang");
    else url.searchParams.set("lang", "en");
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
    const base = key.replace(/章节$/, "");
    if (key !== base && words[base]) return words[base] + " sections";
    if (key.startsWith("引用 ")) return "Cite " + key.slice(3);
    if (key.startsWith("放大查看")) return "Enlarge " + (words[key.slice(4).trim()] || "image");
    if (key.startsWith("了解详情：")) return words[key.slice(5)] || "Explore";
    if (/^\d+ 位毕业生现为/.test(key)) return key.match(/\d+/)[0] + " alumni are now postdocs here. ";
    return key
      .replace(/^第 (\d+) 张，共 (\d+) 张，/, "Photo $1 of $2 · ")
      .replace(/^找到 (\d+) 条结果$/, "$1 results")
      .replace(/^显示 (\d+) 位成员$/, "$1 members shown")
      .replace(/^(\d+) 位成员$/, "$1 members")
      .replace(/^(?:共 |找到 )?(\d+) 篇论文$/, "$1 papers")
      .replace(/^(\d+) (?:位|篇|项|条)$/, "$1")
      .replace(/^(\d{4}) 级$/, "$1 intake")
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
      .replace(/硕转博|博士后|硕士|博士/g, degree => words[degree] || degree);
  }
  const attrs = ["data-label","placeholder","title","aria-label","data-image-view","data-gallery-slide","alt","aria-roledescription"];
  const containers = "p,h1,h2,h3,h4,h5,h6,dt,dd,li,blockquote,figcaption,span,strong,td,a";
  function localLink(link) {
    const href = link.getAttribute("href");
    if (!href || !/^[\w-]+\.html(?:#|$|\?)/.test(href) || link === change) return;
    const url = new URL(href,location.href);
    if (url.searchParams.get("lang") === "en") return;
    url.searchParams.set("lang","en");
    link.setAttribute("href", href.split(/[?#]/)[0] + url.search + url.hash);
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
        node.matches("script,style,template,noscript,textarea,[data-bilingual],.member-profile-fields dd")) return;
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
        !node.querySelector("a,button,input,select,textarea,img,[id],[data-bilingual],[aria-hidden]:not(svg)")) {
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
  document.querySelectorAll("img[data-alt-en]").forEach(img => img.alt = img.dataset.altEn);
  const topics = document.querySelector(".pi-topics");
  if (topics) {
    const marks = [" include ", ", ", " and ", "."];
    topics.querySelectorAll(".pi-prose").forEach((item,i) => item.textContent = marks[i]);
  }
  update(document.body);
  const heading = document.querySelector("h1 [lang=en].hl-en") || document.querySelector("h1");
  if (heading) document.title = document.querySelector("[data-home-overview]") ?
    "HEAD Lab · Tongji University" : clean(heading.innerText || heading.textContent) + " · HEAD Lab";
  // Translate captions, search results, paper counts and controls created after load.
  const observer = new MutationObserver(changes => {
    for (const change of changes) {
      if (change.target.parentElement?.closest("[data-bilingual]")) continue;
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
