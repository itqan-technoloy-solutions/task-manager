// Email via SMTP (nodemailer). Optional: if SMTP_HOST is not set, nothing is
// sent and callers carry on. Sending never throws to the caller.
import nodemailer from "nodemailer";

let transporter = null;

const getTransporter = () => {
  if (!process.env.SMTP_HOST) return null;
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT) || 587;
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        : undefined,
    });
  }
  return transporter;
};

export const mailEnabled = () => Boolean(process.env.SMTP_HOST);

export const escapeHtml = (s = "") =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const appUrl = () => (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");

// Wraps plain text in a simple branded layout. `link` is an app path.
export const layout = (heading, text, link) => `
  <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#111">
    <h2 style="color:#1d4ed8">${escapeHtml(heading)}</h2>
    <p style="white-space:pre-line;line-height:1.5">${escapeHtml(text)}</p>
    ${
      link
        ? `<p><a href="${appUrl()}${link}" style="background:#1d4ed8;color:#fff;padding:10px 16px;border-radius:6px;text-decoration:none">Open Itqan TS</a></p>`
        : ""
    }
    <p style="color:#888;font-size:12px">Sent by Itqan TS</p>
  </div>`;

// to: one address or a list. Returns { sent, reason? }.
export const sendMail = async ({ to, subject, html }) => {
  const t = getTransporter();
  const recipients = [].concat(to).filter(Boolean);
  if (!t) return { sent: false, reason: "Email is not configured (SMTP_HOST missing)." };
  if (!recipients.length) return { sent: false, reason: "No recipients." };
  try {
    await t.sendMail({
      from: process.env.MAIL_FROM || process.env.SMTP_USER,
      // Bulk mail goes as BCC so recipients don't see each other.
      ...(recipients.length > 1 ? { bcc: recipients } : { to: recipients[0] }),
      subject,
      html,
    });
    return { sent: true };
  } catch (err) {
    console.error("Email failed:", err.message);
    return { sent: false, reason: err.message };
  }
};
