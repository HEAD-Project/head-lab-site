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

  status.textContent = searching ? (total ? `找到 ${total} 篇论文` : "没有匹配的论文") : "";
  wasSearching = searching;
});
