"""Render the research archive and project lists. No runtime data fetches."""
from collections import defaultdict
from html import escape
from itertools import groupby
import re
from lxml import html


def replace_one(source, pattern, result):
    value, n = re.subn(pattern, lambda _: result, source, flags=re.S)
    if n != 1:
        raise ValueError(f"Expected one {pattern!r}, found {n}")
    return value


def label(value):
    return escape(str(value), quote=False)


def article(p, extras):
    pid = p["id"]
    lang = "zh-CN" if re.search(r"[\u4e00-\u9fff]", p["title"]) else "en"
    fields = [str(p["year"]), p["type"], p["venue"]]
    for key, unit in (("volume", "卷"), ("issue", "期")):
        if p[key]:
            fields.append(f'第 {p[key]} {unit}')
    if p["pages"]:
        fields.append(str(p["pages"]))
    info = []
    if p["metadata_year"] and str(p["year"]) != str(p["metadata_year"]):
        info.append(f'论文集出版于 {p["metadata_year"]} 年' if "论文集章节" in p["type"]
                    else f'出版元数据年份 {p["metadata_year"]}')
    if not p["scholar_year"] and "Crossref" in p["notes"]:
        info.append("年份据 Crossref")
    if p["doi"]:
        info.append("DOI " + p["doi"])
    first = re.search(r"在线首发(\d{4}-\d{2}-\d{2})", p["notes"])
    if first:
        info.append("在线发表 " + first[1])
    paragraphs = [" · ".join(fields), ", ".join(p["authors"])]
    if info:
        paragraphs.append(" · ".join(info))
    if p["relationship"] in ("相关延伸", "关联较弱"):
        paragraphs.append("相关研究 · " + p["classification_reason"])
    result = [
        f'            <article class="research-record" id="{pid}">',
        f'              <h4><a lang="{lang}" href="{escape(p["url"])}">{label(p["title"])}</a></h4>',
    ]
    for i, line in enumerate(paragraphs):
        content = label(line)
        if not i and p["status"] == "预印本":
            content = content.replace(" · 预印本 · ", ' · <span class="paper-status">预印本</span> · ', 1)
        result.append(f'              <p>{content}</p>')
    for link in extras.get(pid, []):
        result.append(f'              <p><a href="{escape(link["url"])}">{label(link["title"])}</a></p>')
    return [*result, "            </article>"]


def render_catalog(source, data, featured):
    papers = [p for p in data["publications"] if p["display_on_website"]]
    records = {p["id"]: p for p in papers}
    by_direction = defaultdict(list)
    for p in papers:
        if not re.fullmatch(r"paper-[a-z0-9-]+", p["id"]) or not p["url"].startswith("https://"):
            raise ValueError(f'Invalid publication ID or URL: {p["id"]}')
        by_direction[p["direction_id"]].append(p)
    directions = {d["id"]: d["title"] for d in data["directions"]}
    if len(papers) != len(records) or set(by_direction) != set(directions):
        raise ValueError("Duplicate paper ID or inconsistent directions")
    count = len(papers)
    preprints = sum(p["status"] == "预印本" for p in papers)
    published = sum(p["status"] == "正式出版" for p in papers)
    if preprints + published != count:
        raise ValueError("Unrecognized publication status")
    source = replace_one(source, r'的 \d+ 篇论文，其中 \d+ 篇正式出版、\d+ 篇为预印本',
                         f'的 {count} 篇论文，其中 {published} 篇正式出版、{preprints} 篇为预印本')
    links = ['        <nav class="topic-links" aria-label="论文分类">',
             '          <strong>研究方向</strong>',
             f'          <a href="#publications" data-direction="">全部论文<span>{count}</span></a>']
    links.extend(f'          <a href="#papers-{key}" data-direction="{key}">{label(title)}'
                 f'<span>{len(by_direction[key])}</span></a>' for key, title in directions.items())
    links.append('        </nav>')
    source = replace_one(source, r'        <nav class="topic-links" aria-label="论文分类">.*?</nav>', "\n".join(links))
    lines = ['<!-- publication-list -->']
    for key, title in directions.items():
        papers = sorted(by_direction[key], key=lambda p: (-int(p["year"]), p["status"] == "预印本"))
        links = [
            '<div class="direction-paper-heading"><h5>相关论文</h5>'
            f'<a class="direction-all" href="#papers-{key}">全部 {len(papers)} 篇</a></div>',
            '                  <ul class="direction-papers">'
        ]
        for ref in featured["selected"][key]:
            pid = ref["id"]
            paper = records[pid]
            links.append(f'                    <li><a lang="en" href="#{pid}">{label(paper["title"])}</a>'
                         f'<time datetime="{paper["year"]}">{paper["year"]}</time>'
                         f'<p>{label(ref["summary"])}</p></li>')
        links.append('                  </ul>')
        token = f'id="direction-{key}"'
        start = source.index(token)
        end = source.index('</details>', start)
        block = replace_one(source[start:end],
            r'(?:<h5>相关论文</h5>|<div class="direction-paper-heading">.*?</div>)\s*<ul class="direction-papers">.*?</ul>',
            '\n'.join(links))
        source = source[:start] + block + source[end:]
        lines.extend([
            f'      <details class="research-catalog" id="papers-{key}" data-paper-collection open>',
            f'        <summary class="paper-collection-heading"><h3>{label(title)}</h3><span>{len(papers)} 篇</span>'
            '<span class="direction-toggle" aria-hidden="true"></span></summary>'
        ])
        for i, (year, group) in enumerate(groupby(papers, lambda p: int(p["year"]))):
            group = list(group)
            opened = " open" if i == 0 else ""
            lines.extend([
                f'        <details class="research-group" data-research-paper-year{opened}>',
                f'          <summary><strong>{year} 年</strong><span>{len(group)} 篇</span></summary>',
                '          <div class="research-records">'
            ])
            for p in group:
                lines.extend(article(p, featured["additional_links"]))
            lines.extend(['          </div>', '        </details>'])
        lines.append('      </details>')
    lines.append('<!-- /publication-list -->')
    return replace_one(source, r'<!-- publication-list -->.*?<!-- /publication-list -->', "\n".join(lines))


def render_member_directions(team, research, prefix):
    """Reverse only explicit team links, using the localized research headings."""
    page = html.fromstring(research)
    links = ['<template id="member-directions">']
    for direction in page.xpath('//details[@class="direction"]'):
        members = dict.fromkeys(
            href.split("#", 1)[1] for href in direction.xpath('.//dl[@class="direction-topics"]//a/@href')
            if href.startswith(prefix + 'team.html#member-'))
        if members:
            title = direction.xpath('./summary//span[@class="direction-title"]')[0].text_content()
            links.append(f'    <a href="{prefix}research.html#{escape(direction.get("id"))}" '
                         f'data-members="{escape(" ".join(members))}">{label(title)}</a>')
    links.append('  </template>')
    return replace_one(team, r'<template id="member-directions">.*?</template>', "\n".join(links))


def render_projects(pages, projects):
    lines = ['<dl class="head-project-list">']
    groups, academic = defaultdict(list), []
    for p in projects:
        if "group" in p:
            groups[p["group"]].append(p)
        if "research" in p:
            academic.append(p)
    for group, items in groups.items():
        lines.extend(['          <div>', f'            <dt>{label(group)}</dt>'])
        lines.append('            <dd class="grant-titles">' if 'label' in items[0] else '            <dd>')
        for item in items:
            content = item["title"]
            if "label" in item:
                content = f'<strong>{label(item["label"])}</strong><span>{content}</span>'
            lines.append(f'              <p id="{item["id"]}">{content}</p>')
        lines.extend(['            </dd>', '          </div>'])
    lines.append('        </dl>')
    pages["head.html"] = replace_one(pages["head.html"], r'<dl class="head-project-list">.*?</dl>', "\n".join(lines))
    # Parse each recorded year span once so its text and chart always agree.
    periods = []
    for item in academic:
        term = item["research"]["term"]
        years = re.fullmatch(r"(\d{4})\s*[–—-]\s*(\d{4})\s*年", term)
        if not years or years[1] > years[2]:
            raise ValueError(f"Invalid project period: {term}")
        periods.append((int(years[1]), int(years[2]), item))
    first = min(start for start, _, _ in periods)
    last = max(end for _, end, _ in periods)
    axis = "".join(f"<span>{y}</span>" for y in range(first, last + 1))
    chart = [f'        <div class="project-chart" style="--years:{last - first + 1}">',
             '          <div class="project-axis" aria-hidden="true"><span>项目名称与资助计划</span>'
             f'<div class="project-scale">{axis}</div></div>']
    for start, end, item in sorted(periods, key=lambda p: (-p[1], -p[0])):
        data = item["research"]
        title = html.fragment_fromstring(item["title"], create_parent=True).text_content()
        chart.append(f'          <article class="research-record" id="{data["id"]}">'
                     f'<h3>{label(title)}</h3><p>{label(data["program"])}</p>'
                     f'<p class="project-term">{label(data["term"])}</p>'
                     f'<div class="project-scale" aria-hidden="true">'
                     f'<span style="grid-column:{start - first + 1} / span {end - start + 1}"></span></div></article>')
    chart.append("        </div>")
    pages["research.html"] = replace_one(pages["research.html"],
        r'<!-- project-list -->.*?<!-- /project-list -->',
        "\n".join(["<!-- project-list -->", *chart, "<!-- /project-list -->"]))
    pages["research.html"] = render_totals(pages["research.html"])


def render_totals(source):
    """Use the generated records, including the current project's year spans."""
    doc = html.fromstring(source)
    stats = (
        ("research", "研究方向", ".//details[@class='direction']", "个"),
        ("publications", "学术论文", ".//article[@id]", "篇"),
        ("patents", "公开专利记录", ".//article[@id]", "项"),
        ("projects", "代表性项目", ".//article[@id]", "项"),
    )
    links = []
    for key, title, selector, unit in stats:
        count = len(doc.get_element_by_id(key).xpath(selector))
        links.append(f'            <a href="#{key}" aria-label="{title} {count} {unit}">'
                     f'<strong>{count:02d}</strong><span>{title}</span></a>')
    return replace_one(source, r'<!-- publication-totals -->.*?<!-- /publication-totals -->',
                       "\n".join(["<!-- publication-totals -->", *links, "<!-- /publication-totals -->"]))
