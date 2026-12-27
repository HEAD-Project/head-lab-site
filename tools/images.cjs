// Regenerate the website's responsive previews. Source diagrams remain full resolution.
const sharp = require('sharp');
const fs = require('node:fs');
const path = require('node:path');
const media = path.resolve(__dirname, '../media');
const out = path.join(media, 'previews');
fs.mkdirSync(out, {recursive: true});

// librsvg may silently omit WebP image layers embedded in SVG files. Decode those
// layers before rendering, leaving the original diagrams and photos unchanged.
async function readSource(file) {
  const src = path.join(media, file);
  if (!file.endsWith('.svg')) return src;
  let svg = fs.readFileSync(src, 'utf8');
  for (const [uri, data] of svg.matchAll(/data:image\/webp;base64,([A-Za-z0-9+/=]+)/g)) {
    const png = await sharp(Buffer.from(data, 'base64')).png().toBuffer();
    svg = svg.replace(uri, 'data:image/png;base64,' + png.toString('base64'));
  }
  return Buffer.from(svg);
}

async function build() {
  const originals = {
    architecture: 'platform/ui-20261220/architecture.svg',
    education: 'training-organized-model.png',
    research: 'head-research-learning-framework.png',
    team: 'group-outdoors.webp',
    'class-photo': 'group-teachers-day.jpg',
    forum: 'news/2026-saic-driving-evolution-3220fa3affe5.png'
  };
  for (const [name, file] of Object.entries(originals)) {
    const src = await readSource(file);
    const format = file.endsWith('.webp') || file.endsWith('.jpg') || name === 'forum'
      ? {quality: 88, effort: 6, smartSubsample: true}
      : {lossless: true, effort: 6};
    for (const width of [288, 640]) {
      const dest = path.join(out, name + '-' + width + '.webp');
      const info = await sharp(src).resize({width, withoutEnlargement:true})
        .webp(format).toFile(dest);
      if (name === 'architecture' && !(await sharp(dest).stats()).isOpaque) {
        throw new Error('Missing diagram background in ' + dest);
      }
      console.log(path.basename(dest), info.width, info.height, info.size);
      if (width === 288 && info.size > 75000) throw new Error('Preview exceeds budget: ' + file);
    }
  }
  await sharp(path.join(media, 'head-logo.png')).resize(180,180,{fit:'contain',background:'#0b2033'})
    .png().toFile(path.join(out,'icon.png'));
}
build().catch(error=>{console.error(error);process.exitCode=1});
