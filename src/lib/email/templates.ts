const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function layout(title: string, body: string, cta?: { label: string; url: string }) {
  return `<!doctype html><html><body style="margin:0;background:#faf6ee;font-family:Georgia,serif;color:#2b2622">
  <table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
  <table width="560" cellpadding="0" cellspacing="0" style="background:#fffdf8;border:1px solid #eadfc8;border-radius:14px">
  <tr><td style="padding:28px 32px;border-bottom:1px solid #eadfc8;color:#7a1f1f;font-size:22px">ॐ &nbsp;Gurukul</td></tr>
  <tr><td style="padding:28px 32px;font-size:16px;line-height:1.6">
    <h1 style="font-size:22px;color:#7a1f1f;margin:0 0 16px">${esc(title)}</h1>${body}
    ${cta ? `<p style="margin:28px 0"><a href="${cta.url}" style="background:#c2410c;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-family:Arial,sans-serif;font-size:15px">${esc(cta.label)}</a></p>
    <p style="font-size:13px;color:#7c6f62">If the button does not work, copy this link:<br>${esc(cta.url)}</p>` : ""}
  </td></tr></table></td></tr></table></body></html>`;
}

export function verificationEmail(name: string | null, url: string) {
  const greet = `Namaste${name ? ` ${name}` : ""},`;
  return {
    subject: "Verify your email address",
    html: layout("Verify your email", `<p>${esc(greet)}</p><p>Please confirm your email address to begin your learning journey. This link is valid for 24 hours.</p>`, { label: "Verify email", url }),
    text: `${greet}\n\nConfirm your email address (valid for 24 hours):\n${url}`,
  };
}

export function passwordResetEmail(name: string | null, url: string) {
  const greet = `Namaste${name ? ` ${name}` : ""},`;
  return {
    subject: "Reset your password",
    html: layout("Reset your password", `<p>${esc(greet)}</p><p>We received a request to reset your password. This link is valid for 30 minutes. If you did not request this, you can ignore this email.</p>`, { label: "Reset password", url }),
    text: `${greet}\n\nReset your password (valid for 30 minutes):\n${url}\n\nIf you did not request this, ignore this email.`,
  };
}

export function receiptEmail(name: string | null, orderNumber: string, total: string, url: string) {
  return {
    subject: `Payment received — order ${orderNumber}`,
    html: layout("Thank you for your purchase", `<p>Namaste${name ? ` ${esc(name)}` : ""},</p><p>We have received your payment of <strong>${esc(total)}</strong> for order <strong>${esc(orderNumber)}</strong>. Your access is now active.</p>`, { label: "View invoice", url }),
    text: `Payment of ${total} received for order ${orderNumber}. Invoice: ${url}`,
  };
}

export function announcementEmail(title: string, body: string, url: string) {
  return {
    subject: title,
    html: layout(title, body.split(/\n{2,}/).map((p) => `<p>${esc(p)}</p>`).join(""), { label: "Open Gurukul", url }),
    text: `${title}\n\n${body}\n\n${url}`,
  };
}

export function contactNotificationEmail(name: string, email: string, subject: string, message: string) {
  return {
    subject: `[Contact] ${subject || "New message"} — ${name}`,
    html: layout("New contact message", `<p><strong>${esc(name)}</strong> &lt;${esc(email)}&gt;</p><p>${esc(message)}</p>`),
    text: `${name} <${email}>\n\n${message}`,
  };
}
