import nodemailer from "nodemailer";

async function createEtherealAccount() {
  try {
    const account = await nodemailer.createTestAccount();

    console.log("\nEthereal SMTP account created:\n");
    console.log("SMTP Host:", account.smtp.host);
    console.log("SMTP Port:", account.smtp.port);
    console.log("SMTP User:", account.user);
    console.log("SMTP Password:", account.pass);
    console.log("Web Inbox:", account.web);
  } catch (error) {
    console.error("Could not create Ethereal account:", error);
  }
}

createEtherealAccount();
