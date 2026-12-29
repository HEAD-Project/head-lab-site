"""Generate shareable English HTML and an independent index from the same source pages."""
from datetime import date
from pathlib import Path
import json
import re

from lxml import html

from indexer import text, search_rows
from pages import BASE

HAN = re.compile(r'[\u3400-\u9fff]')
# Keep original titles when the issuer has not supplied a verifiable English name.
ORIGINAL_NAMES = re.compile('|'.join(map(re.escape, sorted(
    json.loads(Path(__file__).with_name('original-names.json').read_text(encoding='utf-8')),
    key=len, reverse=True))))


def untranslated(value):
    return HAN.search(ORIGINAL_NAMES.sub('', value))


ATTRS = ('data-label', 'placeholder', 'title', 'aria-label', 'data-image-view',
         'data-gallery-slide', 'alt', 'aria-roledescription')
MONTHS = 'January February March April May June July August September October November December'.split()
COVERS = {
    'index': ('HEAD Lab · Tongji University', 'At Tongji University, HEAD Lab studies how intelligent systems learn, recognize their limits and improve over time. Meet the team and explore our work in autonomous driving and AI.'),
    'team': ('Team · HEAD Lab', 'Meet our faculty and team members at Tongji University and explore opportunities for graduate study, postdoctoral research and industry collaboration.'),
    'head': ('HEAD Platform · HEAD Lab', 'Learn how HEAD helps intelligent systems improve their own performance through modeling, simulation, evaluation, diagnosis and optimization.'),
    'research': ('Research · HEAD Lab', 'Explore our research at Tongji University, including publications, patents, funded projects, academic talks and collaborations.'),
    'training': ('Education · HEAD Lab', 'Learn how students at HEAD Lab progress from running their first experiments to leading projects and mentoring other researchers.'),
    'news': ('News · HEAD Lab', 'Research highlights, awards, academic events and team news from HEAD Lab at Tongji University.'),
}
FIGURES = {
    'media/platform/ui-20261220/architecture.svg': 'architecture',
    'media/head-vehicle-hardware.webp': 'vehicle-hardware',
    'media/teaching/car.png': 'car',
    'media/history/fpga.jpg': 'fpga',
    'media/history/testbed.jpg': 'testbed',
}


def dictionary(read):
    entries = {}
    for filename in ('i18n.js', 'i18n-head.js', 'i18n-articles.js'):
        source = read(filename)
        entries.update(json.loads(source[source.index('{'):source.rindex('}')+1]))
    return entries


def phrase(key, words):
    if key in words:
        return words[key]
    if not HAN.search(key):
        return key
    if key.endswith('章节') and key[:-2] in words:
        return words[key[:-2]] + ' sections'
    for start, label in [('放大查看', 'Enlarge image'), ('了解详情：', 'Learn more')]:
        if key.startswith(start):
            subject = key[len(start):].strip()
            detail = words.get(subject) or words.get(subject.removesuffix('照片'))
            return label + (' · ' + detail if detail else '')
    total = re.fullmatch(r'全部 (\d+) 篇', key)
    if total:
        return f'All {total[1]} papers' if total[1] != '1' else 'View paper'
    m = re.match(r'^(\d+) 位毕业生现为', key)
    if m:
        if m[1] == '1':
            return 'One of our graduates is now a postdoc in the lab. '
        return m[1] + ' of our graduates are now postdocs in the lab. '
    key = re.sub(r'^(\d+) (?:位|篇|项|条)$', r'\1', key)
    key = re.sub(r'(\d{4}) 年 (\d{1,2}) 月(?: (\d+) 日)?',
                 lambda m: ((m[3]+' ') if m[3] else '') + MONTHS[int(m[2])-1][:3]+' '+m[1], key)
    key = re.sub(r'(\d{4}) 年(?=$| ·)', r'\1', key)
    key = key.replace("黄岩军", "Yanjun Huang")
    key = re.sub(r'第 (\S+) 卷', r'vol. \1', key)
    key = re.sub(r'第 (\S+) 期', r'no. \1', key)
    for source, target in [('出版元数据年份', 'Publication year'), ('论文集出版于', 'Proceedings published in'),
                           ('综述', 'Review'), ('数据论文', 'Data paper'), ('（论文集章节）', ' (chapter)'),
                           ('年份据 Crossref', 'Year from Crossref'), ('在线发表', 'Online'),
                           ('中国图象图形学报', 'Journal of Image and Graphics'),
                           ('会议论文', 'Conference paper'), ('期刊论文', 'Journal article'),
                           ('技术论文', 'Technical paper'), ('预印本', 'Preprint'),
                           ('国家级金奖', 'National gold'), ('国家级铜奖', 'National bronze'),
                           ('国家级一等奖', 'National first prize'), ('国家级二等奖', 'National second prize'),
                           ('银奖', 'Silver'), ('一等奖', 'First prize')]:
        key = key.replace(source, target)
    return key


def translate(node, words):
    """Use whole labels before fragments, preserving controls, diagrams, and the original paper titles."""
    if not isinstance(node.tag, str) or node.tag in ('script', 'style', 'template', 'textarea'):
        return
    classes = node.get('class', '').split()
    if 'data-language' in node.attrib:
        node.attrib.update({'href': node.get('href'), 'aria-label':'简体中文', 'lang':'zh-CN', 'hreflang':'zh-CN'})
        node.text = '中文'
        node.attrib.pop('hidden', None)
        return
    if 'research-record' in classes and node.get('id','').startswith('paper-'):
        # Citation generation must use the published metadata, including Chinese venue names.
        for p in node.xpath('./p[not(a)]'):
            if p == node.xpath('./p')[1]:
                continue
            original = text(p)
            if HAN.search(original):
                p.set('data-citation-source', original)
                translate(p, words)
        for link in node.xpath('./p/a'):
            translate(link, words)
        return
    for attr in ATTRS:
        val = node.get(attr, '')
        if HAN.search(val):
            node.set(attr, phrase(' '.join(val.split()), words))
    if node.get('aria-label') == 'Enlarge image' and node.get('data-image-view'):
        node.set('aria-label', 'Enlarge image · ' + node.get('data-image-view'))
    if 'data-figure-en' in node.attrib:
        node.set('href' if node.tag == 'a' else 'src', node.get('data-figure-en'))
    if node.tag in ('img', 'a'):
        attr = 'href' if node.tag == 'a' else 'src'
        media = FIGURES.get(node.get(attr, '').split('?')[0])
        if media:
            node.set(attr, f'media/figures/{media}-en.svg')
    if node.tag == 'source' and 'media/previews/architecture-' in node.get('srcset',''):
        node.set('srcset','media/figures/architecture-small-en.svg')
        node.attrib.pop('sizes',None)
    if node.tag == 'a' and re.match(r'^[\w-]+\.html(?:#|$|\?)',node.get('href','')):
        node.set('href','en-'+node.get('href'))
    if 'data-gallery-href' in node.attrib:
        node.set('data-gallery-href', 'en-' + node.get('data-gallery-href'))
    if node.tag == 'time' and re.fullmatch(r'\d{4}-\d\d-\d\d', node.get('datetime','')):
        when = date.fromisoformat(node.get('datetime'))
        month = MONTHS[when.month-1]
        if not node.xpath('ancestor::article[contains(@class,"news-article")] | ancestor::*[contains(@class,"news-article-head")]'):
            month = month[:3]
        node.text = f'{when.day} {month} {when.year}'
        return
    if node.get('id') == 'paper-source':
        nums = re.search(r'的 (\d+) 篇论文，其中 (\d+) 篇正式出版、(\d+) 篇为预印本', text(node))
        if not nums:
            raise ValueError('Check publication counts in the English catalog introduction')
        node.text = f'This collection covers {nums[1]} papers from 2020 onward, based on Professor Yanjun Huang’s '
        node[0].tail = (f' profile. It includes {nums[2]} published papers and {nums[3]} preprints. '
                        'We list each paper under its primary research area and use Crossref to fill in missing publication years.')
        return
    if node.tag in ('p','h1','h2','h3','h4','h5','h6','dt','dd','li','blockquote','figcaption','span','strong','td','a') and len(node):
        key = text(node)
        if key in words and HAN.search(key) and not node.xpath('.//a|.//button|.//input|.//select|.//textarea|.//img|.//*[@id]|.//*[@*[starts-with(name(), "data-")]]|.//*[@aria-hidden and not(self::svg)]'):
            for child in list(node):
                if child.tag != 'svg':
                    node.remove(child)
            if len(node):
                node.text = None
                node[0].tail = words[key]
            else:
                node.text = words[key]
            return

    def translate_text(s):
        if not s or not s.strip():
            return s
        key = ' '.join(s.split())
        return s.replace(s.strip(), phrase(key, words))
    node.text = translate_text(node.text)
    for child in node:
        translate(child, words)
        child.tail = translate_text(child.tail)


def english_page(name, source, words):
    if name == "team.html":
        source = source.replace('  <script defer src="site.js',
            '  <link rel="stylesheet" href="members-en.css">\n'
            '  <script defer src="members-en.js"></script>\n  <script defer src="site.js')
    doc = html.fromstring(source)
    doc.set('lang','en')
    doc.xpath('//*[@data-language]')[0].set('href',name)
    translate(doc.find('body'), words)
    # The same metric label occurs mid-sentence and as a stand-alone heading.
    for heading in doc.xpath('//div[@class="case-copy"]//dt | //div[@class="case-copy"]/h5'):
        if heading.text:
            heading.text = heading.text[:1].upper() + heading.text[1:]
        elif len(heading) and heading[-1].tail:
            label = heading[-1].tail
            heading[-1].tail = label[:1].upper() + label[1:]
    # Award titles use separate lines on desktop but read as a single phrase on phones.
    for br in doc.xpath('//div[@class="award-featured"]//h4/span/following-sibling::wbr'):
        br.getprevious().tail = ' '
    for node in doc.xpath('//main//*[not(*) and normalize-space()]'):
        value = (node.text or '').strip()
        prefix, separator, original = value.partition(' · ')
        if ORIGINAL_NAMES.fullmatch(value):
            node.set('lang', 'zh-CN')
        elif separator and node.tag in ('dt', 'h3', 'p') and ORIGINAL_NAMES.fullmatch(original):
            node.text = prefix + separator
            label = html.Element('span', lang='zh-CN', **{'class':'original-title'})
            label.text = original
            node.append(label)
    for node in doc.xpath('//*[@id="admissions"]/descendant::h2[1]'):
        node.text = 'Admissions and collaboration'
    for label in doc.xpath('//*[@class="research-theme-separator"]'):
        label.tail = ' ' + (label.tail or '').lstrip()
        label.text = ' ·'
    for name_tag in doc.xpath('//*[@id="wechat"]/h3'):
        name_tag.set('lang', 'zh-CN')
    for milestone in doc.xpath('//p[@class="phase-milestone"][time and strong]'):
        period = milestone.find('time')
        year, month = period.get('datetime').split('-')
        period.text = f'{MONTHS[int(month)-1][:3]} {year}'
        period.tail = ' · '
        milestone.find('strong').tail = ' released'
    # Each faculty list has one label separator followed by one per topic boundary.
    for card in doc.xpath('//*[@class="pi-card"]'):
        label, *separators = card.xpath('.//*[@class="pi-prose"]')
        label.text = ': '
        for node in separators:
            node.text = ', '
        if separators:
            separators[-1].text = ', and ' if len(separators) > 1 else ' and '
        for topic in card.xpath('.//*[@class="pi-topic"]'):
            if topic.text and not topic.text[:2].isupper():
                topic.text = topic.text[:1].lower() + topic.text[1:]
    slug = name.removesuffix('.html')
    data = {el.get('property'):el for el in doc.xpath('//meta[starts-with(@property,"og:")]')}
    if slug in COVERS:
        title, summary = COVERS[slug]
    else:
        title = text(doc.xpath('//main//h1')[0]) + ' · HEAD Lab'
        summary = phrase(doc.xpath('//meta[@name="description"]/@content')[0], words)
    alt = phrase(data['og:image:alt'].get('content'), words) or title.split(' · HEAD Lab')[0]
    if any(untranslated(v) for v in (title,summary,alt)):
        raise ValueError('Missing English sharing text: '+name)
    url = BASE+'en-'+name
    doc.find('head/title').text = title
    doc.xpath('//meta[@name="description"]')[0].set('content',summary)
    doc.xpath('//link[@rel="canonical"]')[0].set('href',url)
    for tag, value in {'title':title,'description':summary,'image:alt':alt,'url':url,
                       'locale':'en_US','site_name':'HEAD Lab · Tongji University'}.items():
        data['og:'+tag].set('content',value)
    for ld in doc.xpath('//script[@type="application/ld+json"]'):
        info = json.loads(ld.text)
        info.update(headline=text(doc.xpath('//main//h1')[0]),description=summary,mainEntityOfPage=url,inLanguage='en')
        for field in ('author','publisher'):
            info[field].update(name='HEAD Lab · Tongji University',url=BASE+'en-index.html')
        ld.text = json.dumps(info, ensure_ascii=False, separators=(',',':')).replace('<','\\u003c')
    for tag in doc.xpath('//script[@data-locale-redirect]'):
        tag.drop_tree()
    result = html.tostring(doc, encoding='unicode',doctype='<!doctype html>')
    result = re.sub(r'</(?:wbr|source|track)>', '', result)
    return '\n'.join(line.rstrip() for line in result.split('\n')).rstrip()+'\n'


def excerpt(node):
    # Word boundaries between neighbouring labels, controls and descriptions matter in English.
    chunks = [part.strip() for part in node.itertext() if part.strip()]
    return re.sub(r'\s+([,.;:!?])', r'\1', ' '.join(chunks))


def english_rows(pages, topics, stories, projects, members, words):
    """Extract English text, never snippets from a concatenated Chinese search record."""
    rows = search_rows(pages, topics, stories, projects, members, extract=excerpt)
    for category, title, href, body in rows:
        if category == '团队成员':
            status, degree = body.split(' · ')
            status = {'在读':'Current student','在组':'Current researcher','已毕业':'Alumni'}[status]
            role = {'硕士':'Master’s','博士':'PhD','博士后':'Postdoctoral researcher'}[degree]
            title = title.split(' · ')[0] + (' · '+role if ' · ' in title else '')
            body = status+' · '+role
        elif category == '项目支撑':
            body = ' · '.join(phrase(part,words) for part in body.split(' '))
        elif category == '论文分类':
            body = re.sub(r'\b(\d+) 篇', lambda m: m[1] + (' paper' if m[1]=='1' else ' papers'), body)
        elif category == '论文':
            body = body.removesuffix(' 黄岩军')
        elif category == '历史推送':
            title = title.removesuffix('Read on WeChat').strip()
        else:
            body = phrase(body, words).replace(' 照片',' photo')
        if category != '团队成员':
            title = phrase(title, words)
        if href == 'news.html#wechat':
            body = 'Follow HEAD Lab on WeChat for research updates and news.'
        if href.startswith('training.html#voice-') and '”' in body:
            body = body.split('”', 1)[0] + '”'
        yield [phrase(category, words), title, href, body]
