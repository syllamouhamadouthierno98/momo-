# Momo Shoes Admin Catalogue Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Add a PostgreSQL-backed catalogue API and secure dashboard for all Momo Shoes listings.

**Architecture:** A Node/Express process serves the current static site and same-origin API routes. PostgreSQL stores product data; an HMAC-signed cookie protects admin CRUD endpoints. The existing storefront loads published products from the API.

**Tech Stack:** Node.js, Express, `pg`, PostgreSQL, vanilla HTML/CSS/JavaScript.

**Spec:** `docs/superpowers/specs/2026-12-11-admin-catalog-design.md`

## Global Constraints

- Preserve existing product IDs and visible product data.
- Keep the admin password, session key, and database URL server-side.
- Public product reads return published listings only.
- Admin create, edit, publish/unpublish, and delete actions require a valid session.
- Preserve current storefront routes and cart behavior.

## Review Focus

- Missing or invalid environment secrets must fail startup with actionable messages and without printing secrets.
- Unauthenticated admin API requests must return 401 and never mutate records.
- Malformed product input, invalid image schemes, duplicate form submission, and database errors must produce safe responses.
- A product removed while present in localStorage must not crash cart display or checkout.
- Published state changes must be reflected by storefront reloads; admin-only data must not leak through public reads.

---

### Task 1: Database and server API

**Files:**
- Create: `momo-shoes-site/package.json`
- Create: `momo-shoes-site/.env.example`
- Create: `momo-shoes-site/db/001_products.sql`
- Create: `momo-shoes-site/data/initial-products.json`
- Create: `momo-shoes-site/server.js`
- Create: `momo-shoes-site/scripts/migrate.js`

**Interfaces:**
- Produces `GET /api/products -> { products: Product[] }`, with `{id,n,b,p,s,c,cat,img,d}` per public product.
- Produces admin login/session/logout routes and authenticated product CRUD routes.
- Uses env vars `DATABASE_URL`, `ADMIN_PASSWORD`, `SESSION_SECRET`, and `PORT`.

- [x] Create the idempotent `products` migration and seed JSON with all existing IDs and values.
- [x] Create a migration command that runs the migration, seeds only an empty table, and advances the ID sequence.
- [x] Implement the Express server, parameterized CRUD statements, input validation, signed sessions, login throttling, and same-origin JSON routes.
- [x] Check `node --check server.js` and `node --check scripts/migrate.js`.

### Task 2: Admin dashboard

**Files:**
- Create: `momo-shoes-site/admin/index.html`
- Create: `momo-shoes-site/admin/admin.css`
- Create: `momo-shoes-site/admin/admin.js`

**Interfaces:**
- Consumes the admin session and product endpoints from Task 1.
- Product form fields: name, brand, price in XOF, sizes, color, category, image path/URL, description, and published state.

- [x] Build a French sign-in view and responsive catalogue dashboard.
- [x] Add create, edit, publish/unpublish, delete, search, and validation flows.
- [x] Check `node --check admin/admin.js`.

### Task 3: Storefront integration and setup docs

**Files:**
- Modify: `momo-shoes-site/js/main.js`
- Modify: `momo-shoes-site/index.html`
- Modify: `momo-shoes-site/css/style.css`
- Create: `momo-shoes-site/README.md`

**Interfaces:**
- Consumes public product data from Task 1 without changing the current storefront product property names.

- [x] Replace the hardcoded catalogue with the public API response while retaining the existing pages, filters, and cart.
- [x] Store a product snapshot for new cart lines and safely display/remove legacy lines whose product has been deleted.
- [x] Add a discoverable dashboard link in the footer and make API failures visible to visitors.
- [x] Document Node/PostgreSQL setup, required secrets, migration, and server-capable deployment.
- [x] Check all JavaScript with `node --check` and review `git diff --check`.
