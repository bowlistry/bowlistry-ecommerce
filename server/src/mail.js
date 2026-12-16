import nodemailer from "nodemailer";
import { env } from "./config.js";
import { Mail } from "./models.js";
import { encrypt, decrypt } from "./security.js";
const transport = nodemailer.createTransport({
  host: env.SMTP_HOST,
  port: env.SMTP_PORT,
  secure: env.SMTP_SECURE === "true",
  auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
  requireTLS: env.SMTP_SECURE !== "true",
  connectionTimeout: 10000,
  socketTimeout: 15000,
});
const e = (x) =>
  String(x ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const templates = {
  welcome: [
    "Welcome to Bowlistry",
    "Discover everyday essentials and extraordinary finds.",
  ],
  verify: [
    "Verify your email",
    "Confirm your email address to unlock your account.",
  ],
  reset: [
    "Reset your password",
    "Use the secure link within 30 minutes. If you did not request this, ignore this message.",
  ],
  order: ["Order confirmed", "Thank you for shopping with Bowlistry."],
  payment: ["Payment received", "Your payment has been recorded successfully."],
  paymentFailed: [
    "Payment not completed",
    "Your payment was not confirmed. Please check your order status.",
  ],
  shipped: ["Your order is on the way", "Track your delivery in your account."],
  delivered: ["Your order has arrived", "We hope you love your finds."],
  admin: [
    "Payment needs review",
    "A payment arrived for an order that had already expired or been cancelled. Review it in the admin dashboard and refund or fulfil it.",
  ],
  newOrder: [
    "New paid order",
    "A customer has paid for a new order. Open the admin dashboard to fulfil it.",
  ],
  cod: [
    "Confirm cash on delivery",
    "Enter the verification code to authorize your COD order.",
  ],
  cancelled: ["Order cancelled", "Your order has been cancelled."],
};
export function render(template, data) {
  const [title, body] = templates[template];
  const link = data.link
    ? '<p><a style="background:#38245b;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none" href="' +
      e(data.link) +
      '">Continue securely</a></p>'
    : "";
  return {
    subject: title,
    text:
      title +
      "\n" +
      body +
      "\n" +
      (data.code ?? data.orderId ?? "") +
      "\n" +
      (data.link ?? ""),
    html:
      '<!doctype html><html><body style="background:#fff9ee;font-family:Arial;padding:30px;color:#38245b"><div style="max-width:600px;background:white;padding:32px;margin:auto;border-radius:20px"><h1>Bowlistry</h1><hr style="border:1px solid #ffbb45"><h2>' +
      e(title) +
      "</h2><p>" +
      e(body) +
      "</p><p>" +
      e(data.code ?? data.orderId ?? "") +
      "</p>" +
      link +
      '<p style="color:#555">Everyday essentials. Extraordinary finds.</p></div></body></html>',
  };
}
export async function enqueue(key, to, template, data = {}, session) {
  await Mail.updateOne(
    { key },
    {
      $setOnInsert: {
        key,
        to,
        template,
        data: encrypt(JSON.stringify(data)),
        status: "queued",
        nextRun: new Date(),
      },
    },
    { upsert: true, session },
  );
}
export async function workMail() {
  if (!env.SMTP_USER || !env.SMTP_PASS) return;
  const now = new Date();
  const m = await Mail.findOneAndUpdate(
    {
      $or: [
        { status: "queued", nextRun: { $lte: now } },
        { status: "sending", leaseUntil: { $lt: now } },
      ],
    },
    {
      $set: { status: "sending", leaseUntil: new Date(Date.now() + 60000) },
      $inc: { attempts: 1 },
    },
    { returnDocument: "after" },
  );
  if (!m) return;
  try {
    await transport.sendMail({
      from: env.MAIL_FROM,
      to: m.to,
      ...render(m.template, JSON.parse(decrypt(m.data))),
      messageId: "<" + m._id + "@" + new URL(env.APP_ORIGIN).hostname + ">",
    });
    await Mail.updateOne(
      { _id: m._id, attempts: m.attempts },
      { $set: { status: "sent" }, $unset: { data: 1, to: 1, leaseUntil: 1 } },
    );
  } catch (err) {
    await Mail.updateOne(
      { _id: m._id, attempts: m.attempts },
      {
        $set: {
          status: m.attempts >= 6 ? "failed" : "queued",
          errorCode: String(err.code ?? "SMTP_FAILURE").slice(0, 80),
          nextRun: new Date(
            Date.now() + Math.min(3600000, 1000 * 2 ** m.attempts * 30),
          ),
        },
        $unset: { leaseUntil: 1 },
      },
    );
  }
}
