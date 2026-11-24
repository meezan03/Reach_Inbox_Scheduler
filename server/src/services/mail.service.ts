import { Resend } from "resend";
import { env } from "../config/env";

if (!env.RESEND_API_KEY || !env.RESEND_FROM_EMAIL) {
  throw new Error("RESEND_API_KEY and RESEND_FROM_EMAIL must be configured");
}

const resend = new Resend(env.RESEND_API_KEY);

export async function sendEmail(
  recipient: string,
  subject: string,
  body: string,
) {
  const { data, error } = await resend.emails.send({
    from: env.RESEND_FROM_EMAIL,
    to: recipient,
    subject,
    text: body,
  });

  if (error) {
    throw new Error(`Resend email failed: ${error.message}`);
  }

  return {
    messageId: data?.id,
    previewUrl: null,
  };
}

export async function verifyEmailService() {
  if (!env.RESEND_API_KEY || !env.RESEND_FROM_EMAIL) {
    throw new Error("Resend configuration is missing");
  }

  console.log("Resend email service configured successfully!");
}
