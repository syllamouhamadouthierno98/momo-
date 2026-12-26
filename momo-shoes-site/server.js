require('dotenv').config();
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const { Pool } = require('pg');
const views = require('./js/views');
const seo = require('./lib/seo');
const images = require('./lib/images');

const required = ['DATABASE_URL', 'ADMIN_PASSWORD', 'SESSION_SECRET'];
const missing = required.filter(key => !process.env[key]);
if (missing.length) {
  console.error(`Configuration manquante : ${missing.join(', ')}. Consultez le fichier README.`);
  process.exit(1);
}
if (process.env.ADMIN_PASSWORD.length < 16 || process.env.SESSION_SECRET.length < 32) {
  console.error('ADMIN_PASSWORD doit contenir au moins 16 caractères et SESSION_SECRET au moins 32.');
  process.exit(1);
}

const app = express();
const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: Number(process.env.DB_POOL_SIZE) || 5 });
const COOKIE = 'momo_admin';
const SESSION_SECONDS = 8 * 60 * 60;
const loginAttempts = new Map();
const productsDir = path.join(__dirname, 'admin');
app.disable('x-powered-by');
app.set('trust proxy', process.env.TRUST_PROXY === '1' ? 1 : false);
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'DENY');
  if (req.secure) res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  if (/^\/(admin|api)(\/|$)/i.test(req.path)) res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  next();
});
app.use((req, res, next) => express.json({ limit: /^\/api\/admin\/products\/\d+\/image$/.test(req.path) ? '4.1mb' : '32kb', strict: true })(req, res, next));
app.use('/api/admin', (req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });

const cookieOptions = { httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production', path: '/api/admin' };
function sign(value) { return crypto.createHmac('sha256', process.env.SESSION_SECRET).update(value).digest('base64url'); }
function isAuthenticated(req) {
  const value = (req.headers.cookie || '').split(';').map(part => part.trim()).find(part => part.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
  if (!value) return false;
  const [expires, nonce, signature, extra] = value.split('.');
  if (extra || !/^\d+$/.test(expires || '') || !nonce || !signature || Number(expires) < Date.now()) return false;
  const expected = Buffer.from(sign(`${expires}.${nonce}`));
  const actual = Buffer.from(signature);
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}
function requireAdmin(req, res, next) {
  if (!isAuthenticated(req)) return res.status(401).json({ error: 'Session expirée. Connectez-vous à nouveau.' });
  next();
}
function sameOriginJson(req, res, next) {
  if (!req.is('application/json')) return res.status(415).json({ error: 'Requête JSON obligatoire.' });
  const origin = req.get('origin');
  const expected = `${req.protocol}://${req.get('host')}`;
  if (origin && origin !== expected) return res.status(403).json({ error: 'Origine refusée.' });
  next();
}
function toPublic(row) {
  const updated = row.updated_at ? new Date(row.updated_at) : null;
  return { id: Number(row.id), n: row.name, b: row.brand, p: row.price_xof, s: row.sizes, c: row.color, cat: row.category, img: row.image_url, d: row.description, published: row.published, imageUploaded: Boolean(row.image_uploaded), v: updated ? updated.getTime().toString(36) : '', updated: updated ? updated.toISOString() : '' };
}
function validateProduct(body) {
  const fields = {
    n: typeof body?.n === 'string' ? body.n.trim() : '',
    b: typeof body?.b === 'string' ? body.b.trim() : '',
    c: typeof body?.c === 'string' ? body.c.trim() : '',
    cat: typeof body?.cat === 'string' ? body.cat.trim() : '',
    img: typeof body?.img === 'string' ? body.img.trim() : '',
    d: typeof body?.d === 'string' ? body.d.trim() : '',
    p: Number(body?.p),
    s: body?.s,
    published: body?.published === undefined ? true : body.published
  };
  const imageOk = fields.img.startsWith('/') || fields.img.startsWith('images/') || /^https:\/\//i.test(fields.img);
  if (!fields.n || fields.n.length > 160) return 'Le nom est obligatoire (160 caractères maximum).';
  if (!fields.b || fields.b.length > 100) return 'La marque est obligatoire (100 caractères maximum).';
  if (!Number.isSafeInteger(fields.p) || fields.p < 1 || fields.p > 100000000) return 'Le prix doit être un montant entier positif en FCFA.';
  if (!Array.isArray(fields.s) || fields.s.length < 1 || fields.s.length > 20 || fields.s.some(size => !Number.isInteger(size) || size < 1 || size > 80)) return 'Saisissez au moins une pointure entière valide.';
  fields.s = [...new Set(fields.s)].sort((a, b) => a - b);
  if (!fields.c || fields.c.length > 100) return 'La couleur est obligatoire (100 caractères maximum).';
  if (!fields.cat || fields.cat.length > 100) return 'La catégorie est obligatoire (100 caractères maximum).';
  if (!imageOk || fields.img.length > 500) return 'L’image doit être un chemin local (images/…) ou une adresse HTTPS.';
  if (fields.d.length > 2000) return 'La description est trop longue (2000 caractères maximum).';
  if (typeof fields.published !== 'boolean') return 'Le statut de publication est invalide.';
  return fields;
}

const adminRoute = (req, res, next) => sameOriginJson(req, res, next);
app.post('/api/admin/login', adminRoute, (req, res) => {
  const ip = req.ip || 'unknown';
  const now = Date.now();
  if (loginAttempts.size >= 5000 && !loginAttempts.has(ip)) {
    for (const [key, value] of loginAttempts) if (value.until <= now) loginAttempts.delete(key);
    if (loginAttempts.size >= 5000) loginAttempts.delete(loginAttempts.keys().next().value);
  }
  const attempt = loginAttempts.get(ip) || { count: 0, until: now + 15 * 60 * 1000 };
  if (attempt.until <= now) { attempt.count = 0; attempt.until = now + 15 * 60 * 1000; }
  if (attempt.count >= 5) return res.status(429).json({ error: 'Trop de tentatives. Réessayez dans quelques minutes.' });
  const supplied = crypto.createHash('sha256').update(String(req.body?.password || '')).digest();
  const expected = crypto.createHash('sha256').update(process.env.ADMIN_PASSWORD).digest();
  if (!crypto.timingSafeEqual(supplied, expected)) {
    attempt.count += 1;
    loginAttempts.set(ip, attempt);
    return res.status(401).json({ error: 'Mot de passe incorrect.' });
  }
  loginAttempts.delete(ip);
  const expires = String(now + SESSION_SECONDS * 1000);
  const nonce = crypto.randomBytes(24).toString('base64url');
  res.cookie(COOKIE, `${expires}.${nonce}.${sign(`${expires}.${nonce}`)}`, { ...cookieOptions, maxAge: SESSION_SECONDS * 1000 });
  res.json({ authenticated: true });
});
app.get('/api/admin/session', (req, res) => res.json({ authenticated: isAuthenticated(req) }));
app.post('/api/admin/logout', adminRoute, (req, res) => {
  res.clearCookie(COOKIE, cookieOptions);
  res.json({ authenticated: false });
});
app.get('/api/admin/products', requireAdmin, async (req, res) => {
  try {
    const { rows } = await pool.query(`SELECT p.*, EXISTS(SELECT 1 FROM product_images i WHERE i.product_id=p.id) AS image_uploaded FROM products p ORDER BY p.id DESC`);
    res.json({ products: rows.map(toPublic) });
  } catch (error) { console.error('Lecture du catalogue admin impossible:', error.code || 'database error'); res.status(500).json({ error: 'Le catalogue est momentanément indisponible.' }); }
});
app.post('/api/admin/products', adminRoute, requireAdmin, async (req, res) => {
  const product = validateProduct(req.body);
  if (typeof product === 'string') return res.status(400).json({ error: product });
  try {
    const { rows: [row] } = await pool.query(
      `INSERT INTO products (name, brand, price_xof, sizes, color, category, image_url, description, published)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [product.n, product.b, product.p, product.s, product.c, product.cat, product.img, product.d, product.published]
    );
    res.status(201).json({ product: toPublic(row) });
  } catch (error) { console.error('Création d’annonce impossible:', error.code || 'database error'); res.status(500).json({ error: 'Impossible d’enregistrer cette annonce.' }); }
});
app.put('/api/admin/products/:id', adminRoute, requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: 'Identifiant invalide.' });
  const product = validateProduct(req.body);
  if (typeof product === 'string') return res.status(400).json({ error: product });
  try {
    if (product.img !== `/api/products/${id}/image`) {
      await pool.query('DELETE FROM product_images WHERE product_id=$1', [id]);
    }
    const { rows: [row] } = await pool.query(
      `UPDATE products SET name=$1, brand=$2, price_xof=$3, sizes=$4, color=$5, category=$6,
       image_url=$7, description=$8, published=$9, updated_at=now() WHERE id=$10
       RETURNING *, EXISTS(SELECT 1 FROM product_images i WHERE i.product_id=products.id) AS image_uploaded`,
      [product.n, product.b, product.p, product.s, product.c, product.cat, product.img, product.d, product.published, id]
    );
    if (!row) return res.status(404).json({ error: 'Annonce introuvable.' });
    res.json({ product: toPublic(row) });
  } catch (error) { console.error('Modification d’annonce impossible:', error.code || 'database error'); res.status(500).json({ error: 'Impossible de modifier cette annonce.' }); }
});
app.delete('/api/admin/products/:id', adminRoute, requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: 'Identifiant invalide.' });
  try {
    const result = await pool.query('DELETE FROM products WHERE id=$1', [id]);
    if (!result.rowCount) return res.status(404).json({ error: 'Annonce introuvable.' });
    res.status(204).end();
  } catch (error) { console.error('Suppression d’annonce impossible:', error.code || 'database error'); res.status(500).json({ error: 'Impossible de supprimer cette annonce.' }); }
});

function decodeUploadedImage(data, mime) {
  if (typeof data !== 'string' || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(data)) return null;
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(mime)) return null;
  const bytes = Buffer.from(data, 'base64');
  if (!bytes.length || bytes.length > 3 * 1024 * 1024 || bytes.toString('base64') !== data) return null;
  const jpeg = mime === 'image/jpeg' && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const png = mime === 'image/png' && bytes.subarray(0, 8).equals(Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]));
  const webp = mime === 'image/webp' && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
  return jpeg || png || webp ? bytes : null;
}
function sendProductImage(res, image) {
  res.setHeader('Content-Type', image.mime_type);
  res.setHeader('Content-Length', image.data.length);
  res.setHeader('Cache-Control', 'private, no-store');
  res.end(image.data);
}
app.put('/api/admin/products/:id/image', adminRoute, requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: 'Identifiant invalide.' });
  const image = decodeUploadedImage(req.body?.data, req.body?.mime);
  if (!image) return res.status(400).json({ error: 'Choisissez une image JPEG, PNG ou WebP valide de 3 Mo maximum.' });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const exists = await client.query('SELECT id FROM products WHERE id=$1', [id]);
    if (!exists.rowCount) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Annonce introuvable.' });
    }
    await client.query(
      `INSERT INTO product_images (product_id, mime_type, data, updated_at) VALUES ($1,$2,$3,now())
       ON CONFLICT (product_id) DO UPDATE SET mime_type=EXCLUDED.mime_type, data=EXCLUDED.data, updated_at=now()`,
      [id, req.body.mime, image]
    );
    const { rows: [row] } = await client.query(
      'UPDATE products SET image_url=$1, updated_at=now() WHERE id=$2 RETURNING *, TRUE AS image_uploaded',
      [`/api/products/${id}/image`, id]
    );
    await client.query('COMMIT');
    res.json({ product: toPublic(row) });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Envoi de photo impossible:', error.code || 'database error');
    res.status(500).json({ error: 'Impossible d’enregistrer cette photo.' });
  } finally { client.release(); }
});
app.get('/api/admin/products/:id/image', requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: 'Identifiant invalide.' });
  try {
    const { rows: [image] } = await pool.query('SELECT mime_type, data FROM product_images WHERE product_id=$1', [id]);
    if (!image) return res.status(404).json({ error: 'Photo introuvable.' });
    sendProductImage(res, image);
  } catch (error) { console.error('Lecture de photo admin impossible:', error.code || 'database error'); res.status(500).json({ error: 'Impossible de lire cette photo.' }); }
});
app.get('/api/products/:id/image', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: 'Identifiant invalide.' });
  try {
    const { rows: [image] } = await pool.query(
      'SELECT i.mime_type, i.data FROM product_images i JOIN products p ON p.id=i.product_id WHERE i.product_id=$1 AND p.published=TRUE',
      [id]
    );
    if (!image) return res.status(404).json({ error: 'Photo introuvable.' });
    sendProductImage(res, image);
  } catch (error) { console.error('Lecture de photo publique impossible:', error.code || 'database error'); res.status(500).json({ error: 'Impossible de lire cette photo.' }); }
});

app.get('/api/products', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM products WHERE published = TRUE ORDER BY id');
    res.setHeader('Cache-Control', 'no-store');
    res.json({ products: rows.map(toPublic) });
  } catch (error) { console.error('Lecture du catalogue public impossible:', error.code || 'database error'); res.status(503).json({ error: 'Le catalogue est momentanément indisponible.' }); }
});

// Photos redimensionnées et mises en cache, pour les annonces publiées uniquement.
app.get('/media/:id/:variant', async (req, res) => {
  const id = Number(req.params.id);
  const { variant } = req.params;
  if (!Number.isSafeInteger(id) || id < 1 || !images.VARIANTS.has(variant)) return res.status(404).send('Photo introuvable.');
  try {
    const { rows: [row] } = await pool.query('SELECT image_url, updated_at FROM products WHERE id=$1 AND published=TRUE', [id]);
    if (!row) return res.status(404).send('Photo introuvable.');
    const version = new Date(row.updated_at).getTime().toString(36);
    const bytes = await images.variantOf(`${id}-${version}`, variant, async () => {
      const uploaded = /^\/?api\/products\/(\d+)\/image$/.exec(row.image_url);
      if (!uploaded) return images.readStatic(__dirname, row.image_url);
      if (Number(uploaded[1]) !== id) return null;
      const { rows: [image] } = await pool.query('SELECT data FROM product_images WHERE product_id=$1', [id]);
      return image?.data;
    });
    if (!bytes) return res.status(404).send('Photo introuvable.');
    res.setHeader('Cache-Control', req.query.v === version ? 'public, max-age=31536000, immutable' : 'public, max-age=300');
    res.type(variant.endsWith('.jpg') ? 'image/jpeg' : 'image/webp').send(bytes);
  } catch (error) { console.error('Photo optimisée impossible:', error.code || 'image error'); res.status(500).send('Photo indisponible.'); }
});

const layout = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const assetHash = crypto.createHash('sha256');
for (const file of ['css/style.css', 'js/views.js', 'js/main.js']) assetHash.update(fs.readFileSync(path.join(__dirname, file)));
const assetVersion = assetHash.digest('hex').slice(0, 10);
function sendPage(res, status, meta, main) {
  const html = layout
    .replace(/__V__/g, assetVersion)
    .replace('<!--head-->', () => seo.renderHead(meta))
    .replace('<!--main-->', () => main)
    .replace('<!--pay-->', () => views.payTiles())
    .replace(`<a href="${meta.path}" data-nav>`, match => match.replace('data-nav', 'class="on" aria-current="page"'))
    .replace(/ data-nav/g, '');
  res.status(status).setHeader('Cache-Control', 'no-cache');
  res.type('html').send(html);
}
const notFound = res => sendPage(res, 404, seo.meta.introuvable(), views.pages.introuvable());
const unavailable = res => { res.setHeader('Retry-After', '120'); sendPage(res, 503, seo.meta.indisponible(), views.pages.indisponible()); };
// Fournit le catalogue publié au gestionnaire, ou répond 503 (jamais une page vide indexable).
const withCatalogue = handler => async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM products WHERE published = TRUE ORDER BY id');
    handler(req, res, rows.map(toPublic));
  } catch (error) { console.error('Page indisponible:', error.code || error.message); unavailable(res); }
};
for (const [route, name] of [['/', 'accueil'], ['/boutique', 'boutique'], ['/collections', 'collections']]) {
  app.get(route, withCatalogue((req, res, P) => sendPage(res, 200, seo.meta[name](P), views.pages[name](P))));
}
for (const [route, name] of [['/a-propos', 'apropos'], ['/contact', 'contact'], ['/commande', 'commande']]) {
  app.get(route, (req, res) => sendPage(res, 200, seo.meta[name](), views.pages[name]()));
}
app.get('/collections/:slug', withCatalogue((req, res, P) => {
  const category = views.categories(P).find(c => c.slug === req.params.slug);
  if (!category) return notFound(res);
  sendPage(res, 200, seo.meta.collection(P, category), views.pages.collection(P, category));
}));
app.get('/produit/:slug', withCatalogue((req, res, P) => {
  const id = Number(/^(\d+)(?:-|$)/.exec(req.params.slug)?.[1]);
  const product = P.find(p => p.id === id);
  if (!product) return notFound(res);
  if (req.path !== views.productPath(product)) return res.redirect(301, views.productPath(product));
  const canonical = seo.canonicalProducts(P).byId.get(product.id);
  sendPage(res, 200, seo.productMeta(product, canonical), views.pages.produit(P, product, seo.suggestionsFor(P, product)));
}));
app.get('/index.html', (req, res) => res.redirect(301, '/'));
app.get('/sitemap.xml', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM products WHERE published = TRUE ORDER BY id');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.type('application/xml').send(seo.sitemap(rows.map(toPublic)));
  } catch (error) { console.error('Sitemap indisponible:', error.code || 'database error'); res.setHeader('Retry-After', '120'); res.status(503).send('Sitemap momentanément indisponible.'); }
});
for (const file of ['robots.txt', 'google9ca65ecc480a5d30.html']) app.get(`/${file}`, (req, res) => res.sendFile(path.join(__dirname, file)));
for (const dir of ['css', 'js', 'images']) app.use(`/${dir}`, express.static(path.join(__dirname, dir), {
  fallthrough: false,
  maxAge: '1d',
  setHeaders: res => { if (res.req.query.v === assetVersion) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable'); }
}));
app.use('/admin', express.static(productsDir, { index: 'index.html', fallthrough: false, maxAge: 0 }));
app.use('/api', (req, res) => res.status(404).json({ error: 'Route API introuvable.' }));
app.use((req, res, next) => (req.method === 'GET' || req.method === 'HEAD') ? notFound(res) : next());
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.status === 404) return res.status(404).send('Page introuvable.');
  if (error instanceof SyntaxError && 'body' in error) return res.status(400).json({ error: 'Format JSON invalide.' });
  console.error('Requête refusée:', error.status || 'server error');
  res.status(error.status || 500).send('Une erreur est survenue.');
});

module.exports = { app, pool };

const port = Number(process.env.PORT) || 3000;
if (require.main === module) pool.query('SELECT 1').then(() => {
  app.listen(port, () => console.log(`Momo Shoes écoute sur le port ${port}.`));
}).catch(error => {
  console.error(`Connexion PostgreSQL impossible (${error.code || 'erreur réseau'}). Vérifiez DATABASE_URL.`);
  process.exit(1);
});
