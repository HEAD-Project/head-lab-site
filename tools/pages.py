"""Emit static navigation and article cards; articles keep their own full text."""
from datetime import date
from html import escape
import json
import re
from lxml import html
from catalog import replace_one
from indexer import text

BASE = "https://head-project.github.io/head-lab-site/"
SITE = "同济大学 HEAD 实验室"
NEWS_TOPICS = {
    "论文与科研": ("research", "科研"),
    "荣誉与奖项": ("awards", "获奖"),
    "会议与交流": ("events", "交流"),
    "团队动态": ("team", "团队"),
}


def canonical(name):
    return BASE if name == "index.html" else BASE + name


def inner(element):
    return escape(element.text or "", quote=False) + "".join(
        html.tostring(child, encoding="unicode") for child in element
    )


def render_news(pages, stories):
    cards, headlines = [], []
    counts = dict.fromkeys(NEWS_TOPICS, 0)
    icon = ('<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" '
            'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'
            '<path d="M5 19 19 5M6 5h13v13"/></svg>')
    for i, item in enumerate(stories):
        path, when = item["page"], item["published"]
        category = escape(item["category"])
        dt = date.fromisoformat(when)
        display = f"{dt.year} 年 {dt.month} 月 {dt.day} 日"
        meta = f'<time datetime="{when}">{display}</time><span>{category}</span>'
        pages[path] = replace_one(pages[path], r'<div class="news-meta"><time.*?</time><span>.*?</span></div>',
                                  f'<div class="news-meta">{meta}</div>')
        detail = html.fromstring(pages[path])
        h1 = detail.xpath('//main//h1')[0]
        title = item.get("card_title", inner(h1))
        summary = item["excerpt"] if "excerpt" in item else inner(detail.xpath('//p[@class="news-intro"]')[0])
        if i < 5:
            attrs = ' aria-hidden="true" inert' if i else ''
            short = item.get("headline", escape(text(h1)))
            headlines.append(f'        <a href="{path}"{attrs}><time datetime="{when}">{when.replace("-", ".")}'
                             f'</time><span>{short}</span></a>')
        loading = 'loading="lazy"' if i else 'fetchpriority="high"'
        position = f' style="{escape(item["position"])}"' if item.get("position") else ""
        picture = (f'<span class="news-image {item["style"]}"><img src="{escape(item["cover"])}" '
                   f'alt="{escape(item["alt"])}" width="{item["width"]}" height="{item["height"]}" '
                   f'{loading} decoding="async"{position}></span>')
        if i == 0:
            # Present the topic in the dateline so the headline can break by clause.
            heading = text(h1)
            topic = re.match(r"^([^|丨｜]{2,6})\s*[|丨｜]\s*", heading)
            if topic:
                heading = heading[topic.end():]
                meta = f'<time datetime="{when}">{display}</time><span>{escape(topic[1].strip())}</span>'
            heading = escape(heading)
            spotlight = f'''<article class="news-spotlight">
          <a href="{path}">
            <div class="news-spotlight-copy">
              <div class="news-meta">{meta}</div>
              <h2>{heading}</h2>
              <p>{summary}</p>
              <span class="news-read">阅读文章{icon}</span>
            </div>
            {picture}
          </a>
        </article>'''
        else:
            # Keep the article heading intact, trim the repeated bulletin prefix on cards.
            title = re.sub(r"^喜报\s*[|丨｜]\s*", "", title)
            topic, _ = NEWS_TOPICS[item["category"]]
            counts[item["category"]] += 1
            solo = ' data-solo' if i == len(stories) - 1 and i % 3 == 1 else ''
            cards.append(f'''          <article class="news-card" data-topic="{topic}"{solo}>
            <a href="{path}">
              {picture}
              <div class="news-card-content"><div class="news-meta">{meta}</div><h3>{title}</h3><p>{summary}</p><span class="news-read">阅读文章</span></div>
            </a>
          </article>''')
    key = '<div class="bulletin-window" id="bulletin-feed">'
    pages["index.html"] = replace_one(pages["index.html"], key + r'.*?</div>',
                                      key + "\n" + "\n".join(headlines) + "\n      </div>")
    news = replace_one(pages["news.html"], r'<article class="news-spotlight">.*?</article>', spotlight)
    options = [("all", "全部", len(cards))]
    options.extend((*NEWS_TOPICS[group], n) for group, n in counts.items() if n)
    buttons = [f'<button type="button" data-topic="{key}" aria-pressed="{str(key == "all").lower()}">'
               f'<span>{title}</span><small>{n}</small></button>' for key, title, n in options]
    news = replace_one(news, r'(<div class="news-topics"[^>]*>).*?</div>',
                       '<div class="news-topics" role="group" aria-label="按主题筛选近期动态" hidden>\n            '
                       + '\n            '.join(buttons) + '\n          </div>')
    key = '<div class="news-card-grid" data-reveal>'
    pages["news.html"] = replace_one(news, key + r'.*?\n      </div>\s*</section>',
                                     key + "\n" + "\n".join(cards) + "\n      </div>\n    </section>")


def metadata(name, source, story):
    doc = html.fromstring(source)
    title = text(doc.xpath('//head/title')[0])
    summary = doc.xpath('//meta[@name="description"]/@content')[0]
    url = canonical(name)
    if story:
        image = story["cover"]
        alt = story["alt"]
    else:
        cover = next(iter(doc.xpath('//main//img')), None)
        image = cover.get("src").split("?")[0] if cover is not None else ""
        alt = cover.get("alt", "") if cover is not None else ""
        if not image or image.endswith(".svg"):
            image, alt = "media/hero.webp", "HEAD 实验室实车试验"
        if name == "team.html":
            image, alt = "media/group-outdoors.webp", "HEAD 实验室成员合影"
    graph = {
        "type": "article" if story else "website", "locale": "zh_CN", "site_name": SITE,
        "title": title, "description": summary, "url": url, "image": BASE + image, "image:alt": alt
    }
    lines = ['  <!-- site-meta -->', f'  <link rel="canonical" href="{url}">',
             '  <link rel="icon" type="image/png" sizes="180x180" href="media/previews/icon.png">',
             '  <link rel="apple-touch-icon" href="media/previews/icon.png">',
             '  <meta name="twitter:card" content="summary_large_image">']
    lines.extend(f'  <meta property="og:{key}" content="{escape(value)}">' for key, value in graph.items())
    if story:
        organization = {"@type": "Organization", "name": SITE, "url": BASE}
        article = {"@context": "https://schema.org", "@type": "NewsArticle",
                   "headline": text(doc.xpath('//main//h1')[0]), "description": summary,
                   "mainEntityOfPage": url, "image": [BASE + image], "datePublished": story["published"],
                   "publisher": organization, "author": organization}
        data = json.dumps(article, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
        lines.extend([f'  <meta property="article:published_time" content="{story["published"]}">',
                      f'  <script type="application/ld+json">{data}</script>'])
    # Redirect old language links before any deferred scripts are queued. WebKit may
    # run those scripts against a partially loaded document after a late redirect.
    lines.append('  <script data-locale-redirect>if(new URLSearchParams(location.search).get("lang")==="en"){'
                 f'const target=new URL("en-{name}",location.href);'
                 'target.search=location.search;target.searchParams.delete("lang");target.hash=location.hash;'
                 'location.replace(target.href)}</script>')
    lines.append('  <!-- /site-meta -->')
    source = re.sub(r'  <!-- site-meta -->.*?  <!-- /site-meta -->\n', '', source, flags=re.S)
    lines[2:2] = [f'  <link rel="alternate" hreflang="zh-CN" href="{url}">',
                  f'  <link rel="alternate" hreflang="en" href="{BASE}en-{name}">']
    # Inline SVG diagrams may also have their own accessible title.
    return source.replace('</title>', '</title>\n' + "\n".join(lines), 1)


def layout(pages, header, footer, stories):
    by_path = {item["page"]: item for item in stories}
    for name, source in pages.items():
        active = "news.html" if name in by_path else name
        token = f'class="nav-link" href="{active}"'
        if header.count(token) != 1:
            raise ValueError(f"Missing active navigation item for {name}")
        nav = header.replace(token, token + ' aria-current="page"')
        source = replace_one(source, r'  <header class="site-header".*?</header>', nav)
        source = replace_one(source, r'  <footer class="site-footer".*?</footer>', footer)
        # Old bookmarks keep their fragment, including publication filters.
        source = source.replace('data-language href="?lang=en"', f'data-language href="en-{name}"')
        source = re.sub(r'  <!-- locale -->.*?  <!-- /locale -->\n', '', source, flags=re.S)
        assets = ['  <!-- locale -->',
                  '  <link rel="stylesheet" href="language.css">']
        if name == "head.html":
            assets.append('  <script defer src="i18n-head.js"></script>')
        if name in by_path:
            assets.append('  <script defer src="i18n-articles.js"></script>')
        assets.extend(['  <script defer src="i18n.js"></script>', '  <script defer src="language.js"></script>', '  <!-- /locale -->'])
        source = source.replace('</head>', "\n".join(assets) + "\n</head>")
        pages[name] = metadata(name, source, by_path.get(name))


def sitemap(pages):
    entries = [f'  <url><loc>{canonical(name)}</loc></url>' for name in sorted(pages)]
    return "\n".join(['<?xml version="1.0" encoding="UTF-8"?>',
                      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">', *entries, '</urlset>', ''])
