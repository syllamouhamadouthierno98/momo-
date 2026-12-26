// Gabarits partagés : le serveur les utilise pour produire le HTML indexable,
// le navigateur pour le panier, les filtres et la page de commande.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MomoViews = factory();
})(typeof self === 'undefined' ? this : self, function () {
  const WA = '221768802071';
  const PAY = { 'Wave': '/images/pay-wave.png', 'Orange Money': '/images/pay-orange-money.png', 'PayPal': '/images/pay-paypal.png' };
  const tcls = { 'Wave': 'b', 'Orange Money': '', 'PayPal': 'pp' };

  const esc = value => String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const fm = n => n.toLocaleString('fr-FR') + ' FCFA';
  const slugify = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\$/g, 's').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const has = (text, part) => ` ${slugify(text).replace(/-/g, ' ')} `.includes(` ${slugify(part).replace(/-/g, ' ')} `);

  // Nom complet : ajoute la marque et la couleur seulement si le nom ne les contient pas déjà.
  const label = p => `${p.b && !has(p.n, p.b) ? `${p.b} ` : ''}${p.n}${p.c && !has(p.n, p.c) ? ` – ${p.c}` : ''}`;
  const productPath = p => `/produit/${p.id}${slugify(label(p)) ? `-${slugify(label(p))}` : ''}`;
  const sizeText = p => p.s.length === 1 ? `Pointure ${p.s[0]}` : `Pointures ${p.s[0]} à ${p.s[p.s.length - 1]}`;

  // Les photos locales ou envoyées par l'admin passent par /media, qui les redimensionne.
  const isLocal = p => p.id && /^\/?(images\/[\w.-]+|api\/products\/\d+\/image)$/.test(p.img || '');
  const img = (p, width = 400, ext = 'webp') => isLocal(p) ? `/media/${p.id}/${width}.${ext}${p.v ? `?v=${p.v}` : ''}`
    : /^https:\/\//i.test(p.img || '') ? p.img : `/${String(p.img || 'images/logo.png').replace(/^\/+/, '')}`;
  const picture = (p, { sizes, width, height, eager, alt = label(p) }) => {
    const srcset = isLocal(p) ? ` srcset="${esc(img(p, 400))} 400w, ${esc(img(p, 800))} 800w" sizes="${sizes}"` : '';
    return `<img src="${esc(img(p, 800))}"${srcset} alt="${esc(alt)}" width="${width}" height="${height}" ${eager ? 'fetchpriority="high"' : 'loading="lazy" decoding="async"'}>`;
  };

  // Regroupe les variantes d'écriture (« Nike », « NIKE ») sous une seule page de collection.
  function categories(products) {
    const map = new Map();
    for (const p of products) {
      const slug = slugify(p.cat) || 'autres';
      if (!map.has(slug)) map.set(slug, { slug, name: p.cat.charAt(0).toUpperCase() + p.cat.slice(1), path: `/collections/${slug}`, products: [] });
      map.get(slug).products.push(p);
    }
    return [...map.values()];
  }
  const categoryPath = p => `/collections/${slugify(p.cat) || 'autres'}`;

  const payTiles = () => Object.keys(PAY).map(k => `<span class="pt ${tcls[k]}" title="${k}"><img src="${PAY[k]}" alt="${k}" loading="lazy"></span>`).join('');
  const card = (p, index = 99) => {
    const eager = index < 2;
    return `<article class="card${index < 4 ? '' : ' rv'}"><a class="im" href="${productPath(p)}">${picture(p, { sizes: '(min-width:1000px) 270px, (min-width:760px) 33vw, 50vw', width: 360, height: 360, eager })}</a><div class="t"><small>${esc(p.b)}</small><h3><a href="${productPath(p)}">${esc(p.n)}</a></h3><span class="pr">${fm(p.p)}</span><small style="text-transform:none;letter-spacing:0">${sizeText(p)}</small><a class="btn o" href="${productPath(p)}" aria-label="Voir le produit ${esc(label(p))}">Voir le produit</a></div></article>`;
  };
  const cards = products => products.map((p, i) => card(p, i)).join('');
  const lazyCards = products => products.map(p => card(p)).join('');
  const allSizes = products => [...new Set(products.flatMap(p => p.s))].sort((a, b) => a - b);
  const categoryCards = (products, count) => categories(products).map(c => `<a class="cat rv" href="${c.path}">${picture(c.products[0], { sizes: '(min-width:760px) 570px, 100vw', width: 570, height: 356, alt: `Collection ${c.name} chez Momo Shoes` })}<span>${esc(c.name)}${count ? ` (${c.products.length})` : ''}</span></a>`).join('');
  const options = values => [...new Set(values)].map(v => `<option>${esc(v)}</option>`).join('');
  const crumbs = trail => `<nav class="crumbs" aria-label="Fil d’Ariane"><ol>${trail.map((c, i) => i === trail.length - 1 ? `<li aria-current="page">${esc(c.name)}</li>` : `<li><a href="${c.path}">${esc(c.name)}</a></li>`).join('')}</ol></nav>`;
  const empty = (title, text, href = '/boutique', cta = 'Voir la boutique') => `<div class="w empty"><h1>${title}</h1>${text ? `<p>${text}</p>` : ''}<p><a class="btn" href="${href}">${cta}</a></p></div>`;

  const pages = {
    accueil(P) {
      const top = P[1] || P[0];
      return `<section class="hero"><div class="w"><div><h1>Le style commence <em>aux pieds.</em></h1><p style="margin-top:16px">Sneakers et sandales sélectionnées, livrées à Dakar en moins de 24h.</p><div class="row"><a class="btn r" href="/boutique">Découvrir la collection</a><a class="btn" style="background:#F7F7F5;color:#111;border-color:#F7F7F5" href="/contact">Nous trouver</a></div></div>${top ? `<a class="pic" href="${productPath(top)}">${picture(top, { sizes: '(min-width:760px) 45vw, 100vw', width: 540, height: 540, eager: true })}</a>` : ''}</div></section>
<section class="s"><div class="w"><div class="sh"><h2>Nouveautés</h2><a href="/boutique">Voir toutes les chaussures →</a></div><div class="grid">${lazyCards(P.slice(0, 4))}</div></div></section>
<section class="s" style="padding-top:0"><div class="w"><div class="sh"><h2>Nos collections</h2><a href="/collections">Toutes les collections →</a></div><div class="cats">${categoryCards(P)}</div></div></section>
<section class="s" style="padding-top:0"><div class="w"><div class="adv"><div class="rv"><span>⚡</span><b>Livraison rapide</b><p>Moins de 24h à Dakar.</p></div><div class="rv"><span>💬</span><b>Commande WhatsApp</b><p>Confirmée directement avec nous.</p></div><div class="rv"><span>💳</span><b>Paiement facile</b><p>Après confirmation de la commande.</p><div class="pays" style="margin-top:10px">${payTiles()}</div></div><div class="rv"><span>📍</span><b>Boutique à Colobane</b><p>Ouvert de 9h à 20h.</p></div></div></div></section>
<section class="s" style="padding-top:0"><div class="w"><div class="band rv"><h2>Livraison</h2><p style="margin:0">Dakar : moins de 24h. Hors Dakar et hors du pays : 2 à 6 jours maximum. Les frais sont confirmés avec vous avant l’envoi.</p></div></div></section>`;
    },
    boutique(P) {
      return `<section class="s"><div class="w"><div class="sh"><h1>Boutique de chaussures à Dakar</h1></div><div class="flt"><input id="q" type="search" placeholder="Rechercher une chaussure…" aria-label="Rechercher"><select id="fc" aria-label="Catégorie"><option value="">Catégorie</option>${options(P.map(p => p.cat))}</select><select id="fb" aria-label="Marque"><option value="">Marque</option>${options(P.map(p => p.b))}</select><select id="fs" aria-label="Pointure"><option value="">Pointure</option>${options(allSizes(P))}</select><select id="fk" aria-label="Couleur"><option value="">Couleur</option>${options(P.map(p => p.c))}</select><select id="ft" aria-label="Tri"><option value="">Nouveautés</option><option value="a">Prix croissant</option><option value="d">Prix décroissant</option></select></div><h2 class="vh">Tous nos modèles</h2><div class="grid" id="gr">${cards(P)}</div></div></section>`;
    },
    collections(P) {
      return `<section class="s"><div class="w"><div class="sh"><h1>Collections</h1></div><div class="cats">${categoryCards(P, true)}</div><p style="color:var(--mut);margin-top:20px">D’autres catégories arrivent bientôt.</p></div></section>`;
    },
    collection(P, category) {
      const others = categories(P).filter(c => c.slug !== category.slug);
      return `<section class="s"><div class="w">${crumbs([{ name: 'Accueil', path: '/' }, { name: 'Collections', path: '/collections' }, { name: category.name }])}<div class="sh"><h1>${esc(category.name)} à Dakar</h1></div><h2 class="vh">Modèles disponibles</h2><div class="grid">${cards(category.products)}</div>${others.length ? `<h2 style="font-size:24px;margin:44px 0 14px">Autres collections</h2><p class="links">${others.map(c => `<a href="${c.path}">${esc(c.name)}</a>`).join('')}</p>` : ''}</div></section>`;
    },
    produit(P, p, suggestions) {
      return `<div class="w">${crumbs([{ name: 'Accueil', path: '/' }, { name: 'Boutique', path: '/boutique' }, { name: p.cat, path: categoryPath(p) }, { name: p.n }])}<div class="pd" data-product="${p.id}"><div><div class="zm" id="zm" title="Cliquer pour zoomer">${picture(p, { sizes: '(min-width:760px) 620px, 100vw', width: 720, height: 720, eager: true })}</div></div><div><small style="color:var(--mut);text-transform:uppercase">${esc(p.b)} · <a href="${categoryPath(p)}">${esc(p.cat)}</a></small><h1 style="font-size:clamp(26px,4vw,38px);margin:6px 0 10px">${esc(p.n)}</h1><div class="pr" style="font-size:26px">${fm(p.p)}</div><p>${esc(p.d || `${label(p)}, à retrouver chez Momo Shoes à Dakar.`)}</p><p style="margin:0">Couleur : <b>${esc(p.c)}</b></p><p class="ok">✓ Disponible en ${sizeText(p).toLowerCase()}</p><b>Pointure</b><div class="sz" id="sz" role="group" aria-label="Pointure">${allSizes(P).map(s => `<button data-s="${s}" ${p.s.includes(s) ? '' : 'disabled'}>${s}</button>`).join('')}</div><div class="row" style="align-items:center;margin:0 0 16px"><div class="q"><button id="qm" aria-label="Moins">−</button><span id="qv">1</span><button id="qp" aria-label="Plus">+</button></div></div><div class="row" style="margin:0"><button class="btn" id="ad">Ajouter au panier</button><button class="btn r" id="bn">Commander maintenant</button></div><p id="er" role="alert" style="color:var(--red);font-weight:600;min-height:22px;margin:8px 0 0"></p><div class="info"><b>Guide des pointures</b><span>Pointures européennes. En cas de doute, écrivez-nous sur <a href="https://wa.me/${WA}" target="_blank" rel="noopener">WhatsApp</a> : nous vous conseillons.</span><b>Livraison et retours</b><span>Dakar : moins de 24h. Hors Dakar : 2 à 6 jours. Pour un échange ou un retour, <a href="/contact">contactez-nous</a> directement.</span><b>Paiement</b><div class="pays">${payTiles()}</div></div></div></div>${suggestions.length ? `<div class="sh"><h2 style="font-size:26px">Vous pourriez aussi aimer</h2></div><div class="grid">${lazyCards(suggestions)}</div>` : ''}</div>`;
    },
    apropos() {
      return `<section class="s"><div class="w" style="max-width:760px"><h1 style="font-size:clamp(32px,6vw,52px)">À propos de Momo Shoes</h1><p style="margin-top:20px">Momo Shoes est née d’une passion pour la sneaker culture et d’une envie simple : rendre accessibles à Dakar des modèles recherchés, sélectionnés avec soin. Installée au rond-point Colobane, la boutique accueille aussi bien les passionnés de sneakers que ceux qui cherchent une paire confortable pour le quotidien.</p><h2 style="font-size:24px;margin:32px 0 8px">Notre vision</h2><p>Proposer de belles chaussures, de grandes marques, avec un service proche et rapide.</p><h2 style="font-size:24px;margin:32px 0 8px">Nos valeurs</h2><p>Authenticité du choix, transparence sur les prix et les pointures, et écoute des clients.</p><h2 style="font-size:24px;margin:32px 0 8px">Notre engagement</h2><p>Une commande confirmée directement avec vous et une livraison à Dakar en moins de 24h.</p><div class="row"><a class="btn r" href="/boutique">Voir la boutique</a><a class="btn o" href="/contact">Nous trouver</a></div></div></section>`;
    },
    contact() {
      return `<section class="s"><div class="w"><div class="sh"><h1>Contact</h1></div><div class="tw"><div class="info" style="margin:0;align-self:start;font-size:16px"><span>📍 Rond-point Colobane, en face de la pharmacie Touba Mbacké, Dakar</span><span>🕘 Tous les jours de 9h à 20h</span><span>📞 <a href="tel:+221768802071">76 880 20 71</a> · <a href="tel:+221786600410">78 660 04 10</a></span><span>💬 <a href="https://wa.me/${WA}" target="_blank" rel="noopener">WhatsApp</a></span><span>👻 <a href="https://www.snapchat.com/add/momo-shoes221" target="_blank" rel="noopener">Snapchat : momo-shoes221</a></span></div><form class="f" id="fc2"><label>Nom<input name="n" required></label><label>Message<textarea name="m" rows="5" required></textarea></label><button class="btn r" type="submit">Envoyer sur WhatsApp</button></form></div></div></section>`;
    },
    commande() { return '<div class="w empty" id="checkout"><h1>Commande</h1><p>Chargement de votre panier…</p></div>'; },
    introuvable() { return empty('Page introuvable', 'Ce produit ou cette page n’existe plus.'); },
    indisponible() { return empty('La boutique est momentanément indisponible.', 'Réessayez dans quelques instants ou contactez-nous sur WhatsApp.', `https://wa.me/${WA}`, 'WhatsApp'); }
  };
  return { WA, PAY, tcls, esc, fm, slugify, label, productPath, categoryPath, sizeText, img, isLocal, categories, payTiles, card, cards, pages };
});
