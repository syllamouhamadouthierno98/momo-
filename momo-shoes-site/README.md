# Momo Shoes — site et tableau de bord

Le site de la boutique utilise maintenant un catalogue PostgreSQL. Les visiteurs ne voient que les annonces publiées. Le propriétaire peut gérer les produits depuis `/admin`.

## Ce qui est inclus

- Création, modification, publication/masquage et suppression définitive des annonces.
- Nom, marque, prix en FCFA, pointures, couleur, catégorie, image et description.
- Les 11 annonces existantes sont importées avec leurs identifiants et chemins d’image.
- Les articles enregistrés dans l’ancien panier restent retirables même si un produit a disparu.
- Les images peuvent utiliser un fichier du site (`images/produit-12.webp`), une adresse HTTPS, ou être envoyées depuis le dashboard (JPEG, PNG, WebP, 3 Mo maximum). Les fichiers importés sont conservés dans PostgreSQL.

## Configuration locale

Prérequis : Node.js 20 ou plus récent et une base PostgreSQL accessible. Créez une base dans un service PostgreSQL auquel le propriétaire du site a accès (par exemple Neon ou un autre hébergeur), puis copiez sa chaîne de connexion.

Dans ce dossier :

1. `npm install`
2. Copiez `.env.example` vers `.env`.
3. Renseignez `DATABASE_URL`, `ADMIN_PASSWORD` (au moins 16 caractères) et `SESSION_SECRET` (au moins 32 caractères aléatoires). Ne publiez jamais `.env`.
4. `npm run db:migrate` crée la table et importe les 11 produits initiaux si le catalogue est vide. La commande peut être relancée sans dupliquer les produits.
5. `npm start`
6. Ouvrez `http://localhost:3000`, puis `http://localhost:3000/admin`.

Sur un hébergeur qui termine HTTPS devant Node, définissez `NODE_ENV=production` et `TRUST_PROXY=1` seulement si ce proxy est de confiance. Le cookie admin devient alors `Secure`. Configurez également les trois secrets dans le gestionnaire d’environnement de l’hébergeur et lancez `npm run db:migrate` une fois avant le démarrage du site.

Le serveur Node doit rester en ligne et le service PostgreSQL doit être accessible depuis cet hébergeur. Un hébergement de fichiers statiques seul (par exemple GitHub Pages) ne peut pas exécuter l’API ni protéger le tableau de bord.

## Routes

- Boutique : `/`
- Référencement : `/robots.txt` et `/sitemap.xml` (URL publiques uniquement ; à compléter si de nouvelles pages reçoivent leur propre adresse, sans `#`)
- Validation Google Search Console : `/google9ca65ecc480a5d30.html` (à conserver)
- Tableau de bord : `/admin`
- Catalogue public : `GET /api/products`
- Session administrateur : `GET /api/admin/session`
- Connexion / déconnexion : `POST /api/admin/login`, `POST /api/admin/logout`
- Gestion du catalogue : `GET/POST /api/admin/products`, `PUT/DELETE /api/admin/products/:id`
- Photos : `PUT /api/admin/products/:id/image` (session admin), affichage public uniquement pour les annonces publiées (`GET /api/products/:id/image`).

La commande `npm run db:migrate` applique aussi la migration `002_product_images.sql`. Les images stockées en base restent disponibles après un redémarrage de l’hébergeur.

Toutes les opérations de gestion exigent une session administrateur. Aucune information de connexion à PostgreSQL n’est envoyée au navigateur.
