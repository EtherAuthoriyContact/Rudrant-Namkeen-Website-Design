import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import pg from "pg";

const { Pool } = pg;

if (!process.env.DATABASE_URL) {
  throw new Error("Set DATABASE_URL before seeding the catalogue.");
}

const seedPath = fileURLToPath(
  new URL("./src/catalog-seed.json", import.meta.url),
);
const seed = JSON.parse(await readFile(seedPath, "utf8"));
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const client = await pool.connect();

try {
  await client.query("BEGIN");
  const existing = await client.query("SELECT COUNT(*)::int AS count FROM products");
  if (existing.rows[0].count > 0) {
    await client.query("ROLLBACK");
    process.stdout.write("Catalogue already contains products; seed skipped.\n");
  } else {
    const categoryIds = new Map();
    for (const category of seed.categories) {
      const result = await client.query(
        `INSERT INTO categories (name, slug, sort_order)
         VALUES ($1, $2, $3)
         ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, sort_order = EXCLUDED.sort_order
         RETURNING id`,
        [category.name, category.slug, category.sortOrder],
      );
      categoryIds.set(category.slug, result.rows[0].id);
    }

    for (const product of seed.products) {
      const categoryId = categoryIds.get(product.categorySlug);
      if (!categoryId) {
        throw new Error(`Unknown category for product ${product.name}.`);
      }

      await client.query(
        `INSERT INTO products
          (name, slug, category_id, description, images, is_published, is_featured, sort_order)
         VALUES ($1, $2, $3, NULL, $4::jsonb, TRUE, FALSE, $5)
         ON CONFLICT (slug) DO NOTHING`,
        [
          product.name,
          product.slug,
          categoryId,
          JSON.stringify(product.images),
          product.sortOrder,
        ],
      );
    }

    await client.query("COMMIT");
    process.stdout.write(
      `Seeded ${seed.products.length} Rudrant products in ${seed.categories.length} categories.\n`,
    );
  }
} catch (error) {
  await client.query("ROLLBACK");
  throw error;
} finally {
  client.release();
  await pool.end();
}
