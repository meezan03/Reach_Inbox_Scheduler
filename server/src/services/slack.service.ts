import { prisma } from "../config/prisma";
import { env } from "../config/env";
import { encryptSlackToken, decryptSlackToken } from "./slack-token.service";

interface SlackApiResponse {
  ok: boolean;
  error?: string;
}

interface SlackOAuthResponse extends SlackApiResponse {
  access_token?: string;
  bot_user_id?: string;
  scope?: string;
  team?: {
    id?: string;
    name?: string;
  };
}

function formatDuration(milliseconds: number): string {
  const minutes = Math.ceil(milliseconds / 60000);

  if (minutes >= 60) {
    return `${Math.ceil(minutes / 60)} hour(s)`;
  }

  return `${Math.max(minutes, 1)} minute(s)`;
}

// Exchange OAuth authorization code for a Slack bot token.
export async function exchangeSlackCode(code: string) {
  const response = await fetch("https://slack.com/api/oauth.v2.access", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      client_id: env.SLACK_CLIENT_ID,
      client_secret: env.SLACK_CLIENT_SECRET,
      code,
      redirect_uri: env.SLACK_REDIRECT_URI,
    }),
  });

  const data = (await response.json()) as SlackOAuthResponse;

  if (!response.ok || !data.ok || !data.access_token || !data.team?.id) {
    throw new Error(data.error || "Slack OAuth token exchange failed");
  }

  return {
    botToken: data.access_token,
    botUserId: data.bot_user_id ?? null,
    scope: data.scope ?? null,
    teamId: data.team.id,
    teamName: data.team.name ?? null,
  };
}

// Encrypt and save Slack workspace connection in PostgreSQL.
export async function saveSlackConnection(
  userId: string,
  connection: {
    botToken: string;
    botUserId: string | null;
    scope: string | null;
    teamId: string;
    teamName: string | null;
  },
) {
  const encrypted = encryptSlackToken(connection.botToken);

  const safeConnection = {
    encryptedBotToken: encrypted.encryptedBotToken,
    encryptionIv: encrypted.encryptionIv,
    encryptionTag: encrypted.encryptionTag,
    botUserId: connection.botUserId,
    scope: connection.scope,
    teamId: connection.teamId,
    teamName: connection.teamName,
  };

  return prisma.slackConnection.upsert({
    where: { userId },
    update: safeConnection,
    create: {
      ...safeConnection,
      userId,
    },
  });
}

// Send a notification when an email reaches its rate limit.
export async function sendSlackRateLimitNotification(
  senderId: string,
  emailId: string,
  retryAfterMs: number,
): Promise<boolean> {
  try {
    if (!env.SLACK_NOTIFICATION_CHANNEL_ID) {
      console.log("Slack notification skipped: channel ID missing.");
      return false;
    }

    const connection = await prisma.slackConnection.findUnique({
      where: { userId: senderId },
    });

    if (!connection) {
      console.log("Slack notification skipped: Slack is not connected.");
      return false;
    }

    const botToken = decryptSlackToken({
      encryptedBotToken: connection.encryptedBotToken,
      encryptionIv: connection.encryptionIv,
      encryptionTag: connection.encryptionTag,
    });

    const response = await fetch("https://slack.com/api/chat.postMessage", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${botToken}`,
        "Content-Type": "application/json; charset=utf-8",
      },
      body: JSON.stringify({
        channel: env.SLACK_NOTIFICATION_CHANNEL_ID,
        text:
          `⚠️ *ReachInbox rate limit reached*\n` +
          `Email ID: \`${emailId}\`\n` +
          `Sender ID: \`${senderId}\`\n` +
          `The email has been rescheduled. ` +
          `Expected retry in approximately ${formatDuration(retryAfterMs)}.`,
        unfurl_links: false,
      }),
    });

    const result = (await response.json()) as SlackApiResponse;

    if (!response.ok || !result.ok) {
      console.error(
        "Slack notification failed:",
        result.error || response.statusText,
      );
      return false;
    }

    console.log("Slack rate-limit notification sent successfully.");
    return true;
  } catch (error) {
    // Slack failures must never interrupt email processing.
    console.error("Slack notification error:", error);
    return false;
  }
}


// Send a test notification to verify Slack delivery.
export async function sendSlackTestNotification(
  userId: string,
): Promise<{ success: boolean; message: string }> {
  try {
    if (!env.SLACK_NOTIFICATION_CHANNEL_ID) {
      return {
        success: false,
        message: "Slack notification channel is not configured.",
      };
    }

    const connection = await prisma.slackConnection.findUnique({
      where: { userId },
    });

    if (!connection) {
      return {
        success: false,
        message: "Please connect your Slack workspace first.",
      };
    }

    const botToken = decryptSlackToken({
      encryptedBotToken: connection.encryptedBotToken,
      encryptionIv: connection.encryptionIv,
      encryptionTag: connection.encryptionTag,
    });

    const response = await fetch("https://slack.com/api/chat.postMessage", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${botToken}`,
        "Content-Type": "application/json; charset=utf-8",
      },
      body: JSON.stringify({
        channel: env.SLACK_NOTIFICATION_CHANNEL_ID,
        text:
          "✅ *ReachInbox Slack Integration Test*\n" +
          "Your Slack workspace is successfully connected. " +
          "Notifications are ready to be delivered.",
        unfurl_links: false,
      }),
    });

    const result = (await response.json()) as SlackApiResponse;

    if (!response.ok || !result.ok) {
      console.error("Slack test notification failed:", result.error);

      return {
        success: false,
        message: result.error || "Slack message delivery failed.",
      };
    }

    console.log("Slack test notification sent successfully.");

    return {
      success: true,
      message: "Test notification sent successfully.",
    };
  } catch (error) {
    console.error("Slack test notification error:", error);

    return {
      success: false,
      message: "Could not send Slack test notification.",
    };
  }
}
