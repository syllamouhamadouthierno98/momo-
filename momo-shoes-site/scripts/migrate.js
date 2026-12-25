require('dotenv').config();
const fs = require('node:fs/promises');
const path = require('node:path');
const { Pool } = require('pg');

async function main() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL est manquant. Copiez .env.example vers .env et renseignez PostgreSQL.');
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 2 });
  const client = await pool.connect();
  try {
    const sql = await fs.readFile(path.join(__dirname, '..', 'db', '001_products.sql'), 'utf8');
    const imageSql = await fs.readFile(path.join(__dirname, '..', 'db', '002_product_images.sql'), 'utf8');
    const seed = JSON.parse(await fs.readFile(path.join(__dirname, '..', 'data', 'initial-products.json'), 'utf8'));
    await client.query('BEGIN');
    await client.query(sql);
    await client.query(imageSql);
    const { rows: [{ count }] } = await client.query('SELECT count(*)::int AS count FROM products');
    if (count === 0) {
      for (const p of seed) {
        await client.query(
          `INSERT INTO products (id, name, brand, price_xof, sizes, color, category, image_url, description, published)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,TRUE)`,
          [p.id, p.n, p.b, p.p, p.s, p.c, p.cat, p.img, p.d]
        );
      }
      await client.query("SELECT setval(pg_get_serial_sequence('products','id'), (SELECT max(id) FROM products), true)");
    }
    await client.query('COMMIT');
    console.log(count === 0 ? `${seed.length} annonces importées.` : `Base prête (${count} annonces existantes).`);
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch(error => {
  console.error(error.message || 'Migration impossible. Vérifiez la connexion PostgreSQL.');
  process.exitCode = 1;
});
