import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/**
 * AES-256-GCM for secrets at rest. `context` is authenticated but not stored:
 * a value copied to another account or purpose fails to decrypt.
 */
const VERSION = "v1";

function readKey(): Buffer | null {
  const key = Buffer.from(process.env.TOKEN_ENCRYPTION_KEY ?? "", "base64");
  return key.length === 32 ? key : null;
}

export function hasEncryptionKey() {
  return readKey() !== null;
}

function requireKey(): Buffer {
  const key = readKey();
  if (!key) {
    throw new Error("TOKEN_ENCRYPTION_KEY must be 32 bytes, base64-encoded.");
  }
  return key;
}

export function seal(plain: string, context: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", requireKey(), iv);
  cipher.setAAD(Buffer.from(context));
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return [VERSION, iv, cipher.getAuthTag(), data]
    .map((part) => (typeof part === "string" ? part : part.toString("base64url")))
    .join(".");
}

/** Throws if the value was altered, or sealed with another key or context. */
export function open(sealed: string, context: string): string {
  const [version, iv, tag, data] = sealed.split(".");
  if (version !== VERSION || !iv || !tag || data === undefined) {
    throw new Error("Unreadable sealed value.");
  }
  const decipher = createDecipheriv(
    "aes-256-gcm",
    requireKey(),
    Buffer.from(iv, "base64url"),
    { authTagLength: 16 }
  );
  decipher.setAAD(Buffer.from(context));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([
    decipher.update(Buffer.from(data, "base64url")),
    decipher.final(),
  ]).toString("utf8");
}
