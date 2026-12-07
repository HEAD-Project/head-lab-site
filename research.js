const searchTools = document.querySelector("[data-research-search-tools]");
const search = searchTools.querySelector("input");
const status = searchTools.querySelector("[role='status']");
const paperGroups = [...document.querySelectorAll("[data-research-paper-year]")].map(section => ({
  section,
  initiallyOpen: section.open,
  papers: [...section.querySelectorAll(".research-record")].map(record => ({
    record,
    text: [...record.children].map(child => child.textContent).join(" ").toLocaleLowerCase().replace(/\s+/g, " "),
  })),
}));
const paperCollections = [...document.querySelectorAll("[data-paper-collection]")].map(collection => ({
  collection,
  groups: paperGroups.filter(group => collection.contains(group.section)),
}));

searchTools.hidden = false;
let wasSearching = false;
search.addEventListener("input", () => {
  const term = search.value.trim().toLocaleLowerCase().replace(/\s+/g, " ");
  const searching = Boolean(term);
  let total = 0;

  for (const group of paperGroups) {
    let count = 0;
    for (const paper of group.papers) {
      const visible = paper.text.includes(term);
      paper.record.hidden = !visible;
      if (visible) count++;
    }
    group.section.hidden = count === 0;
    if (searching) group.section.open = count > 0;
    else if (wasSearching) group.section.open = group.initiallyOpen;
    total += count;
  }

  for (const { collection, groups } of paperCollections) {
    collection.hidden = groups.every(group => group.section.hidden);
  }

  status.textContent = searching ? (total ? `找到 ${total} 篇论文` : "没有匹配的论文") : "";
  wasSearching = searching;
});

function revealLinkedPaper(hash) {
  if (!hash.startsWith("#paper-")) return;
  const record = document.getElementById(hash.slice(1));
  const group = record?.closest("[data-research-paper-year]");
  if (!group) return;
  if (record.hidden) {
    search.value = "";
    search.dispatchEvent(new Event("input"));
  }
  group.open = true;
}

for (const link of document.querySelectorAll(".direction-papers a[href^='#paper-']")) {
  link.addEventListener("click", () => revealLinkedPaper(link.hash));
}
window.addEventListener("hashchange", () => {
  revealLinkedPaper(window.location.hash);
  if (window.location.hash.startsWith("#paper-")) {
    document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
  }
});
revealLinkedPaper(window.location.hash);
