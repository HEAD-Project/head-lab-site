"""Build the public search catalogue from the rendered pages, before deployment."""
import json
from collections import Counter
from urllib.parse import quote
from lxml import html


def text(node):
    return " ".join(node.text_content().split())


def member_rows(source):
    # Only these public directory fields belong in search. Never index the profile.
    data = json.loads(source.split("const adloMembers =", 1)[1].strip().rstrip(";"))
    names = Counter(person["name"] for person in data)
    for person in data:
        name, degree = person["name"], person["degree"]
        suffix = " · " + degree if names[name] > 1 else ""
        status = "已毕业" if person["status"] == "alumni" else ("在组" if degree == "博士后" else "在读")
        location = quote(person.get("profileId", "member-" + name))
        yield ["团队成员", name + suffix, "team.html#" + location, status + " · " + degree]


def search_rows(pages, topics, stories, projects, members, *, extract=text):
    docs = {name: html.fromstring(source) for name, source in pages.items()}
    rows = []
    for category, title, href in topics:
        name, _, fragment = href.partition("#")
        page = docs[name]
        if not fragment:
            content = page.xpath('//meta[@name="description"]/@content')[0]
        else:
            item = page.get_element_by_id(fragment)
            if item.tag in ("h3", "h4"):
                item = item.getparent()
            if item.tag == "section" or fragment in ("members", "engineering", "student-album"):
                fields = item.xpath('(.//h2 | .//h3 | .//p[not(.//a[@href])])[position()<=3]')
            else:
                fields = [item]
            content = " ".join(extract(node) for node in fields)[:680]
            if fragment.startswith("case-"):
                content = text(page.xpath('//*[@aria-controls=$key]', key=fragment)[0]) + " " + content
            if fragment.startswith("album-photo-"):
                content = " ".join(item.xpath('.//img/@alt | ./@aria-label | ./@alt')) + " 照片"
            if fragment == "publications":
                content = text(item.xpath('./p[@class="research-lead"]')[0])
            if name == "team.html" and fragment.startswith("mentor-"):
                content = " ".join(extract(p) for p in item.xpath('./article/div/p'))
            elif name == "team.html":
                content = " ".join(extract(p) for p in item.xpath('.//p[not(.//a)]') if "@" not in text(p))
            if fragment in ("updates", "site-topics", "articles", "other", "history", "members"):
                content = title
        rows.append([category, title, href, " ".join(content.split())])

    for project in projects:
        if "id" in project:
            name = text(html.fragment_fromstring(project["title"], create_parent=True))
            rows.append(["项目支撑", name, "head.html#" + project["id"],
                         (project["group"] + " " + project.get("label", "")).strip()])
    rows.extend(member_rows(members))

    research = docs["research.html"]
    for collection in research.xpath('//*[@data-paper-collection]'):
        subject = text(collection.xpath('./summary/h3')[0])
        count = len(collection.xpath('.//article'))
        rows.append(["论文分类", subject, "research.html#" + collection.get("id"), f"{subject} · {count} 篇"])
        for record in collection.xpath('.//article'):
            link = record.xpath('h4/a')[0]
            fields = [text(p) for p in record.xpath('p[not(a)]')]
            body = " ".join([*fields, subject, link.get("href"), "黄岩军"])
            rows.append(["论文", text(link), "research.html#" + record.get("id"), body])
    for item in research.xpath('//details[@class="direction"]'):
        paragraphs = item.xpath('.//p[not(ancestor::ul[@class="direction-papers"])]')
        rows.append(["研究方向", text(item.xpath('./summary//h4/span[1]')[0]), "research.html#" + item.get("id"),
                     " ".join(map(text, paragraphs))])
    for category, selector in (("专利", "patents"), ("科研项目", "projects")):
        for item in research.get_element_by_id(selector).xpath('.//article[@id]'):
            rows.append([category, text(item.xpath('./h3')[0]), "research.html#" + item.get("id"),
                         " ".join(map(text, item.xpath('./p')))])

    for story in stories:
        detail = docs[story["page"]]
        intro = detail.xpath('//main//p[@class="news-intro"]')
        summary = text(intro[0]) if intro else detail.xpath('//meta[@name="description"]/@content')[0]
        rows.append(["新闻动态", text(detail.xpath('//h1')[0]), story["page"], story["published"] + " " + summary])
    news = docs["news.html"]
    for post in news.xpath('//li[starts-with(@id, "post-")]'):
        rows.append(["历史推送", text(post.xpath('span')[0]).removesuffix("微信原文").strip(),
                     "news.html#" + post.get("id"), post.xpath('time/@datetime')[0]])
    for report in news.xpath('//*[@id="other"]//article'):
        rows.append(["媒体报道", text(report.xpath('h3')[0]), "news.html#" + report.get("id"),
                     " ".join(map(text, report.xpath('./time | ./p')))])
    return rows


def encode(rows):
    return "window.headSearchIndex = " + json.dumps(rows, ensure_ascii=False, separators=(",", ":")) + ";\n"
