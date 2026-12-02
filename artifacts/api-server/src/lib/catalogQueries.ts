import { and, asc, count, desc, eq, ilike, or, type SQL } from "drizzle-orm";
import { db } from "@workspace/db";
import { categoriesTable, productsTable, type Product } from "@workspace/db";

export type ProductWithCategory = Product & { categoryName: string };

export function toProduct(
  row: { product: Product; categoryName: string },
): ProductWithCategory {
  return { ...row.product, categoryName: row.categoryName };
}

export async function listCategories(includeDrafts = false) {
  const joinCondition = includeDrafts
    ? eq(productsTable.categoryId, categoriesTable.id)
    : and(
        eq(productsTable.categoryId, categoriesTable.id),
        eq(productsTable.isPublished, true),
      );

  return db
    .select({
      id: categoriesTable.id,
      name: categoriesTable.name,
      slug: categoriesTable.slug,
      sortOrder: categoriesTable.sortOrder,
      productCount: count(productsTable.id),
    })
    .from(categoriesTable)
    .leftJoin(productsTable, joinCondition)
    .groupBy(
      categoriesTable.id,
      categoriesTable.name,
      categoriesTable.slug,
      categoriesTable.sortOrder,
    )
    .orderBy(asc(categoriesTable.sortOrder), asc(categoriesTable.name));
}

export async function listProducts(options: {
  includeDrafts?: boolean;
  status?: "all" | "published" | "draft";
  categorySlug?: string;
  search?: string;
}) {
  const filters: SQL[] = [];
  if (!options.includeDrafts || options.status === "published") {
    filters.push(eq(productsTable.isPublished, true));
  } else if (options.status === "draft") {
    filters.push(eq(productsTable.isPublished, false));
  }

  if (options.categorySlug) {
    filters.push(eq(categoriesTable.slug, options.categorySlug));
  }

  const search = options.search?.trim();
  if (search) {
    const pattern = `%${search.replace(/[%_\\]/g, "\\$&")}%`;
    filters.push(
      or(
        ilike(productsTable.name, pattern),
        ilike(categoriesTable.name, pattern),
        ilike(productsTable.description, pattern),
      )!,
    );
  }

  const query = db
    .select({ product: productsTable, categoryName: categoriesTable.name })
    .from(productsTable)
    .innerJoin(categoriesTable, eq(productsTable.categoryId, categoriesTable.id))
    .orderBy(
      desc(productsTable.isFeatured),
      asc(productsTable.sortOrder),
      asc(productsTable.name),
    );
  const rows = await query.where(filters.length ? and(...filters) : undefined);
  return rows.map(toProduct);
}

export async function findProductBySlug(slug: string) {
  const rows = await db
    .select({ product: productsTable, categoryName: categoriesTable.name })
    .from(productsTable)
    .innerJoin(categoriesTable, eq(productsTable.categoryId, categoriesTable.id))
    .where(
      and(
        eq(productsTable.slug, slug),
        eq(productsTable.isPublished, true),
      ),
    )
    .limit(1);
  return rows[0] ? toProduct(rows[0]) : null;
}

export async function findAdminProductById(id: number) {
  const rows = await db
    .select({ product: productsTable, categoryName: categoriesTable.name })
    .from(productsTable)
    .innerJoin(categoriesTable, eq(productsTable.categoryId, categoriesTable.id))
    .where(eq(productsTable.id, id))
    .limit(1);
  return rows[0] ? toProduct(rows[0]) : null;
}
