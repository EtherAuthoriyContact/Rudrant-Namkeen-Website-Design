import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { NextFunction, Request, Response } from "express";

export const ADMIN_COOKIE_NAME = "rudrant_admin";
export const ADMIN_SESSION_MAX_AGE_MS = 8 * 60 * 60 * 1000;

type SessionPayload = {
  email: string;
  expiresAt: number;
  nonce: string;
};

function signingSecret(): string | null {
  const secret = process.env.SESSION_SECRET;
  return secret && secret.length >= 32 ? secret : null;
}

function configuredEmail(): string | null {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  return email || null;
}

function signature(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

export function hasAdminCredentials(): boolean {
  return Boolean(
    configuredEmail() &&
      process.env.ADMIN_PASSWORD_HASH &&
      signingSecret(),
  );
}

export function makeAdminSession(email: string): string | null {
  const secret = signingSecret();
  if (!secret) return null;

  const payload: SessionPayload = {
    email: email.trim().toLowerCase(),
    expiresAt: Date.now() + ADMIN_SESSION_MAX_AGE_MS,
    nonce: randomBytes(16).toString("base64url"),
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${encoded}.${signature(encoded, secret)}`;
}

export function readAdminSession(token?: string): string | null {
  const secret = signingSecret();
  if (!secret || !token) return null;

  const [encoded, suppliedSignature, extra] = token.split(".");
  if (!encoded || !suppliedSignature || extra !== undefined) return null;

  const expectedSignature = Buffer.from(signature(encoded, secret));
  const actualSignature = Buffer.from(suppliedSignature);
  if (
    expectedSignature.length !== actualSignature.length ||
    !timingSafeEqual(expectedSignature, actualSignature)
  ) {
    return null;
  }

  try {
    const payload = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    ) as SessionPayload;
    if (
      payload.email !== configuredEmail() ||
      !Number.isFinite(payload.expiresAt) ||
      payload.expiresAt <= Date.now() ||
      typeof payload.nonce !== "string"
    ) {
      return null;
    }
    return payload.email;
  } catch {
    return null;
  }
}

export function requireAdmin(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (!readAdminSession(req.cookies?.[ADMIN_COOKIE_NAME])) {
    res.status(401).json({ error: "Admin sign-in required." });
    return;
  }
  next();
}
