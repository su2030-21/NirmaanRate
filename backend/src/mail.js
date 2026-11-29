// Account emails (password reset, email confirmation).
// Development/test: the message is printed (and kept in `outbox` for tests). Production: Resend's HTTP API
// (free plan) using RESEND_API_KEY and MAIL_FROM; the server refuses to start without them.
const { DEV } = require("./auth");

const outbox = [];
if (!DEV && (!process.env.RESEND_API_KEY || !process.env.MAIL_FROM)) {
  throw new Error("RESEND_API_KEY and MAIL_FROM are required in production (password reset and email confirmation)");
}
const APP_URL = (process.env.FRONTEND_ORIGIN || "http://localhost:3000").split(",")[0].trim();

async function sendMail(to, subject, text) {
  if (DEV) {
    outbox.push({ to, subject, text });
    if (process.env.NODE_ENV !== "test") console.log(`\n[email to ${to}] ${subject}\n${text}\n`);
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({ from: process.env.MAIL_FROM, to, subject, text }),
  });
  if (!res.ok) throw new Error(`email not sent: ${res.status}`);
}

module.exports = { sendMail, outbox, APP_URL };
