const { esc, fm, slugify, label, productPath, categoryPath, sizeText, img, categories } = require('../js/views');

const SITE = (process.env.SITE_URL || 'https://momo-shoes.com').replace(/\/+$/, '');
const BRAND = 'Momo Shoes';
const absolute = url => /^https?:\/\//i.test(url) ? url : `${SITE}${url}`;
const clip = (text, max) => {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length <= max ? clean : `${clean.slice(0, max - 1).replace(/\s+\S*$/, '')}…`;
};
const titled = text => text.length > 50 ? clip(text, 65) : `${text} | ${BRAND}`;

const store = {
  '@type': 'ShoeStore',
  '@id': `${SITE}/#boutique`,
  name: BRAND,
  url: `${SITE}/`,
  logo: `${SITE}/images/logo.png`,
  image: `${SITE}/images/logo.png`,
  description: 'Boutique de sneakers et de sandales au rond-point Colobane, à Dakar.',
  telephone: '+221768802071',
  address: { '@type': 'PostalAddress', streetAddress: 'Rond-point Colobane, en face de la pharmacie Touba Mbacké', addressLocality: 'Dakar', addressCountry: 'SN' },
  openingHoursSpecification: { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], opens: '09:00', closes: '20:00' },
  currenciesAccepted: 'XOF',
  paymentAccepted: 'Wave, Orange Money, PayPal',
  sameAs: ['https://www.snapchat.com/add/momo-shoes221']
};
const website = { '@type': 'WebSite', '@id': `${SITE}/#site`, url: `${SITE}/`, name: BRAND, inLanguage: 'fr', publisher: { '@id': store['@id'] } };
const breadcrumb = trail => ({
  '@type': 'BreadcrumbList',
  itemListElement: trail.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: absolute(c.path) }))
});
const itemList = products => ({
  '@type': 'ItemList',
  itemListElement: products.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: absolute(productPath(p)) }))
});

// Le catalogue contient des fiches identiques (une par photo). Google ne doit en indexer
// qu'une : la première qui possède sa propre photo.
function canonicalProducts(products) {
  const groups = new Map();
  const seenImages = new Set();
  for (const p of products) {
    const key = [p.n, p.b, p.c, p.cat].map(slugify).join('|') + `|${p.s.join(',')}`;
    const ownImage = !seenImages.has(p.img);
    seenImages.add(p.img);
    const current = groups.get(key);
    if (!current) groups.set(key, { main: p, ownImage, ids: [p.id] });
    else {
      current.ids.push(p.id);
      if (ownImage && !current.ownImage) Object.assign(current, { main: p, ownImage });
    }
  }
  const byId = new Map();
  for (const group of groups.values()) for (const id of group.ids) byId.set(id, group.main);
  return { byId, list: [...groups.values()].map(group => group.main) };
}
function suggestionsFor(products, product) {
  const { byId, list } = canonicalProducts(products);
  const others = list.filter(p => p.id !== byId.get(product.id).id);
  const same = p => slugify(p.cat) === slugify(product.cat);
  return [...others.filter(same), ...others.filter(p => !same(p))].slice(0, 4);
}

function productMeta(p, canonical) {
  const path = productPath(canonical);
  const name = label(p);
  const trail = [{ name: 'Accueil', path: '/' }, { name: 'Boutique', path: '/boutique' }, { name: p.cat, path: categoryPath(p) }, { name: p.n, path }];
  return {
    title: titled(name),
    description: clip(`${clip(name, 70)} à ${fm(p.p)} chez Momo Shoes. ${sizeText(p)}. Livraison à Dakar en moins de 24h, commande sur WhatsApp.`, 175),
    path,
    type: 'product',
    image: img(p, 1200, 'jpg'),
    imageAlt: name,
    schema: [{
      '@type': 'Product',
      '@id': `${absolute(path)}#produit`,
      name,
      url: absolute(path),
      image: [absolute(img(p, 1200, 'jpg'))],
      description: p.d || `${name}, à retrouver chez Momo Shoes à Dakar.`,
      sku: String(p.id),
      brand: { '@type': 'Brand', name: p.b },
      color: p.c,
      category: p.cat,
      offers: { '@type': 'Offer', url: absolute(path), price: p.p, priceCurrency: 'XOF', availability: 'https://schema.org/InStock', seller: { '@id': store['@id'] } }
    }, store, breadcrumb(trail)]
  };
}
const meta = {
  accueil: () => ({ title: 'Momo Shoes – Sneakers et sandales à Dakar', description: 'Boutique de sneakers et sandales à Dakar, au rond-point Colobane. Livraison à Dakar en moins de 24h, commande simple sur WhatsApp.', path: '/', schema: [website, store] }),
  boutique: P => ({ title: 'Boutique de chaussures à Dakar | Momo Shoes', description: 'Toutes nos sneakers, sandales et mules : prix en FCFA, pointures et couleurs disponibles. Livraison à Dakar en moins de 24h.', path: '/boutique', schema: [breadcrumb([{ name: 'Accueil', path: '/' }, { name: 'Boutique', path: '/boutique' }]), itemList(canonicalProducts(P).list)] }),
  collections: () => ({ title: 'Collections de sneakers et sandales | Momo Shoes', description: 'Parcourez les collections Momo Shoes à Dakar : sneakers, sandales, mules et modèles recherchés, avec livraison en moins de 24h.', path: '/collections', schema: [breadcrumb([{ name: 'Accueil', path: '/' }, { name: 'Collections', path: '/collections' }])] }),
  collection: (P, c) => ({ title: titled(`${c.name} à Dakar : prix et pointures`), description: clip(`Collection ${c.name} chez Momo Shoes à Dakar, à partir de ${fm(Math.min(...c.products.map(p => p.p)))}. Livraison à Dakar en moins de 24h, commande sur WhatsApp.`, 175), path: c.path, image: img(c.products[0], 1200, 'jpg'), imageAlt: `Collection ${c.name}`, schema: [breadcrumb([{ name: 'Accueil', path: '/' }, { name: 'Collections', path: '/collections' }, { name: c.name, path: c.path }]), itemList(canonicalProducts(c.products).list)] }),
  apropos: () => ({ title: 'À propos de Momo Shoes, boutique à Colobane, Dakar', description: 'Momo Shoes, née d’une passion pour la sneaker culture, sélectionne des chaussures recherchées au rond-point Colobane, à Dakar.', path: '/a-propos', schema: [store, breadcrumb([{ name: 'Accueil', path: '/' }, { name: 'À propos', path: '/a-propos' }])] }),
  contact: () => ({ title: 'Contact et adresse à Dakar | Momo Shoes', description: 'Momo Shoes, rond-point Colobane, en face de la pharmacie Touba Mbacké à Dakar. Ouvert tous les jours de 9h à 20h. Téléphone et WhatsApp.', path: '/contact', schema: [store, breadcrumb([{ name: 'Accueil', path: '/' }, { name: 'Contact', path: '/contact' }])] }),
  commande: () => ({ title: 'Commande | Momo Shoes', noindex: true }),
  introuvable: () => ({ title: 'Page introuvable | Momo Shoes', noindex: true }),
  indisponible: () => ({ title: 'Boutique momentanément indisponible | Momo Shoes', noindex: true })
};

function renderHead(m) {
  if (m.noindex) return `<title>${esc(m.title)}</title>\n<meta name="robots" content="noindex, follow">`;
  const image = absolute(m.image || '/images/logo.png');
  const og = { 'og:type': m.type || 'website', 'og:site_name': BRAND, 'og:locale': 'fr_SN', 'og:title': m.title, 'og:description': m.description, 'og:url': absolute(m.path), 'og:image': image, 'og:image:alt': m.imageAlt || BRAND };
  const json = JSON.stringify({ '@context': 'https://schema.org', '@graph': m.schema }).replace(/</g, '\\u003c');
  return [
    `<title>${esc(m.title)}</title>`,
    `<meta name="description" content="${esc(m.description)}">`,
    '<meta name="robots" content="index, follow, max-image-preview:large">',
    `<link rel="canonical" href="${esc(absolute(m.path))}">`,
    ...Object.entries(og).map(([key, value]) => `<meta property="${key}" content="${esc(value)}">`),
    `<meta name="twitter:card" content="${m.image ? 'summary_large_image' : 'summary'}">`,
    `<script type="application/ld+json">${json}</script>`
  ].join('\n');
}

function sitemap(products) {
  const newest = list => list.map(p => p.updated).filter(Boolean).sort().pop();
  const { list } = canonicalProducts(products);
  const entries = [
    { path: '/', updated: newest(products) },
    { path: '/boutique', updated: newest(products) },
    { path: '/collections', updated: newest(products) },
    ...categories(products).map(c => ({ path: c.path, updated: newest(c.products) })),
    ...list.map(p => ({ path: productPath(p), updated: p.updated, image: absolute(img(p, 1200, 'jpg')) })),
    { path: '/a-propos' },
    { path: '/contact' }
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${entries.map(e => `  <url><loc>${esc(absolute(e.path))}</loc>${e.updated ? `<lastmod>${e.updated}</lastmod>` : ''}${e.image ? `<image:image><image:loc>${esc(e.image)}</image:loc></image:image>` : ''}</url>`).join('\n')}
</urlset>
`;
}

module.exports = { SITE, meta, productMeta, renderHead, sitemap, canonicalProducts, suggestionsFor };
