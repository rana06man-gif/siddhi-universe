// Runs after "vite build". Makes one real page per offer from dist/index.html, so Google can list each one.
// Names, prices and texts are read from index.html: edit them there, never here.
import fs from 'node:fs';
import vm from 'node:vm';

const SITE = 'https://siddhi-universe.com/';
const src = fs.readFileSync('dist/index.html', 'utf8').replace(/\r\n/g, '\n');
const fail = m => { throw new Error('make-pages: ' + m); };
const swap = (t, re, to) => { if (!re.test(t)) fail('not found: ' + re); return t.replace(re, () => to); };
const block = n => (src.match(new RegExp('\\nvar ' + n + ' ?= ?\\{[\\s\\S]*?\\n\\};')) || fail('no ' + n))[0];
const { PRICES, SVC, OFFERS } = vm.runInNewContext(
  ['PRICES', 'SVC', 'OFFERS'].map(block).join('') + ';({PRICES,SVC,OFFERS})');

const attr = s => s.replace(/&(?!\w+;)/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const flag = v => `<script>var SU_PAGE=${JSON.stringify(v)};</script>\n</head>`;

for (const [id, o] of Object.entries(OFFERS)) {
  const s = SVC[o.s], url = SITE + id, title = attr(s.name + ' — Siddhi Universe');
  const desc = attr(`${s.d} $${PRICES[o.s]}, online.`);
  const ld = { '@context': 'https://schema.org', '@type': 'Service', name: s.name, description: s.d, url,
    provider: { '@type': 'Organization', name: 'Siddhi Universe', url: SITE },
    offers: { '@type': 'Offer', price: String(PRICES[o.s]), priceCurrency: 'USD', url } };
  let t = src;
  t = swap(t, /<title>[\s\S]*?<\/title>/, `<title>${title}</title>`);
  t = swap(t, /<meta name="description"[^>]*>/, `<meta name="description" content="${desc}"/>`);
  t = swap(t, /<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${title}"/>`);
  t = swap(t, /<meta property="og:description"[^>]*>/, `<meta property="og:description" content="${desc}"/>`);
  t = swap(t, /<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${url}"/>`);
  t = swap(t, /<meta property="og:url"[^>]*>/, `<meta property="og:url" content="${url}"/>`);
  t = swap(t, /<script type="application\/ld\+json">[\s\S]*?<\/script>/,
    `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`);
  t = swap(t, /<\/head>/, flag(id));
  // The main site's sections are not part of this page. The script needs them only while it starts.
  const a = t.indexOf('<div class="S on" id="S-home">'), b = t.indexOf('<div class="S" id="S-begin">');
  if (a < 0 || b < a) fail('sections not found');
  t = t.slice(0, a) + '<template id="rest">' + t.slice(a, b) + '</template>\n' + t.slice(b);
  t = swap(t, new RegExp(`<div class="S offer" id="S-${id}"></div>`),
    `<div class="S offer on" id="S-${id}"><div class="hero"><h1 class="ht">${o.h}</h1><p class="hs">${o.lead}</p></div>` +
    `<div class="sec"><h2>What you receive</h2><ul class="li"><li>${o.get.join('</li><li>')}</li></ul></div></div>`);
  fs.writeFileSync(`dist/${id}.html`, t);
  console.log('page /' + id);
}
fs.writeFileSync('dist/index.html', swap(src, /<\/head>/, flag('')));
