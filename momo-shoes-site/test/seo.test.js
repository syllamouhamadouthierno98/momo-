process.env.DATABASE_URL = 'postgresql://test';
process.env.ADMIN_PASSWORD = 'test-only-0123456789';
process.env.SESSION_SECRET = 'test-only-0123456789-0123456789-abc';
process.env.SITE_URL = 'https://momo-shoes.com';
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const sharp = require('sharp');
const { app, pool } = require('../server');
const seed = require('../data/initial-products.json');

const row = (p, extra) => ({ id: String(p.id), name: p.n, brand: p.b, price_xof: p.p, sizes: p.s, color: p.c, category: p.cat, image_url: p.img, description: p.d, published: true, updated_at: new Date('2026-12-20T10:00:00Z'), ...extra });
const nike = id => row({ id, n: 'Nike reactx', b: 'NIKE', p: 32000, s: [40, 45], c: 'White', cat: 'reactx', img: `/api/products/${id}/image`, d: '' });
let rows, down, server, base, photo;

before(async () => {
  photo = await sharp({ create: { width: 1600, height: 1000, channels: 3, background: 'red' } }).png().toBuffer();
  pool.query = async (sql, params = []) => {
    if (down) throw Object.assign(new Error('down'), { code: 'ECONNREFUSED' });
    if (/FROM product_images/.test(sql)) return { rows: [{ data: photo, mime_type: 'image/png' }] };
    const visible = rows.filter(r => r.published);
    return { rows: /id=\$1/.test(sql) ? visible.filter(r => Number(r.id) === params[0]) : visible };
  };
  server = app.listen(0);
  base = `http://localhost:${server.address().port}`;
});
after(() => server.close());
beforeEach(() => {
  down = false;
  rows = [...seed.map(p => row(p)), { ...nike(17), image_url: 'images/produit-1.webp' }, nike(18), nike(19),
    row({ id: 60, n: 'Secret <script>', b: 'X', p: 1000, s: [40], c: 'Noir', cat: 'Caché', img: 'images/produit-1.webp', d: '' }, { published: false })];
});
const get = async (path, options) => { const res = await fetch(base + path, { redirect: 'manual', ...options }); return { res, status: res.status, body: await res.text() }; };
const pick = (html, regex) => regex.exec(html)?.[1];
const graph = html => JSON.parse(pick(html, /<script type="application\/ld\+json">([\s\S]*?)<\/script>/))['@graph'];
const sitemapPaths = async () => [...(await get('/sitemap.xml')).body.matchAll(/<loc>https:\/\/momo-shoes\.com([^<]*)<\/loc>/g)].map(m => m[1]);

test('chaque URL du sitemap est indexable, avec métadonnées uniques et canonical exacte', async () => {
  const paths = await sitemapPaths();
  assert.ok(paths.length > 15);
  const titles = new Set(), descriptions = new Set();
  for (const path of paths) {
    const { status, body, res } = await get(path);
    assert.equal(status, 200, path);
    assert.equal(res.headers.get('x-robots-tag'), null);
    assert.equal(pick(body, /<link rel="canonical" href="([^"]+)"/), `https://momo-shoes.com${path}`);
    assert.match(body, /<meta name="robots" content="index, follow/);
    assert.equal(body.match(/<h1[ >]/g).length, 1, `h1 ${path}`);
    const title = pick(body, /<title>([^<]+)</), description = pick(body, /<meta name="description" content="([^"]+)"/);
    assert.ok(title.length <= 90 && !titles.has(title), `title ${path}: ${title}`);
    assert.ok(description.length >= 70 && !descriptions.has(description), `description ${path}`);
    titles.add(title); descriptions.add(description);
    assert.ok(graph(body).length);
    assert.doesNotMatch(body, /<!--(head|main|pay)-->|__V__|undefined|data-nav/);
  }
});

test('images décrites et liens internes valides', async () => {
  const links = new Set(), sources = new Set();
  for (const path of await sitemapPaths()) {
    const { body } = await get(path);
    for (const tag of body.match(/<img[^>]*>/g)) { assert.match(tag, /alt="[^"]+"/, tag); sources.add(pick(tag, /src="([^"]+)"/)); }
    for (const m of body.matchAll(/href="(\/[^"]*)"/g)) links.add(m[1]);
    assert.doesNotMatch(body, /href="#/);
  }
  for (const link of [...links, ...sources]) assert.ok([200, 301].includes((await get(link)).status), link);
});

test('données structurées du produit et de la boutique', async () => {
  const { body } = await get('/produit/3-nike-air-force-1-low-gta-vi-white-fire-pink-blanc-rose');
  const nodes = graph(body), product = nodes.find(n => n['@type'] === 'Product'), store = nodes.find(n => n['@type'] === 'ShoeStore');
  assert.equal(product.offers.price, 45000);
  assert.equal(product.offers.priceCurrency, 'XOF');
  assert.equal(product.brand.name, 'Nike');
  assert.equal(product.offers.seller['@id'], store['@id']);
  assert.equal(store.address.addressLocality, 'Dakar');
  assert.equal(nodes.find(n => n['@type'] === 'BreadcrumbList').itemListElement.length, 4);
  assert.match(body, /45\s000 FCFA/);
});

test('les fiches en double pointent vers une seule canonical, avec sa propre photo', async () => {
  const paths = (await sitemapPaths()).filter(p => p.includes('nike-reactx'));
  assert.deepEqual(paths, ['/produit/18-nike-reactx-white']);
  const { status, body } = await get('/produit/19-nike-reactx-white');
  assert.equal(status, 200);
  assert.match(body, /rel="canonical" href="https:\/\/momo-shoes\.com\/produit\/18-nike-reactx-white"/);
});

test('mêmes numéros de téléphone sur toutes les pages et dans les données structurées', async () => {
  for (const path of ['/', '/contact', '/a-propos']) {
    const { body } = await get(path);
    assert.deepEqual([...new Set([...body.matchAll(/tel:(\+\d+)/g)].map(m => m[1]))], ['+221768802071', '+221786600410'], path);
    assert.equal(graph(body).find(n => n['@type'] === 'ShoeStore').telephone, '+221768802071');
  }
});

test('hiérarchie des titres sans niveau sauté', async () => {
  for (const path of await sitemapPaths()) {
    const levels = [...(await get(path)).body.matchAll(/<h([1-6])/g)].map(m => Number(m[1]));
    assert.equal(levels[0], 1, path);
    levels.forEach((level, i) => assert.ok(i === 0 || level <= levels[i - 1] + 1, path));
  }
});

test('redirections et 404', async () => {
  const { status, res } = await get('/produit/4');
  assert.equal(status, 301);
  assert.equal(res.headers.get('location'), '/produit/4-birkenstock-boston-vert-kaki');
  assert.equal((await get('/index.html')).res.headers.get('location'), '/');
  for (const path of ['/produit/60', '/produit/999', '/produit/abc', '/collections/cache', '/nimporte', '/media/60/400.webp', '/media/1/5000.webp', '/server.js', '/lib/seo.js']) assert.equal((await get(path)).status, 404, path);
  assert.match((await get('/nimporte')).body, /noindex/);
});

test('administration, API et commande hors index', async () => {
  for (const path of ['/admin/', '/admin/admin.js', '/api/products', '/api/admin/session']) assert.match((await get(path)).res.headers.get('x-robots-tag'), /noindex/, path);
  assert.match((await get('/admin/')).body, /name="robots" content="noindex,nofollow"/);
  assert.match((await get('/commande')).body, /name="robots" content="noindex/);
  assert.equal((await get('/api/admin/products')).status, 401);
  const map = (await get('/sitemap.xml')).body;
  assert.doesNotMatch(map, /admin|commande|\/api\/|secret/i);
  const robots = (await get('/robots.txt')).body;
  assert.match(robots, /Sitemap: https:\/\/momo-shoes\.com\/sitemap\.xml/);
  assert.doesNotMatch(robots, /Disallow: \/\s*$/m);
});

test('photos optimisées et cache', async () => {
  const src = pick((await get('/produit/18-nike-reactx-white')).body, /src="(\/media\/18\/800[^"]+)"/);
  const res = await fetch(base + src), bytes = Buffer.from(await res.arrayBuffer());
  assert.equal(res.headers.get('content-type'), 'image/webp');
  assert.match(res.headers.get('cache-control'), /immutable/);
  assert.equal((await sharp(bytes).metadata()).width, 800);
  assert.doesNotMatch((await fetch(`${base}/media/18/800.webp?v=ancien`)).headers.get('cache-control'), /immutable/);
  assert.equal((await fetch(`${base}/media/1/1200.jpg`)).headers.get('content-type'), 'image/jpeg');
});

test('contenu échappé', async () => {
  rows.push(row({ id: 70, n: 'A</script><img onerror=x>', b: 'B"', p: 5000, s: [40], c: 'Noir', cat: 'Sneakers', img: 'images/produit-1.webp', d: '$& </script>' }));
  const { res } = await get('/produit/70');
  const { body } = await get(res.headers.get('location'));
  assert.doesNotMatch(body, /<img onerror/);
  assert.equal(graph(body)[0].description, '$& </script>');
});

test('catalogue vide ou base indisponible', async () => {
  rows = [];
  for (const path of ['/', '/boutique', '/collections', '/sitemap.xml']) assert.equal((await get(path)).status, 200, path);
  down = true;
  for (const path of ['/', '/boutique', '/sitemap.xml']) { const { status, res } = await get(path); assert.equal(status, 503); assert.ok(res.headers.get('retry-after')); }
  assert.equal((await get('/contact')).status, 200);
});
