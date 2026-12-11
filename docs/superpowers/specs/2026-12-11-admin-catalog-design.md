# Momo Shoes catalogue dashboard

## Intent

Give the shop owner a protected dashboard to manage the shoe listings shown on the existing French storefront. Product changes must come from a persistent PostgreSQL database and the public site must continue to support its current catalogue, filters, product pages, cart, and WhatsApp checkout.

## Goals

- Keep the existing 11 listings and their IDs, copy, prices, sizes, colors, categories, descriptions, and image paths.
- Let one administrator sign in and create, edit, publish/unpublish, and permanently delete listings.
- Serve only published listings to shoppers; keep unpublished listings available in the dashboard.
- Keep database credentials and the admin password on the server.
- Handle old browser carts when a listing is edited or deleted without breaking cart rendering.
- Document the environment and deployment requirements for a Node.js host and PostgreSQL database.

## Non-goals

- Customer accounts, order management, online payment, image upload/storage, inventory counts, or multiple staff roles.
- Provisioning a third-party hosting or database account. The repository owner must supply the production connection string and administrator secrets.

## Constraints

- The repository is currently a static HTML/CSS/JavaScript site with no server or package manifest.
- `js/main.js` contains the product catalogue and uses it for cards, filters, product pages, cart totals, and checkout.
- Existing image paths and legacy cart items must remain usable.
- The owner requested end-to-end listing management without a clarification round; implementation choices below are builder decisions.

## Approaches

1. Keep the static site and connect browser code directly to a database. Rejected because it exposes privileged database access and cannot safely protect writes.
2. Add a small Node/Express server with PostgreSQL, a same-origin JSON API, and a password-protected dashboard. Chosen because it fits the current project without changing its frontend framework and keeps credentials server-side.
3. Replace the site with a hosted commerce platform. Rejected because it is a larger migration and would replace existing shopping flows.

## Design

- PostgreSQL `products` table stores the existing product fields plus publication state and timestamps. Existing numeric IDs are preserved in the initial seed.
- Node/Express serves the existing site, `/admin`, public product reads, and authenticated admin CRUD routes.
- Admin sign-in uses a strong configured password and an HMAC-signed, HttpOnly, SameSite=Strict, expiring cookie. Production cookies are Secure. Missing secrets prevent server startup.
- The storefront fetches published rows from the server and keeps the existing product object property names in JavaScript.
- The cart stores a small product snapshot when an item is added so removed catalogue items do not crash old carts; such lines remain removable.
- Dashboard images use a local path or full image URL. Upload storage is outside scope because the target host is unknown and local server disks may be ephemeral.
- The database migration is idempotent and seeds the current 11 products only when the table is empty.

## Acceptance

- A newly configured instance can migrate and seed the database, serve the existing storefront, and expose the dashboard.
- Anonymous users cannot read the admin catalogue or mutate listings.
- An authenticated admin can create, edit, publish/unpublish, and delete products; the public catalogue reflects publication changes.
- Existing product data and images render, storefront filters and product views use database data, and deleted products do not crash saved carts.
- README documents setup, environment variables, migration, and hosting requirements.
