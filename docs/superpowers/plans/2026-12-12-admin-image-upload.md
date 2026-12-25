# Envoi de photos depuis le dashboard — Plan d’implémentation

> **For agentic workers:** Implementation follows the approved image upload design. Keep changes on `feat/admin-image-uploads`.

**Goal:** Permettre au propriétaire d’importer une photo JPEG, PNG ou WebP de 3 Mo maximum depuis le formulaire d’annonce.
**Architecture:** Stocker chaque fichier en BYTEA dans Neon, dans une table séparée liée à `products`. Ajouter une API authentifiée pour téléverser et consulter les brouillons, et une route publique qui ne sert que les produits publiés.
**Tech Stack:** Node.js 20+, Express 4, PostgreSQL/Neon, HTML/CSS/JavaScript sans framework.
**Spec:** `docs/superpowers/specs/2026-12-12-admin-image-upload-design.md`

## Global Constraints
- Taille maximale : 3 MiB (3 × 1024 × 1024 octets).
- Formats autorisés : `image/jpeg`, `image/png`, `image/webp`; vérifier aussi la signature des octets.
- Aucun fichier dans le système de fichiers Render.
- Garder les chemins locaux et URL HTTPS existants.

## Review Focus
- Photo d’un brouillon: accessible à l’admin, jamais via la route publique.
- Suppression d’annonce: la ligne photo est supprimée par clé étrangère en cascade.
- MIME falsifié, base64 invalide ou fichier de plus de 3 MiB: rejet serveur.
- Échec d’envoi après sauvegarde du formulaire: signaler que l’annonce est enregistrée mais pas la photo.
- Modification d’annonce avec photo existante et sans nouvelle sélection: garder sa photo et son chemin.

---

### Task 1: Migration et API de photos

**Files:**
- Create: `momo-shoes-site/db/002_product_images.sql`
- Modify: `momo-shoes-site/scripts/migrate.js`
- Modify: `momo-shoes-site/server.js`

**Interfaces:**
- `PUT /api/admin/products/:id/image`: session admin + JSON `{ mime, data }`; retourne `{ product }`.
- `GET /api/admin/products/:id/image`: image d’une annonce, session admin obligatoire.
- `GET /api/products/:id/image`: photo seulement si le produit est publié.

- [ ] Créer la table `product_images` liée à `products(id)` avec suppression en cascade, MIME limité aux trois formats et contrôle SQL de taille.
- [ ] Appliquer la migration 002 dans `npm run db:migrate` après la migration 001.
- [ ] Ajouter les routes, l’authentification, la validation stricte base64/signature, l’upsert transactionnel, le type MIME et l’absence de cache.

### Task 2: Formulaire et catalogue admin

**Files:**
- Modify: `momo-shoes-site/admin/index.html`
- Modify: `momo-shoes-site/admin/admin.js`
- Modify: `momo-shoes-site/admin/admin.css`

- [ ] Ajouter un sélecteur de fichier, formats et taille annoncés, et aperçu.
- [ ] Envoyer la fiche produit puis la photo; ne pas créer de doublon si l’envoi échoue, et afficher un message explicite.
- [ ] Afficher les images du catalogue admin via la route protégée et permettre de conserver une photo en éditant les autres champs.

### Task 3: Documentation

**Files:**
- Modify: `momo-shoes-site/README.md`

- [ ] Expliquer formats, taille maximale, stockage Neon et routes.
- [ ] Vérifier les syntaxes JavaScript avec `node --check server.js` et `node --check admin/admin.js`, puis relire les changements du formulaire et les routes.
