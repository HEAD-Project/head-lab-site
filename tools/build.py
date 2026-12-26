"""Generate the static HEAD site, or verify it without changing the working tree."""
import argparse
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import re
from urllib.parse import urlsplit, unquote
from lxml import html

from english import dictionary, english_page, english_rows, untranslated
from catalog import render_catalog, render_member_directions, render_projects
from indexer import search_rows, encode
from pages import BASE, render_news, layout, sitemap

ROOT = Path(__file__).resolve().parents[1]


def read(path):
    return (ROOT / path).read_text(encoding="utf-8-sig")


def data(name):
    return json.loads(read("tools/" + name + ".json"))


def fingerprint(source):
    return sha256(source.encode("utf-8")).hexdigest()[:10]


def verify(pages, rows, english, stories, catalog):
    errors, links, ids = [], [], {}
    for page, source in pages.items():
        doc = html.fromstring(source)
        if page.startswith("en-"):
            labels = doc.xpath('//header//a[@class="nav-link"][@href="en-team.html"]/text()')
            if labels != ["Team"]:
                errors.append(f"{page}: the team navigation label must be Team")
        elements = doc.xpath('//*[@id]/@id')
        ids[page] = set(elements)
        for key, count in Counter(elements).items():
            if count > 1:
                errors.append(f"{page}: duplicate #{key}")
        for xpath in ('//h1', '//head/title', '//link[@rel="canonical"]', '//header//a[@aria-current="page"]'):
            if len(doc.xpath(xpath)) != 1:
                errors.append(f"{page}: expected exactly one {xpath}")
        for url in doc.xpath('//@href | //@src | //@poster | //@data-poster | //@data-figure-source | //@data-figure-en | //@data-src | //@data-gallery-href | //meta[@property="og:image"]/@content'):
            links.append((page, url))
        for candidates in doc.xpath('//@srcset'):
            links.extend((page, entry.strip().split()[0]) for entry in candidates.split(","))
        if doc.xpath("//img[not(@alt)]"):
            errors.append(f"{page}: missing image alt")
        if page.startswith("en-"):
            if doc.get("lang") != "en" or doc.xpath('//meta[@property="og:locale"]/@content') != ["en_US"]:
                errors.append(f"{page}: incorrect language metadata")
            if doc.xpath('//link[@rel="canonical"]/@href') != [BASE + page]:
                errors.append(f"{page}: incorrect English canonical URL")
            for href in doc.xpath('//body//a[not(@data-language)]/@href | //@data-gallery-href'):
                if re.match(r"^[\w-]+\.html", href) and not href.startswith("en-"):
                    errors.append(f"{page}: language lost at {href}")
        if page.removeprefix("en-").startswith("news-"):
            info = json.loads(doc.xpath('//script[@type="application/ld+json"]')[0].text)
            if info["datePublished"] != doc.xpath("//main//time/@datetime")[0]:
                errors.append(f"{page}: inconsistent date")
    if {s["page"] for s in stories} != {name for name in pages if name.startswith("news-")}:
        errors.append("tools/news.json and article files differ")
    if len({r[2] for r in rows}) != len(rows):
        errors.append("Duplicate search destination")
    # Check against the source directory independently of the generated URLs.
    people = json.loads(read("members.js").split("const adloMembers =", 1)[1].strip().rstrip(";"))
    profiles = {person.get("profileId", "member-" + person["name"]) for person in people}
    if len(profiles) != len(people) or len(people) != sum(row[0] == "团队成员" for row in rows):
        errors.append("Duplicate or missing member destinations")
    ids["team.html"].update(profiles)
    ids["en-team.html"].update(profiles)
    for name in (n for n in pages if not n.startswith("en-")):
        if ids[name] != ids['en-' + name]:
            errors.append(f"{name}: English and Chinese anchors differ")
    for (category, _, href, _), (en_category, en_title, _, en_body) in zip(rows, english):
        if category == "团队成员" and not re.fullmatch(
                r"(Current student|Current researcher|Alumni) · (Master’s|PhD|Postdoctoral researcher)", en_body):
            errors.append("Unexpected English member search fields")
        if category not in ("团队成员", "论文") and any(untranslated(v) for v in (en_category, en_title, en_body)):
            errors.append(f"Untranslated English search entry at {href}")
        if re.search(r"\b[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}\b|(?<!\d)1[3-9]\d{9}(?!\d)", en_title + " " + en_body):
            errors.append("Unexpected contact fields in English index")
        links.append(("search-index-en.js", "en-" + href))
    for category, title, href, body in rows:
        if category == "团队成员":
            if not re.fullmatch(r"(?:在读|在组|已毕业) · (?:硕士|博士|博士后)", body):
                errors.append("Unexpected member search fields")
        if re.search(r"\b[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}\b|(?<!\d)1[3-9]\d{9}(?!\d)", title + " " + body):
            errors.append(f"Check contact fields at {href}")
        links.append(("search-index.js", href))
    prefix = BASE
    for page, url in links:
        link = urlsplit(url.removeprefix(prefix))
        if link.scheme or link.netloc:
            continue
        name = unquote(link.path) or page
        fragment = unquote(link.fragment)
        if name not in pages and not (ROOT / name).is_file():
            errors.append(f"{page}: missing {name}")
        elif fragment and name in ids and fragment not in ids[name]:
            errors.append(f"{page}: unknown {name}#{fragment}")
    counts = Counter(r[0] for r in rows)
    if counts["论文"] != sum(bool(p["display_on_website"]) for p in catalog["publications"]):
        errors.append("Publication count mismatch")
    for href in html.fromstring(read("404.html")).xpath('//a/@href'):
        url = urlsplit(href)
        name = url.path.removeprefix(urlsplit(BASE).path) or "index.html"
        if name not in ids or (url.fragment and url.fragment not in ids[name]):
            errors.append(f"404.html: missing {href}")
    if errors:
        raise ValueError("\n".join(sorted(set(errors))))
    print(f'{len(pages)} pages, {len(rows)} search entries, {counts["论文"]} papers, '
          f'{counts["论文分类"]} directions, {len(stories)} news articles, {len(set(links))} references checked.')


def build():
    pages = {file.name: read(file.name) for file in sorted(ROOT.glob("*.html")) if file.name != "404.html" and not file.name.startswith("en-")}
    catalog = json.loads(read("publications.json"))
    projects = data("projects")
    stories = sorted(data("news"), key=lambda x: x["published"], reverse=True)
    pages["research.html"] = render_catalog(pages["research.html"], catalog, data("representative"))
    render_projects(pages, projects)
    render_news(pages, stories)
    layout(pages, read("tools/header.html").rstrip(), read("tools/footer.html").rstrip(), stories)
    rows = search_rows(pages, data("topics"), stories, projects, read("members.js"))
    words = dictionary(read)
    translated = {name: english_page(name, source, words) for name, source in pages.items()}
    english = list(english_rows(translated, data("topics"), stories, projects, read("members.js"), words))
    if [row[2] for row in rows] != [row[2] for row in english]:
        raise ValueError("English and Chinese search destinations differ")
    pages.update({"en-" + name: source for name, source in translated.items()})
    for prefix in ("", "en-"):
        pages[prefix + "team.html"] = render_member_directions(
            pages[prefix + "team.html"], pages[prefix + "research.html"], prefix)
    indexes = {"search-index.js": encode(rows), "search-index-en.js": encode(english)}
    search = re.sub(r'search-index(?:-en)?\.js(?:\?v=[a-f0-9]+)?',
                    lambda m: m[0].split("?")[0]+"?v="+fingerprint(indexes[m[0].split("?")[0]]), read("search.js"))

    def version(match):
        name = match[2]
        content = search if name == "search.js" else read(name)
        return match[1] + name + "?v=" + fingerprint(content) + '"'

    for name, source in pages.items():
        pages[name] = re.sub(r'((?:href|src)=")([\w-]+\.(?:css|js))(?:\?v=[\w.-]+)?"', version, source)
    verify(pages, rows, english, stories, catalog)
    return {**pages, **indexes, "search.js": search, "sitemap.xml": sitemap(pages)}


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true", help="Fail if any generated file is outdated")
    check = parser.parse_args().check
    changes = []
    for path, value in build().items():
        file = ROOT / path
        if not file.exists() or read(path) != value:
            changes.append(path)
            if not check:
                file.write_text(value, encoding="utf-8", newline="\n")
    if check and changes:
        raise SystemExit("Run python tools/build.py to update: " + ", ".join(changes))
    print("Updated " + ", ".join(changes) if changes else "All generated files are current.")
