import { createCipheriv, createDecipheriv, randomBytes } from "crypto";

import { env } from "../config/env";

// Convert the 64-character hexadecimal key into 32 bytes.
function getEncryptionKey(): Buffer {
  const key = env.GMAIL_TOKEN_ENCRYPTION_KEY;

  if (!key || !/^[0-9a-fA-F]{64}$/.test(key)) {
    throw new Error(
      "GMAIL_TOKEN_ENCRYPTION_KEY must be a valid 64-character hexadecimal key.",
    );
  }

  return Buffer.from(key, "hex");
}

// Encrypt Gmail refresh token using AES-256-GCM.
export function encryptRefreshToken(token: string) {
  if (!token) {
    throw new Error("Refresh token cannot be empty.");
  }

  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", getEncryptionKey(), iv);

  const encrypted = Buffer.concat([
    cipher.update(token, "utf8"),
    cipher.final(),
  ]);

  const authTag = cipher.getAuthTag();

  return {
    encryptedRefreshToken: encrypted.toString("hex"),
    encryptionIv: iv.toString("hex"),
    encryptionTag: authTag.toString("hex"),
  };
}

// Decrypt the stored Gmail refresh token.
export function decryptRefreshToken(data: {
  encryptedRefreshToken: string;
  encryptionIv: string;
  encryptionTag: string;
}): string {
  const decipher = createDecipheriv(
    "aes-256-gcm",
    getEncryptionKey(),
    Buffer.from(data.encryptionIv, "hex"),
  );

  decipher.setAuthTag(Buffer.from(data.encryptionTag, "hex"));

  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(data.encryptedRefreshToken, "hex")),
    decipher.final(),
  ]);

  return decrypted.toString("utf8");
}
