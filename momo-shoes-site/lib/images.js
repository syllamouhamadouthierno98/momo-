const fs = require('node:fs/promises');
const path = require('node:path');
const sharp = require('sharp');

// Réglages prudents pour une petite instance : peu de mémoire, un cœur.
sharp.cache(false);
sharp.concurrency(1);

const VARIANTS = new Set(['400.webp', '800.webp', '1200.jpg']);
const MAX_CACHE_BYTES = 48 * 1024 * 1024;
const MAX_ACTIVE = 2;
const cache = new Map();
const pending = new Map();
const queue = [];
let cacheBytes = 0;
let active = 0;

async function limited(task) {
  if (active >= MAX_ACTIVE) await new Promise(resolve => queue.push(resolve));
  else active += 1;
  try { return await task(); }
  finally {
    const next = queue.shift();
    if (next) next(); else active -= 1;
  }
}
function remember(key, bytes) {
  cache.set(key, bytes);
  cacheBytes += bytes.length;
  while (cacheBytes > MAX_CACHE_BYTES) {
    const [oldest, value] = cache.entries().next().value;
    cache.delete(oldest);
    cacheBytes -= value.length;
  }
}
async function resize(source, variant) {
  const width = Number.parseInt(variant, 10);
  const image = sharp(source, { limitInputPixels: 50e6 }).rotate().resize({ width, withoutEnlargement: true });
  return variant.endsWith('.jpg') ? image.flatten({ background: '#fff' }).jpeg({ quality: 80 }).toBuffer() : image.webp({ quality: 78 }).toBuffer();
}
// `load` n'est appelé que si la variante n'est pas déjà en mémoire.
async function variantOf(key, variant, load) {
  const id = `${key}/${variant}`;
  const hit = cache.get(id);
  if (hit) { cache.delete(id); cache.set(id, hit); return hit; }
  if (!pending.has(id)) {
    pending.set(id, limited(async () => {
      const source = await load();
      if (!source) return null;
      const bytes = await resize(source, variant);
      remember(id, bytes);
      return bytes;
    }).finally(() => pending.delete(id)));
  }
  return pending.get(id);
}
async function readStatic(root, imageUrl) {
  const name = /^\/?images\/([\w.-]+)$/.exec(imageUrl)?.[1];
  if (!name) return null;
  return fs.readFile(path.join(root, 'images', path.basename(name))).catch(() => null);
}

module.exports = { VARIANTS, variantOf, readStatic };
