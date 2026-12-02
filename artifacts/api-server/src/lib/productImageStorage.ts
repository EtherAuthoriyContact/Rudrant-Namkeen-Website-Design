import { randomUUID } from "node:crypto";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const uploadLimitBytes = 8 * 1024 * 1024;
const supportedTypes = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
]);

export class StorageConfigurationError extends Error {
  constructor() {
    super("S3-compatible image storage is not configured.");
    this.name = "StorageConfigurationError";
  }
}

export class InvalidProductImageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidProductImageError";
  }
}

function storageConfig() {
  const bucket = process.env.S3_BUCKET?.trim();
  const accessKeyId = process.env.S3_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY;
  const publicBaseUrl = process.env.S3_PUBLIC_BASE_URL?.trim().replace(/\/+$/, "");
  const region = process.env.S3_REGION?.trim() || "auto";

  if (!bucket || !accessKeyId || !secretAccessKey || !publicBaseUrl) {
    throw new StorageConfigurationError();
  }

  return {
    bucket,
    accessKeyId,
    secretAccessKey,
    publicBaseUrl,
    region,
    endpoint: process.env.S3_ENDPOINT?.trim() || undefined,
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE === "true",
  };
}

let client: S3Client | undefined;

function getClient() {
  const config = storageConfig();
  client ??= new S3Client({
    region: config.region,
    endpoint: config.endpoint,
    forcePathStyle: config.forcePathStyle,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });
  return { client, config };
}

export async function createProductImageUpload(input: {
  contentType: string;
  size: number;
}) {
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

  const { client: s3, config } = getClient();
  const objectKey = `products/${randomUUID()}.${extension}`;
  const command = new PutObjectCommand({
    Bucket: config.bucket,
    Key: objectKey,
    ContentType: input.contentType,
    ContentLength: input.size,
  });
  const uploadUrl = await getSignedUrl(s3, command, { expiresIn: 300 });
  const encodedKey = objectKey
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");

  return {
    uploadUrl,
    publicUrl: `${config.publicBaseUrl}/${encodedKey}`,
    objectKey,
  };
}
