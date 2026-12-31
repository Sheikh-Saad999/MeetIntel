// Sends e-mail through a Gmail account (free): set GMAIL_USER and GMAIL_APP_PASSWORD (a Google "App password", not the normal password)
// in Vercel. Nothing else is needed. The address is the visible sender; replies go to the person who pressed the button.
import nodemailer from "nodemailer";

let injected = null;                      // tests replace the real transport
export const setTransportForTests = (t) => { injected = t; };

const clean = () => ({
  user: (process.env.GMAIL_USER || "").trim(),
  pass: (process.env.GMAIL_APP_PASSWORD || "").replace(/\s+/g, ""),   // Google shows the app password in groups of four letters
});
export const isConfigured = () => !!injected || (!!clean().user && !!clean().pass);
export const senderAddress = () => (injected ? "noreply@test.local" : clean().user);

let cached = null;
const transport = () => {
  if (injected) return injected;
  if (!cached) {
    const { user, pass } = clean();
    cached = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user, pass } });
  }
  return cached;
};

export async function sendMail({ fromName, to, bcc, subject, html, text, replyTo }) {
  const from = `"${String(fromName || "MeetIntel").replace(/["\r\n<>]/g, "")}" <${senderAddress()}>`;
  return transport().sendMail({ from, to, bcc, subject: String(subject).replace(/[\r\n]+/g, " ").slice(0, 200), html, text, replyTo });
}

// turns a mail-server failure into something a person can act on
export function explainMailError(e) {
  const m = String(e?.message || e || "");
  if (/Invalid login|Username and Password not accepted|535|EAUTH/i.test(m)) return "The e-mail account was refused. Check GMAIL_USER and GMAIL_APP_PASSWORD in Vercel (it must be an App password).";
  if (/ETIMEDOUT|ECONNREFUSED|ENOTFOUND|ESOCKET|ECONNECTION/i.test(m)) return "The mail server could not be reached. Please try again.";
  if (/quota|rate|limit|550-5\.4\.5|421/i.test(m)) return "The sending account reached its daily limit. Try again tomorrow.";
  return "The e-mail could not be sent.";
}
