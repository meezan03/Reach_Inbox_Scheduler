import { google } from "googleapis";

import { prisma } from "../config/prisma";

import { createGmailOAuthClient } from "./gmail-oauth.service";
import { decryptRefreshToken } from "./gmail-token.service";

function encodeHeader(value: string): string {
  return `=?UTF-8?B?${Buffer.from(value, "utf8").toString("base64")}?=`;
}

function validateHeader(value: string, field: string) {
  if (!value || /[\r\n]/.test(value)) {
    throw new Error(`Invalid email ${field}.`);
  }
}

export async function sendEmail(
  recipient: string,
  subject: string,
  body: string,
  senderId: string,
) {
  validateHeader(recipient, "recipient");
  validateHeader(subject, "subject");

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
    throw new Error("Invalid recipient email address.");
  }

  const connection = await prisma.gmailConnection.findUnique({
    where: { userId: senderId },
  });

  if (!connection) {
    throw new Error(
      "Gmail is not connected for this ReachInbox user. Connect your Gmail account first.",
    );
  }

  const refreshToken = decryptRefreshToken({
    encryptedRefreshToken: connection.encryptedRefreshToken,
    encryptionIv: connection.encryptionIv,
    encryptionTag: connection.encryptionTag,
  });

  const oauth2Client = createGmailOAuthClient();

  oauth2Client.setCredentials({
    refresh_token: refreshToken,
  });

  const gmail = google.gmail({
    version: "v1",
    auth: oauth2Client,
  });

  const encodedBody = Buffer.from(body, "utf8").toString("base64");

  const mimeMessage = [
    `From: ${connection.email}`,
    `To: ${recipient}`,
    `Subject: ${encodeHeader(subject)}`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    encodedBody,
  ].join("\r\n");

  const raw = Buffer.from(mimeMessage, "utf8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

  const response = await gmail.users.messages.send({
    userId: "me",
    requestBody: { raw },
  });

  if (!response.data.id) {
    throw new Error("Gmail API did not return a message ID.");
  }

  return {
    messageId: response.data.id,
    previewUrl: null,
  };
}

export async function verifyEmailService(senderId: string): Promise<boolean> {
  try {
    const connection = await prisma.gmailConnection.findUnique({
      where: { userId: senderId },
    });

    if (!connection) return false;

    const refreshToken = decryptRefreshToken({
      encryptedRefreshToken: connection.encryptedRefreshToken,
      encryptionIv: connection.encryptionIv,
      encryptionTag: connection.encryptionTag,
    });

    const oauth2Client = createGmailOAuthClient();

    oauth2Client.setCredentials({
      refresh_token: refreshToken,
    });

    const gmail = google.gmail({
      version: "v1",
      auth: oauth2Client,
    });

    await gmail.users.getProfile({ userId: "me" });

    return true;
  } catch (error) {
    console.error(
      "Gmail service verification failed:",
      error instanceof Error ? error.message : "Unknown error",
    );

    return false;
  }
}
