# Envoi de photos depuis le dashboard

## Intention
Le propriétaire doit pouvoir importer une photo du produit directement depuis le formulaire du dashboard Momo Shoes, sans dépendre d’un chemin de fichier ou d’un service tiers.

## Décisions approuvées
- Stocker les fichiers dans Neon PostgreSQL, associés à l’annonce, car cette option a été choisie et approuvée.
- Accepter JPEG, PNG et WebP avec une limite de 3 Mo, contrôlée côté navigateur et côté serveur.
- Conserver les URL HTTPS et chemins locaux déjà utilisés par le catalogue.
- Servir les photos publiques uniquement lorsque l’annonce est publiée. Servir les brouillons via une route admin protégée.
- Enregistrer les octets dans une table séparée afin que supprimer une annonce supprime aussi sa photo.

## Alternatives considérées
- Stockage Neon : pas de nouveau compte ni secret; choisi, avec une limite de taille.
- Cloudinary : meilleur pour optimiser et distribuer des images, mais nécessite un compte et des clés.
- Disque local Render : écarté car il est éphémère sans disque persistant et ne suit pas le volume choisi.

## Hors périmètre
Redimensionnement automatique, recadrage, plusieurs photos par annonce, et migration des anciennes images.
