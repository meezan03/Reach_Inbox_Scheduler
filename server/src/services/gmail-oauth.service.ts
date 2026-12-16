import { google } from "googleapis";
import { env } from "../config/env";

// Create the Google OAuth2 client.
export function createGmailOAuthClient() {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
    throw new Error("Google OAuth credentials are not configured.");
  }

  return new google.auth.OAuth2(
    env.GOOGLE_CLIENT_ID,
    env.GOOGLE_CLIENT_SECRET,
    env.GMAIL_REDIRECT_URI,
  );
}

// Generate the Google authorization URL.
export function getGmailAuthorizationUrl(state: string) {
  const oauth2Client = createGmailOAuthClient();

  return oauth2Client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: true,
    scope: ["openid", "email", "https://www.googleapis.com/auth/gmail.send"],
    state,
  });
}

// Exchange Google's authorization code for tokens.
export async function exchangeGmailAuthorizationCode(code: string) {
  if (!code) {
    throw new Error("Google authorization code is missing.");
  }

  const oauth2Client = createGmailOAuthClient();

  const { tokens } = await oauth2Client.getToken(code);

  oauth2Client.setCredentials(tokens);

  return {
    oauth2Client,
    tokens,
  };
}

// Get the email address of the authorized Google account.
export async function getAuthorizedGmailAddress(
  oauth2Client: ReturnType<typeof createGmailOAuthClient>,
): Promise<string> {
  const oauth2 = google.oauth2({
    auth: oauth2Client,
    version: "v2",
  });

  const { data } = await oauth2.userinfo.get();

  if (!data.email || data.verified_email !== true) {
    throw new Error("Could not verify the authorized Gmail account.");
  }

  return data.email.toLowerCase();
}
