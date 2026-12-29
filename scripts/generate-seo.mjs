import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const DIST = join(ROOT, 'dist');
const SITE_ORIGIN = 'https://bible-3d-map.wbluddy.workers.dev';

function escapeHtml(raw) {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function injectMeta(template, { title, description, canonical }) {
  const safeTitle = escapeHtml(title);
  const safeDesc = escapeHtml(description);
  const safeUrl = escapeHtml(canonical);

  let html = template.replace(
    /<title>[\s\S]*?<\/title>/i,
    `<title>${safeTitle}</title>`,
  );
  html = html.replace(
    /<meta\s+name="description"[\s\S]*?\/>/i,
    `<meta name="description" content="${safeDesc}" />`,
  );
  html = html.replace(
    /<meta\s+property="og:title"[\s\S]*?\/>/i,
    `<meta property="og:title" content="${safeTitle}" />`,
  );
  html = html.replace(
    /<meta\s+property="og:description"[\s\S]*?\/>/i,
    `<meta property="og:description" content="${safeDesc}" />`,
  );
  html = html.replace(
    /<meta\s+property="og:url"[\s\S]*?\/>/i,
    `<meta property="og:url" content="${safeUrl}" />`,
  );

  const canonicalTag = `    <link rel="canonical" href="${safeUrl}" />\n`;
  if (!/<link\s+rel="canonical"/i.test(html)) {
    html = html.replace('</head>', `${canonicalTag}  </head>`);
  }
  return html;
}

const template = readFileSync(join(DIST, 'index.html'), 'utf8');

const placeFiles = [
  'src/data/places/israel-core.json',
  'src/data/places/roman-empire.json',
  'src/data/places/exodus-mesopotamia.json',
];
const allPlaces = placeFiles.flatMap((rel) =>
  JSON.parse(readFileSync(join(ROOT, rel), 'utf8')),
);
const tours = JSON.parse(
  readFileSync(join(ROOT, 'src/data/journeys/tours.json'), 'utf8'),
);

const urls = [`${SITE_ORIGIN}/`];

for (const place of allPlaces) {
  if (place.reviewStatus === 'draft') continue;
  const dir = join(DIST, 'place', place.id);
  mkdirSync(dir, { recursive: true });
  const canonical = `${SITE_ORIGIN}/place/${place.id}`;
  const title = `${place.nameKo} (${place.nameEn}) — 성경 3D 아틀라스`;
  const desc = place.youthInsight || place.summary;
  writeFileSync(
    join(dir, 'index.html'),
    injectMeta(template, { title, description: desc, canonical }),
    'utf8',
  );
  urls.push(canonical);
}

for (const tour of tours) {
  const dir = join(DIST, 'journey', tour.id);
  mkdirSync(dir, { recursive: true });
  const canonical = `${SITE_ORIGIN}/journey/${tour.id}`;
  const title = `${tour.titleKo} — 성경 3D 아틀라스 여정`;
  const desc = tour.subtitle;
  writeFileSync(
    join(dir, 'index.html'),
    injectMeta(template, { title, description: desc, canonical }),
    'utf8',
  );
  urls.push(canonical);
}

const sitemap = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...urls.map((u) => `  <url><loc>${escapeHtml(u)}</loc></url>`),
  '</urlset>',
  '',
].join('\n');
writeFileSync(join(DIST, 'sitemap.xml'), sitemap, 'utf8');

const robots = `User-agent: *\nAllow: /\nSitemap: ${SITE_ORIGIN}/sitemap.xml\n`;
writeFileSync(join(DIST, 'robots.txt'), robots, 'utf8');

console.log(
  `SEO static generation complete: ${allPlaces.filter((p) => p.reviewStatus !== 'draft').length} place pages, ${tours.length} journey pages, sitemap.xml, robots.txt.`,
);
