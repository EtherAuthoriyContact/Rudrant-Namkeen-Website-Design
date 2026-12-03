import { mkdir, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { dirname, resolve } from "node:path";

const uploadLimitBytes = 8 * 1024 * 1024;
const supportedTypes = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
]);

function workspaceRoot(): string {
  let current = resolve(process.cwd());
  for (let depth = 0; depth < 6; depth += 1) {
    if (existsSync(resolve(current, "pnpm-workspace.yaml"))) return current;
    const parent = dirname(current);
    if (parent === current) break;
    current = parent;
  }
  throw new Error("Could not locate the Rudrant workspace root for product photos.");
}

const imageDirectory = () => {
  const configuredDirectory = process.env.LOCAL_UPLOADS_DIR?.trim();
  return configuredDirectory
    ? resolve(configuredDirectory)
    : resolve(workspaceRoot(), "artifacts/rudrant-shop/public/uploads/products");
};

export class InvalidProductImageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidProductImageError";
  }
}

export class ProductImageAlreadyExistsError extends Error {
  constructor() {
    super("This upload has already been saved.");
    this.name = "ProductImageAlreadyExistsError";
  }
}

function hasValidSignature(contentType: string, body: Buffer): boolean {
  if (contentType === "image/jpeg") {
    return body.length >= 3 && body[0] === 0xff && body[1] === 0xd8 && body[2] === 0xff;
  }
  if (contentType === "image/png") {
    return (
      body.length >= 8 &&
      body.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    );
  }
  if (contentType === "image/webp") {
    return (
      body.length >= 12 &&
      body.toString("ascii", 0, 4) === "RIFF" &&
      body.toString("ascii", 8, 12) === "WEBP"
    );
  }
  return false;
}

function validFileName(fileName: string): boolean {
  return /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.(jpg|png|webp)$/i.test(
    fileName,
  );
}

export function createProductImageUpload(
  input: { contentType: string; size: number },
  origin: string,
) {
  const extension = supportedTypes.get(input.contentType);
  if (!extension) {
    throw new InvalidProductImageError("Choose a JPEG, PNG, or WebP image.");
  }
  if (
    !Number.isInteger(input.size) ||
    input.size < 1 ||
    input.size > uploadLimitBytes
  ) {
    throw new InvalidProductImageError("Image files must be 8 MB or smaller.");
  }

  const fileName = `${randomUUID()}.${extension}`;
  return {
    uploadUrl: new URL(`/api/admin/uploads/local/${fileName}`, origin).toString(),
    publicUrl: new URL(`/uploads/products/${fileName}`, origin).toString(),
    objectKey: `products/${fileName}`,
  };
}

export async function storeProductImageUpload(input: {
  fileName: string;
  contentType: string;
  body: Buffer;
}): Promise<void> {
  const extension = supportedTypes.get(input.contentType);
  if (!extension || !validFileName(input.fileName)) {
    throw new InvalidProductImageError("This product photo upload is invalid.");
  }
  if (!input.fileName.toLowerCase().endsWith(`.${extension}`)) {
    throw new InvalidProductImageError("The photo type does not match its file name.");
  }
  if (
    input.body.length < 1 ||
    input.body.length > uploadLimitBytes ||
    !hasValidSignature(input.contentType, input.body)
  ) {
    throw new InvalidProductImageError(
      "Choose a valid JPEG, PNG, or WebP image under 8 MB.",
    );
  }

  const directory = imageDirectory();
  const filePath = resolve(directory, input.fileName);
  await mkdir(directory, { recursive: true, mode: 0o755 });
  try {
    await writeFile(filePath, input.body, { flag: "wx", mode: 0o644 });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "EEXIST"
    ) {
      throw new ProductImageAlreadyExistsError();
    }
    throw error;
  }
}
