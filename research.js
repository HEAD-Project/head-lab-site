const searchTools = document.querySelector("[data-research-search-tools]");
const search = searchTools.querySelector("input");
const status = searchTools.querySelector("[role='status']");
const normalize = value => value.normalize("NFKC").trim().toLowerCase()
  .replace(/黄岩军/g, "yanjun huang").replace(/\s+/g, " ");

function paperText(record, collection) {
  // An optional arXiv link does not make a published conference paper a preprint.
  const fields = [...record.children].filter(el => !(el.matches("p") && el.querySelector("a")));
  return normalize([
    ...fields.map(el => el.textContent),
    record.querySelector("h4 a").href,
    collection.querySelector("h3").textContent,
  ].join(" "));
}

const collections = [...document.querySelectorAll("[data-paper-collection]")].map(collection => ({
  collection,
  counter: collection.querySelector(".paper-collection-heading > span"),
  groups: [...collection.querySelectorAll("[data-research-paper-year]")].map(section => ({
    section,
    counter: section.querySelector("summary span"),
    papers: [...section.querySelectorAll(".research-record")].map(record => ({
      record,
      text: paperText(record, collection),
    })),
  })),
}));

// Restore the reader's expanded directions and years after clearing a query.
let expanded;
function filterPapers() {
  const term = normalize(search.value);
  if (term && !expanded) {
    expanded = new Set(document.querySelectorAll("#publications details[open]"));
  }
  let total = 0;
  for (const { collection, counter, groups } of collections) {
    let count = 0;
    for (const group of groups) {
      let matches = 0;
      for (const { record, text } of group.papers) {
        record.hidden = !text.includes(term);
        if (!record.hidden) matches++;
      }
      group.counter.textContent = matches + " 篇";
      group.section.hidden = matches === 0;
      if (expanded) group.section.open = term ? matches > 0 : expanded.has(group.section);
      count += matches;
    }
    counter.textContent = count + " 篇";
    collection.hidden = count === 0;
    if (expanded) collection.open = term ? count > 0 : expanded.has(collection);
    total += count;
  }
  if (!term) expanded = undefined;
  status.textContent = term ? (total ? "找到 " + total + " 篇论文" : "没有匹配的论文") : "";
}
searchTools.hidden = false;
search.addEventListener("input", filterPapers);

function revealPublication(hash) {
  if (!/^#papers?-/.test(hash)) return;
  const target = document.getElementById(hash.slice(1));
  const collection = target?.closest("[data-paper-collection]");
  if (!collection) return;
  if (target.hidden || collection.hidden || (target === collection && expanded)) {
    search.value = "";
    filterPapers();
  }
  collection.open = true;
  const year = target.closest("[data-research-paper-year]");
  if (year) year.open = true;
  return target;
}

for (const link of document.querySelectorAll(".direction-papers a, #publications .topic-links a")) {
  link.addEventListener("click", event => {
    if (!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) revealPublication(link.hash);
  });
}
function followFragment() {
  const target = revealPublication(location.hash);
  if (target) requestAnimationFrame(() => target.scrollIntoView({ block: "start", behavior: "instant" }));
}
window.addEventListener("hashchange", followFragment);
followFragment();
