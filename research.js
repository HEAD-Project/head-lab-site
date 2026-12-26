// Keep the static catalogue usable without a network request or a search index.
const tools = document.querySelector("[data-research-search-tools]");
const search = tools.querySelector("#paper-search");
const year = tools.querySelector("#paper-year");
const direction = tools.querySelector("#paper-direction");
const status = tools.querySelector("[role=status]");
const message = tools.querySelector("[data-paper-message]");
const reset = tools.querySelector("[data-paper-reset]");
const exportResults = tools.querySelector("[data-paper-export]");
const matcher = window.headPaperSearch;
const citation = document.querySelector("#paper-citation");
const content = citation.querySelector("textarea");
const copyStatus = citation.querySelector("[role=status]");

const sources = document.querySelector("#paper-source");
const showSources = document.querySelector(".paper-source-toggle");
showSources.hidden = false;
sources.hidden = true;
showSources.addEventListener("click", () => {
  sources.hidden = !sources.hidden;
  showSources.setAttribute("aria-expanded", String(!sources.hidden));
});

const library = document.querySelector(".paper-library");
const topicLinks = [...library.querySelectorAll("a[data-direction]")];

function readRecord(record, subject) {
  const link = record.querySelector("h4 a");
  // Optional links to arXiv do not make a published paper a preprint.
  const fields = [...record.querySelectorAll("p")].filter(p => !p.querySelector("a")).map(p => p.textContent.trim());
  const [metadata, authors, note = ""] = [...record.querySelectorAll("p")].filter(p => !p.querySelector("a"))
    .map(p => p.dataset.citationSource || p.textContent.trim());
  const [archiveYear, type, venue, ...details] = metadata.split(" · ");
  const entry = matcher?.entry(["论文", link.textContent, "#" + record.id,
    [...fields, subject, link.href, "黄岩军"].join(" ")]);
  const paper = {
    record, entry, title: link.textContent, url: link.href, authors, archiveYear, type, venue,
    year: note.match(/(?:出版元数据年份|论文集出版于) (\d{4})/)?.[1] || archiveYear,
    doi: note.match(/DOI (\S+)/)?.[1],
  };
  for (const field of details) {
    if (field.endsWith(" 卷")) paper.volume = field.slice(2, -2);
    else if (field.endsWith(" 期")) paper.issue = field.slice(2, -2);
    else paper.pages = field;
  }
  if (typeof citation.showModal === "function") {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "paper-cite";
    button.textContent = "引用";
    button.setAttribute("aria-label", "引用 " + paper.title);
    button.setAttribute("aria-haspopup", "dialog");
    button.addEventListener("click", () => showCitation(paper));
    record.prepend(button);
  }
  return paper;
}

const collections = [...document.querySelectorAll("[data-paper-collection]")].map(collection => {
  const subject = collection.querySelector("h3").textContent;
  const id = collection.id.slice("papers-".length);
  direction.add(new Option(subject, id));
  return {
    id, collection, counter: collection.querySelector(".paper-collection-heading > span"),
    groups: [...collection.querySelectorAll("[data-research-paper-year]")].map(section => ({
      section, counter: section.querySelector("summary span"),
      papers: [...section.querySelectorAll(".research-record")].map(record => readRecord(record, subject)),
    })),
  };
});
const allPapers = collections.flatMap(c => c.groups.flatMap(group => group.papers));
const years = new Set(allPapers.map(p => p.archiveYear));
for (const value of [...years].sort().reverse()) year.add(new Option(value + " 年", value));

function reference(p) {
  const issue = p.issue ? "(" + p.issue + ")" : "";
  const volume = p.volume ? p.volume + issue : "";
  return [p.authors + ".", /[.?!。？！]$/.test(p.title) ? p.title : p.title + ".", [p.venue, p.year, volume, p.pages].filter(Boolean).join(", ") + ".",
    p.doi ? "https://doi.org/" + p.doi : p.url].join(" ");
}

function bibtex(p) {
  const conference = p.type.startsWith("会议论文");
  const preprint = p.type === "预印本";
  const technical = p.type === "技术论文";
  const type = conference ? "inproceedings" : preprint || technical ? "misc" : "article";
  const venueKey = conference ? "booktitle" : type === "article" ? "journal" : "howpublished";
  const fields = {
    title: "{" + p.title + "}", author: p.authors.split(", ").join(" and "),
    [venueKey]: p.venue, year: p.year, volume: p.volume, number: p.issue,
    pages: !technical && !preprint && p.pages?.replace(/(\d)[–-](\d)/g, "$1--$2"),
    note: (technical || preprint) && p.pages,
    doi: p.doi, url: p.url,
  };
  const rows = Object.entries(fields).filter(([, value]) => value).map(([key, value]) => {
    if (key !== "url" && key !== "doi") value = value.replace(/[&%_#$]/g, "\\$&");
    return "  " + key + " = {" + value + "}";
  });
  return "@" + type + "{HEAD-" + p.record.id.slice(6) + ",\n" + rows.join(",\n") + "\n}";
}

function download(papers, name) {
  if (!papers.length) return;
  const file = new Blob([papers.map(bibtex).join("\n\n") + "\n"], { type: "application/x-bibtex;charset=utf-8" });
  const anchor = document.createElement("a");
  anchor.href = URL.createObjectURL(file);
  anchor.download = name + ".bib";
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(anchor.href), 30000);
}

async function copy(text, feedback, label) {
  feedback.hidden = false;
  feedback.textContent = "";
  try {
    await navigator.clipboard.writeText(text);
    feedback.textContent = label + "已复制";
  } catch {
    feedback.textContent = "请手动复制已选内容";
    let field = content;
    if (feedback === message) {
      field = document.createElement("input");
      field.readOnly = true;
      field.setAttribute("aria-label", label);
      message.append(field);
    }
    field.value = text;
    field.focus();
    field.select();
  }
}

function showCitation(paper) {
  const text = reference(paper);
  content.value = text;
  copyStatus.textContent = "";
  citation.querySelector("[data-copy-citation]").onclick = () => copy(text, copyStatus, "引用");
  citation.querySelector("[data-copy-bib]").onclick = () => copy(bibtex(paper), copyStatus, "BibTeX ");
  citation.querySelector("[data-save-bib]").onclick = () => download([paper], paper.record.id);
  citation.showModal();
}
citation.querySelector("[data-citation-close]").addEventListener("click", () => citation.close());

// Keep the user's original expanded groups when filters are cleared.
let expanded;
let results = [];
function filterPapers() {
  if (!matcher) return;
  const terms = matcher.query(search.value);
  const active = terms.keys.length > 0 || year.value || direction.value;
  if (active && !expanded) expanded = new Set(document.querySelectorAll("#publications details[open]"));
  results = [];
  // Facet totals reflect year and keyword filters, independently of the chosen topic.
  const counts = new Map([["", 0]]);
  for (const { id, collection, counter, groups } of collections) {
    counts.set(id, 0);
    let count = 0;
    for (const group of groups) {
      let matches = 0;
      for (const paper of group.papers) {
        const eligible = (!year.value || year.value === paper.archiveYear) && matcher.score(paper.entry, terms) >= 0;
        if (eligible) {
          counts.set(id, counts.get(id) + 1);
          counts.set("", counts.get("") + 1);
        }
        const match = eligible && (!direction.value || direction.value === id);
        paper.record.hidden = !match;
        if (match) {
          results.push(paper);
          matches++;
        }
      }
      group.counter.textContent = matches + " 篇";
      group.section.hidden = !matches;
      if (expanded) group.section.open = active ? matches > 0 : expanded.has(group.section);
      count += matches;
    }
    counter.textContent = count + " 篇";
    collection.hidden = !count;
    if (expanded) collection.open = active ? count > 0 : expanded.has(collection);
  }
  for (const link of topicLinks) {
    const key = link.dataset.direction;
    if (direction.value === key) link.setAttribute("aria-current", "true");
    else link.removeAttribute("aria-current");
    link.querySelector("span").textContent = counts.get(key);
  }
  if (!active) expanded = undefined;
  reset.disabled = !search.value && !active;
  exportResults.disabled = !results.length;
  status.textContent = !results.length ? "没有匹配的论文" :
    (active ? "找到 " : "共 ") + results.length + " 篇论文";
  message.hidden = true;
}

// Fragments can be shared, restored on Back and loaded from a static mirror.
function filterHash() {
  const params = new URLSearchParams();
  if (search.value.trim()) params.set("q", search.value.trim());
  if (year.value) params.set("year", year.value);
  if (direction.value) params.set("direction", direction.value);
  return "#publications" + (params.size ? "?" + params : "");
}

function setFilters(params = new URLSearchParams()) {
  search.value = (params.get("q") || "").slice(0, search.maxLength);
  year.value = params.get("year") || "";
  direction.value = params.get("direction") || "";
  if (!year.value) year.value = "";
  if (!direction.value) direction.value = "";
  filterPapers();
}

let typing = false;
function updateFilters(event) {
  filterPapers();
  const hash = filterHash();
  const editing = event?.target === search;
  if (location.hash !== hash) {
    // One history entry per editing session, not one per keystroke.
    if (typing && editing) history.replaceState(null, "", hash);
    else history.pushState(null, "", hash);
  }
  typing = editing;
}

if (matcher) {
  tools.hidden = false;
  library.classList.add("has-filters");
  // Keep plain catalogue anchors usable without JavaScript. With filters enabled
  // the same links open just the selected topic, including all its year groups.
  for (const link of document.querySelectorAll(".direction-all")) {
    link.hash = "publications?direction=" + link.hash.slice("#papers-".length);
  }
  for (const link of topicLinks) {
    link.addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const top = library.getBoundingClientRect().top;
      const dock = parseFloat(getComputedStyle(library).scrollMarginTop) +
        parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop);
      direction.value = link.dataset.direction;
      updateFilters();
      // Selecting from a scrolled sidebar must also bring the filtered results back.
      if (top < dock - 1) library.scrollIntoView({ block: "start", behavior: "instant" });
    });
  }
  search.addEventListener("input", updateFilters);
  search.addEventListener("change", () => { typing = false; });
  year.addEventListener("change", updateFilters);
  direction.addEventListener("change", updateFilters);
  reset.addEventListener("click", () => {
    search.value = year.value = direction.value = "";
    updateFilters();
    search.focus({ preventScroll: true });
  });
  exportResults.addEventListener("click", () => download(results, "HEAD-publications"));
  tools.querySelector("[data-paper-share]").addEventListener("click", () => {
    const url = new URL(location.href);
    url.hash = filterHash();
    copy(url.href, message, "筛选链接");
  });
}

function revealPublication(hash) {
  const target = document.getElementById(hash.slice(1));
  const collection = target?.closest("[data-paper-collection]");
  if (!collection) return;
  collection.open = true;
  const group = target.closest("[data-research-paper-year]");
  if (group) group.open = true;
  return target;
}

function followFragment() {
  typing = false;
  const hash = location.hash;
  const shared = hash.startsWith("#publications?");
  setFilters(shared ? new URLSearchParams(hash.slice(hash.indexOf("?") + 1)) : undefined);
  let target;
  if (shared) target = document.getElementById("publications");
  if (/^#papers?-/.test(hash)) {
    target = revealPublication(hash);
    if (!target) {
      message.textContent = "原论文链接已失效，请在论文目录中按题名、作者或 DOI 重新检索。";
      message.hidden = false;
      target = document.getElementById("publications");
    }
  }
  if (target) requestAnimationFrame(() => target.scrollIntoView({ block: "start", behavior: "instant" }));
}

for (const link of document.querySelectorAll(".direction-papers a")) {
  link.addEventListener("click", event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    setFilters();
    revealPublication(link.hash);
  });
}
window.addEventListener("hashchange", followFragment);
window.addEventListener("pageshow", event => { if (event.persisted) followFragment(); });
followFragment();
