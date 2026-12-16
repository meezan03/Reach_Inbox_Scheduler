import { createCipheriv, createDecipheriv, randomBytes } from "crypto";
import { env } from "../config/env";

function getEncryptionKey(): Buffer {
  const key = env.GMAIL_TOKEN_ENCRYPTION_KEY;

  if (!key || !/^[0-9a-fA-F]{64}$/.test(key)) {
    throw new Error(
      "GMAIL_TOKEN_ENCRYPTION_KEY must be a valid 64-character hexadecimal key.",
    );
  }

  return Buffer.from(key, "hex");
}

export function encryptSlackToken(token: string) {
  if (!token) {
    throw new Error("Slack bot token cannot be empty.");
  }

  const iv = randomBytes(12);

  const cipher = createCipheriv("aes-256-gcm", getEncryptionKey(), iv);

  const encrypted = Buffer.concat([
    cipher.update(token, "utf8"),
    cipher.final(),
  ]);

  const authTag = cipher.getAuthTag();

  return {
    encryptedBotToken: encrypted.toString("hex"),
    encryptionIv: iv.toString("hex"),
    encryptionTag: authTag.toString("hex"),
  };
}

export function decryptSlackToken(data: {
  encryptedBotToken: string;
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
    decipher.update(Buffer.from(data.encryptedBotToken, "hex")),
    decipher.final(),
  ]);

  return decrypted.toString("utf8");
}
