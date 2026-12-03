import { rateLimit } from "express-rate-limit";
import { and, asc, count, desc, eq } from "drizzle-orm";
import { raw, Router, type IRouter, type Request, type Response } from "express";
import {
  CreateAdminCategoryBody,
  CreateAdminCategoryResponse,
  CreateAdminProductBody,
  CreateAdminProductResponse,
  CreateAdminUploadBody,
  CreateAdminUploadResponse,
  DeleteAdminCategoryParams,
  DeleteAdminCategoryResponse,
  DeleteAdminProductParams,
  DeleteAdminProductResponse,
  GetAdminCategoriesResponse,
  GetAdminDashboardResponse,
  GetAdminProductParams,
  GetAdminProductResponse,
  GetAdminProductsQueryParams,
  GetAdminProductsResponse,
  GetAdminSessionResponse,
  LoginAdminBody,
  LoginAdminResponse,
  LogoutAdminResponse,
  UpdateAdminCategoryBody,
  UpdateAdminCategoryParams,
  UpdateAdminCategoryResponse,
  UpdateAdminProductBody,
  UpdateAdminProductParams,
  UpdateAdminProductResponse,
} from "@workspace/api-zod";
import {
  categoriesTable,
  db,
  productsTable,
  type ProductImage,
} from "@workspace/db";
import {
  findAdminProductById,
  listCategories,
  listProducts,
  toProduct,
} from "../lib/catalogQueries";
import {
  ADMIN_COOKIE_NAME,
  ADMIN_SESSION_MAX_AGE_MS,
  hasAdminCredentials,
  makeAdminSession,
  readAdminSession,
  requireAdmin,
} from "../lib/adminSession";
import { verifyAdminPassword } from "../lib/adminPassword";
import {
  createProductImageUpload,
  InvalidProductImageError,
  ProductImageAlreadyExistsError,
  storeProductImageUpload,
} from "../lib/productImageStorage";

const router: IRouter = Router();
const loginLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res): void => {
    res.status(429).json({ error: "Too many sign-in attempts. Try again later." });
  },
});

function isSafeProductImage(image: ProductImage): boolean {
  if (image.url.startsWith("/images/products/")) return true;
  if (/^\/uploads\/products\/[a-f0-9-]+\.(jpg|png|webp)$/i.test(image.url)) {
    return true;
  }
  try {
    return new URL(image.url).protocol === "https:";
  } catch {
    return false;
  }
}

function validSlug(slug: string): boolean {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);
}

function validProductImages(images: ProductImage[]): boolean {
  return (
    images.length <= 12 &&
    images.every(
      (image) =>
        image.alt.length <= 200 &&
        isSafeProductImage(image) &&
        (image.objectKey === null ||
          /^products\/[a-f0-9-]+\.(jpg|png|webp)$/i.test(image.objectKey)),
    )
  );
}

function invalidImageList(res: Response): void {
  res.status(400).json({ error: "One or more product photos are invalid." });
}

function publicOrigin(req: Request): string {
  const requestHost = req.get("host");
  const browserOrigin = req.get("origin");
  if (browserOrigin && requestHost) {
    try {
      const parsed = new URL(browserOrigin);
      const validProtocol =
        parsed.protocol === "https:" ||
        (process.env.NODE_ENV !== "production" && parsed.protocol === "http:");
      if (
        validProtocol &&
        (parsed.host === requestHost || process.env.NODE_ENV !== "production")
      ) {
        return parsed.origin;
      }
    } catch {
      // Fall back to the trusted proxy headers below.
    }
  }

  const configuredOrigin = process.env.PUBLIC_SITE_URL?.trim();
  if (configuredOrigin) {
    const parsed = new URL(configuredOrigin);
    if (
      (parsed.protocol === "https:" || parsed.protocol === "http:") &&
      (process.env.NODE_ENV !== "production" || parsed.protocol === "https:")
    ) {
      return parsed.origin;
    }
    throw new Error("PUBLIC_SITE_URL must be an HTTPS origin in production.");
  }

  const forwardedProtocol = req
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim()
    .toLowerCase();
  const protocol =
    forwardedProtocol === "https" || forwardedProtocol === "http"
      ? forwardedProtocol
      : req.protocol;
  if (!requestHost) {
    throw new Error("The request host is missing.");
  }
  if (process.env.NODE_ENV === "production" && protocol !== "https") {
    throw new Error("Product uploads require HTTPS in production.");
  }
  return `${protocol}://${requestHost}`;
}

router.get("/admin/session", (req, res): void => {
  const email = readAdminSession(req.cookies?.[ADMIN_COOKIE_NAME]);
  res.json(
    GetAdminSessionResponse.parse({
      authenticated: Boolean(email),
      email,
    }),
  );
});

router.post("/admin/login", loginLimit, async (req, res): Promise<void> => {
  const parsed = LoginAdminBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  if (!hasAdminCredentials()) {
    res.status(503).json({
      error:
        "Admin sign-in is not configured. Set ADMIN_EMAIL, ADMIN_PASSWORD_HASH, and SESSION_SECRET.",
    });
    return;
  }

  const expectedEmail = process.env.ADMIN_EMAIL!.trim().toLowerCase();
  const submittedEmail = parsed.data.email.trim().toLowerCase();
  if (
    submittedEmail !== expectedEmail ||
    !verifyAdminPassword(parsed.data.password)
  ) {
    res.status(401).json({ error: "Email or password is incorrect." });
    return;
  }

  const token = makeAdminSession(expectedEmail);
  if (!token) {
    res.status(503).json({ error: "Admin session signing is not configured." });
    return;
  }

  res.cookie(ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: ADMIN_SESSION_MAX_AGE_MS,
    path: "/",
  });
  res.json(
    LoginAdminResponse.parse({ authenticated: true, email: expectedEmail }),
  );
});

router.post("/admin/logout", (_req, res): void => {
  res.clearCookie(ADMIN_COOKIE_NAME, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
  });
  res.json(LogoutAdminResponse.parse({ message: "Signed out." }));
});

router.get("/admin/dashboard", requireAdmin, async (_req, res): Promise<void> => {
  const [
    totalRows,
    publishedRows,
    draftRows,
    categoryRows,
    recentRows,
  ] = await Promise.all([
    db.select({ value: count() }).from(productsTable),
    db
      .select({ value: count() })
      .from(productsTable)
      .where(eq(productsTable.isPublished, true)),
    db
      .select({ value: count() })
      .from(productsTable)
      .where(eq(productsTable.isPublished, false)),
    db.select({ value: count() }).from(categoriesTable),
    db
      .select({ product: productsTable, categoryName: categoriesTable.name })
      .from(productsTable)
      .innerJoin(categoriesTable, eq(productsTable.categoryId, categoriesTable.id))
      .orderBy(desc(productsTable.updatedAt))
      .limit(5),
  ]);

  res.json(
    GetAdminDashboardResponse.parse({
      productCount: totalRows[0]?.value ?? 0,
      publishedCount: publishedRows[0]?.value ?? 0,
      draftCount: draftRows[0]?.value ?? 0,
      categoryCount: categoryRows[0]?.value ?? 0,
      recentProducts: recentRows.map(toProduct),
    }),
  );
});

router.get("/admin/products", requireAdmin, async (req, res): Promise<void> => {
  const params = GetAdminProductsQueryParams.safeParse(req.query);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const products = await listProducts({
    includeDrafts: true,
    status: params.data.status ?? "all",
    search: params.data.q,
  });
  res.json(GetAdminProductsResponse.parse(products));
});

router.get(
  "/admin/products/:id",
  requireAdmin,
  async (req, res): Promise<void> => {
    const params = GetAdminProductParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }

    const product = await findAdminProductById(params.data.id);
    if (!product) {
      res.status(404).json({ error: "Product not found." });
      return;
    }
    res.json(GetAdminProductResponse.parse(product));
  },
);

router.post(
  "/admin/products",
  requireAdmin,
  async (req, res): Promise<void> => {
    const parsed = CreateAdminProductBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    if (!validSlug(parsed.data.slug)) {
      res.status(400).json({
        error: "Use lowercase letters, numbers, and hyphens in the product URL.",
      });
      return;
    }
    if (!validProductImages(parsed.data.images)) {
      invalidImageList(res);
      return;
    }

    const [created] = await db
      .insert(productsTable)
      .values({
        ...parsed.data,
        images: parsed.data.images as ProductImage[],
      })
      .returning();
    const product = created
      ? await findAdminProductById(created.id)
      : null;
    if (!product) {
      res.status(500).json({ error: "The product could not be loaded." });
      return;
    }
    res.status(201).json(CreateAdminProductResponse.parse(product));
  },
);

router.patch(
  "/admin/products/:id",
  requireAdmin,
  async (req, res): Promise<void> => {
    const params = UpdateAdminProductParams.safeParse(req.params);
    const parsed = UpdateAdminProductBody.safeParse(req.body);
    if (!params.success) {
      res.status(400).json({
        error: params.error.message,
      });
      return;
    }
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.message,
      });
      return;
    }
    if (Object.keys(parsed.data).length === 0) {
      res.status(400).json({ error: "Provide at least one field to update." });
      return;
    }
    if (parsed.data.slug && !validSlug(parsed.data.slug)) {
      res.status(400).json({
        error: "Use lowercase letters, numbers, and hyphens in the product URL.",
      });
      return;
    }
    if (parsed.data.images && !validProductImages(parsed.data.images)) {
      invalidImageList(res);
      return;
    }

    const [updated] = await db
      .update(productsTable)
      .set({
        ...parsed.data,
        ...(parsed.data.images
          ? { images: parsed.data.images as ProductImage[] }
          : {}),
        updatedAt: new Date(),
      })
      .where(eq(productsTable.id, params.data.id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: "Product not found." });
      return;
    }
    const product = await findAdminProductById(updated.id);
    res.json(UpdateAdminProductResponse.parse(product));
  },
);

router.delete(
  "/admin/products/:id",
  requireAdmin,
  async (req, res): Promise<void> => {
    const params = DeleteAdminProductParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const [deleted] = await db
      .delete(productsTable)
      .where(eq(productsTable.id, params.data.id))
      .returning({ id: productsTable.id });
    if (!deleted) {
      res.status(404).json({ error: "Product not found." });
      return;
    }
    res.json(DeleteAdminProductResponse.parse({ message: "Product deleted." }));
  },
);

router.get(
  "/admin/categories",
  requireAdmin,
  async (_req, res): Promise<void> => {
    const categories = await listCategories(true);
    res.json(GetAdminCategoriesResponse.parse(categories));
  },
);

router.post(
  "/admin/categories",
  requireAdmin,
  async (req, res): Promise<void> => {
    const parsed = CreateAdminCategoryBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    if (!validSlug(parsed.data.slug)) {
      res.status(400).json({
        error: "Use lowercase letters, numbers, and hyphens in the category URL.",
      });
      return;
    }
    const [created] = await db
      .insert(categoriesTable)
      .values(parsed.data)
      .returning();
    res
      .status(201)
      .json(
        CreateAdminCategoryResponse.parse({
          ...created,
          productCount: 0,
        }),
      );
  },
);

router.patch(
  "/admin/categories/:id",
  requireAdmin,
  async (req, res): Promise<void> => {
    const params = UpdateAdminCategoryParams.safeParse(req.params);
    const parsed = UpdateAdminCategoryBody.safeParse(req.body);
    if (!params.success) {
      res.status(400).json({
        error: params.error.message,
      });
      return;
    }
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.message,
      });
      return;
    }
    if (Object.keys(parsed.data).length === 0) {
      res.status(400).json({ error: "Provide at least one field to update." });
      return;
    }
    if (parsed.data.slug && !validSlug(parsed.data.slug)) {
      res.status(400).json({
        error: "Use lowercase letters, numbers, and hyphens in the category URL.",
      });
      return;
    }

    const [updated] = await db
      .update(categoriesTable)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(categoriesTable.id, params.data.id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: "Category not found." });
      return;
    }
    const categories = await listCategories(true);
    res.json(
      UpdateAdminCategoryResponse.parse(
        categories.find((category) => category.id === updated.id),
      ),
    );
  },
);

router.delete(
  "/admin/categories/:id",
  requireAdmin,
  async (req, res): Promise<void> => {
    const params = DeleteAdminCategoryParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const [usage] = await db
      .select({ value: count() })
      .from(productsTable)
      .where(eq(productsTable.categoryId, params.data.id));
    if ((usage?.value ?? 0) > 0) {
      res.status(409).json({
        error: "Move or delete products in this category before removing it.",
      });
      return;
    }
    const [deleted] = await db
      .delete(categoriesTable)
      .where(eq(categoriesTable.id, params.data.id))
      .returning({ id: categoriesTable.id });
    if (!deleted) {
      res.status(404).json({ error: "Category not found." });
      return;
    }
    res.json(
      DeleteAdminCategoryResponse.parse({ message: "Category deleted." }),
    );
  },
);

router.post(
  "/admin/uploads/presign",
  requireAdmin,
  async (req, res): Promise<void> => {
    const parsed = CreateAdminUploadBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    try {
      const upload = createProductImageUpload(parsed.data, publicOrigin(req));
      res.json(CreateAdminUploadResponse.parse(upload));
    } catch (error) {
      if (error instanceof InvalidProductImageError) {
        res.status(400).json({ error: error.message });
        return;
      }
      req.log.error({ err: error }, "Could not prepare product image upload");
      res.status(500).json({
        error: "Could not prepare the product photo upload.",
      });
    }
  },
);

router.put(
  "/admin/uploads/local/:fileName",
  requireAdmin,
  raw({
    type: ["image/jpeg", "image/png", "image/webp"],
    limit: "8mb",
    inflate: false,
  }),
  async (req, res): Promise<void> => {
    const fileName = Array.isArray(req.params.fileName)
      ? req.params.fileName[0]
      : req.params.fileName;
    const contentType =
      req.get("content-type")?.split(";")[0]?.trim().toLowerCase() ?? "";
    if (!fileName || !Buffer.isBuffer(req.body)) {
      res.status(400).json({ error: "The product photo upload is invalid." });
      return;
    }

    try {
      await storeProductImageUpload({
        fileName,
        contentType,
        body: req.body,
      });
      res.status(204).end();
    } catch (error) {
      if (error instanceof InvalidProductImageError) {
        res.status(400).json({ error: error.message });
        return;
      }
      if (error instanceof ProductImageAlreadyExistsError) {
        res.status(409).json({ error: error.message });
        return;
      }
      req.log.error({ err: error }, "Could not save product photo locally");
      res.status(500).json({ error: "Could not save the product photo." });
    }
  },
);

export default router;
