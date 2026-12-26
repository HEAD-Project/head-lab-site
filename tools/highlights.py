"""Render bilingual research highlights from the public bibliography."""
from html import escape
import json
from pathlib import Path

from catalog import replace_one

WORKS = json.loads(Path(__file__).with_name("highlights.json").read_text(encoding="utf-8"))
ARROW = ('<svg width="19" height="19" viewBox="0 0 20 20" fill="none" stroke="currentColor" '
         'stroke-width="1.7" aria-hidden="true"><path d="M3 17 17 3M5 3h12v12"/></svg>')


def bi(zh, en):
    return f'<span class="hl-zh" lang="zh-CN">{escape(zh)}</span><span class="hl-en" lang="en">{escape(en)}</span>'


def path(w):
    return f'work-{w["slug"]}.html'


def heading(w):
    # Keep technical terms intact at responsive line breaks.
    zh, en = w["title"]
    split = {"safe-learning": "自动驾驶", "corner-cases": "对抗闭环",
             "curve": "跨域", "co-mtp": "车路", "geminus": "场景", "eidg": "驾驶"}
    index = zh.index(split[w["slug"]])
    first, second = escape(zh[:index].rstrip()), escape(zh[index:])
    space = " " if zh[index-1] == " " else ""
    return (f'<span class="hl-zh" lang="zh-CN"><span>{first}</span>{space}<wbr><span>{second}</span></span>'
            f'<span class="hl-en" lang="en">{escape(en)}</span>')


def highlight_rows():
    return [["代表性成果", w["title"][0], path(w), " ".join([w["title"][1], w["short"], *w["question"]])]
            for w in WORKS]


def figure(w, cover=False):
    attrs = 'fetchpriority="high"' if cover else 'loading="lazy" decoding="async"'
    return (f'<img width="720" height="396" {attrs} src="media/highlights/{w["slug"]}.svg" '
            f'alt="{escape(w["caption"][0])}" data-alt-en="{escape(w["caption"][1])}">')


def venue(w, paper):
    stamp = bi("arXiv 预印本", "arXiv preprint") if paper["status"] == "预印本" else escape(w["short"])
    return f'<span class="hl-venue">{stamp} · {paper["year"]}</span>'


def selection(records, home=False):
    cards = []
    for w in WORKS[:3] if home else WORKS:
        p = records[w["paper"]]
        cards.append(f'''          <a class="hl-item" href="{path(w)}">
            <div class="hl-picture" aria-hidden="true">{figure(w)}</div>
            <div class="hl-caption">{venue(w, p)}{ARROW}</div>
            <h3>{heading(w)}</h3>
          </a>''')
    opts = ('class="section hl-section hl-home"' if home else
            'class="section hl-section" data-nav-section')
    target = "research.html#highlights" if home else "#publications"
    label = bi("全部精选", "All highlights") if home else bi("论文目录", "All papers")
    card_list = "\n".join(cards)
    return f'''<!-- highlights -->
    <section id="highlights" {opts} data-bilingual aria-labelledby="hl-heading">
      <div class="frame">
        <div class="section-head"><h2 id="hl-heading">{bi("代表性成果", "Research highlights")}</h2>
          <a class="hl-link" href="{target}">{label}{ARROW}</a>
        </div>
        <div class="hl-list">
{card_list}
        </div>
      </div>
    </section>
    <!-- /highlights -->'''


def detail(w, paper, following):
    title = w["title"]
    methods = "\n".join(
        f'          <li><h3>{bi(*w["steps"][i])}</h3><p>{bi(*w["steps"][i+1])}</p></li>'
        for i in range(0, 6, 2))
    extra = ""
    if "extra" in w:
        url, zh, en = w["extra"]
        extra = f'<a class="hl-link" href="{escape(url)}">{bi(zh, en)}{ARROW}</a>'
    identifier = paper["id"]
    root = f'research.html#direction-{paper["direction_id"]}'
    context = bi(paper["direction"], w["direction"])
    year = str(paper["year"])
    publication = paper["venue"]
    if paper["status"] == "预印本":
        publication = bi("arXiv 预印本", "arXiv preprint") + " · " + year
    elif year not in publication:
        publication = escape(publication) + " · " + year
    else:
        publication = escape(publication)
    return f'''<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#081221">
  <meta name="description" content="{escape(w["question"][0])}">
  <title>{escape(title[0])} · HEAD实验室</title>
  <link rel="stylesheet" href="site.css">
  <link rel="stylesheet" href="highlights.css">
  <script defer src="site.js"></script>
  <script defer src="search.js"></script>
</head>
<body>
  <a class="skip-link" href="#main">跳到正文</a>
  <header class="site-header" data-header></header>
  <main id="main" class="work-page" data-bilingual>
    <section class="work-hero">
      <div class="frame work-split">
        <div class="work-intro">
          <a class="work-back" href="research.html#highlights"><span aria-hidden="true">←</span> {bi("代表性成果", "Research highlights")}</a>
          <div>
            {venue(w, paper)}
            <h1>{heading(w)}</h1>
            <p>{bi(*w["question"])}</p>
          </div>
          <div class="work-actions">
            <a class="work-cta" href="{escape(paper["url"])}">{bi("阅读论文", "Read paper")}{ARROW}</a>
            <a class="hl-link" href="{root}">{context}{ARROW}</a>
          </div>
        </div>
        <figure>
          {figure(w, True)}
          <figcaption>{bi("原理示意 · " + w["caption"][0], "Schematic · " + w["caption"][1])}</figcaption>
        </figure>
      </div>
    </section>
    <section class="frame work-method">
      <h2>{bi("研究方法", "Approach")}</h2>
      <ol>
{methods}
      </ol>
    </section>
    <section class="work-result">
      <div class="frame">
        <h2>{bi("实验与结果", "Evaluation")}</h2>
        <p>{bi(*w["evidence"])}</p>
      </div>
    </section>
    <section class="frame work-paper">
      <p class="eyebrow">{bi("论文信息", "Publication")}</p>
      <h2 lang="en">{escape(paper["title"])}</h2>
      <p lang="en">{escape(", ".join(paper["authors"]))}</p>
      <p>{publication}</p>
      <div class="work-actions">
        <a class="hl-link" href="research.html#{identifier}">{bi("论文目录与引用", "Citation in our archive")}{ARROW}</a>
{("        " + extra) if extra else ""}
      </div>
      <div class="work-next">
        <a href="research.html#highlights">← {bi("全部精选", "All highlights")}</a>
        <a href="{path(following)}">{bi(*following["title"])} →</a>
      </div>
    </section>
  </main>
  <footer class="site-footer"></footer>
</body>
</html>
'''


def render_highlights(pages, catalog):
    records = {p["id"]: p for p in catalog["publications"] if p["display_on_website"]}
    for i, w in enumerate(WORKS):
        pages[path(w)] = detail(w, records[w["paper"]], WORKS[(i + 1) % len(WORKS)])
    for name in ("index.html", "research.html"):
        pages[name] = replace_one(pages[name], r'<!-- highlights -->.*?<!-- /highlights -->',
                                  selection(records, name == "index.html"))
