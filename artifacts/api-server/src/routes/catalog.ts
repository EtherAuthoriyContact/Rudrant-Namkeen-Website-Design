import { and, asc, eq, ne } from "drizzle-orm";
import { Router, type IRouter } from "express";
import {
  GetCatalogQueryParams,
  GetCatalogResponse,
  GetProductDetailsParams,
  GetProductDetailsResponse,
} from "@workspace/api-zod";
import { db, categoriesTable, productsTable } from "@workspace/db";
import {
  findProductBySlug,
  listCategories,
  listProducts,
  toProduct,
} from "../lib/catalogQueries";

const router: IRouter = Router();
const xmlEscape = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");

router.get("/sitemap.xml", async (_req, res): Promise<void> => {
  const configuredUrl =
    process.env.PUBLIC_SITE_URL?.trim() || "https://rudrantnamkeen.com";
  let siteUrl: URL;
  try {
    siteUrl = new URL(configuredUrl);
  } catch {
    res.status(503).type("text/plain").send("PUBLIC_SITE_URL is invalid.");
    return;
  }
  if (siteUrl.protocol !== "https:") {
    res.status(503).type("text/plain").send("PUBLIC_SITE_URL must use HTTPS.");
    return;
  }

  const baseUrl = siteUrl.toString().replace(/\/+$/, "");
  const products = await db
    .select({ slug: productsTable.slug, updatedAt: productsTable.updatedAt })
    .from(productsTable)
    .where(eq(productsTable.isPublished, true))
    .orderBy(asc(productsTable.sortOrder), asc(productsTable.name));
  const urls = [
    `<url><loc>${xmlEscape(`${baseUrl}/`)}</loc></url>`,
    ...products.map(
      ({ slug, updatedAt }) =>
        `<url><loc>${xmlEscape(`${baseUrl}/products/${encodeURIComponent(slug)}`)}</loc><lastmod>${updatedAt.toISOString()}</lastmod></url>`,
    ),
  ];

  res.setHeader("Cache-Control", "public, max-age=300");
  res.type("application/xml").send(
    `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join("")}</urlset>`,
  );
});

router.get("/catalog", async (req, res): Promise<void> => {
  const params = GetCatalogQueryParams.safeParse(req.query);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [categories, products] = await Promise.all([
    listCategories(),
    listProducts({
      categorySlug: params.data.category,
      search: params.data.q,
    }),
  ]);

  res.setHeader("Cache-Control", "public, max-age=30, stale-while-revalidate=120");
  res.json(GetCatalogResponse.parse({ categories, products }));
});

router.get("/products/:slug", async (req, res): Promise<void> => {
  const params = GetProductDetailsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const product = await findProductBySlug(params.data.slug);
  if (!product) {
    res.status(404).json({ error: "Product not found." });
    return;
  }

  const relatedRows = await db
    .select({ product: productsTable, categoryName: categoriesTable.name })
    .from(productsTable)
    .innerJoin(categoriesTable, eq(productsTable.categoryId, categoriesTable.id))
    .where(
      and(
        eq(productsTable.categoryId, product.categoryId),
        eq(productsTable.isPublished, true),
        ne(productsTable.id, product.id),
      ),
    )
    .orderBy(asc(productsTable.sortOrder), asc(productsTable.name))
    .limit(4);
  const relatedProducts = relatedRows.map(toProduct);

  res.setHeader("Cache-Control", "public, max-age=30, stale-while-revalidate=120");
  res.json(
    GetProductDetailsResponse.parse({
      product,
      relatedProducts,
    }),
  );
});

export default router;
