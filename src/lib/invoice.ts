import "server-only";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { Invoice, Order, OrderItem, Payment } from "@prisma/client";
import { pdfSafe } from "@/lib/pdf-text";

const rupees = (p: number) => `INR ${(p / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export async function renderInvoicePdf(order: Order & { items: OrderItem[]; invoice: Invoice; payments: Payment[] }, seller: { name: string; address: string; email: string }) {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595, 842]);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const maroon = rgb(0.48, 0.12, 0.12);
  const t = (s: string, x: number, y: number, o: { size?: number; f?: typeof font; color?: ReturnType<typeof rgb> } = {}) => page.drawText(pdfSafe(s), { x, y, size: o.size ?? 10, font: o.f ?? font, color: o.color ?? rgb(0.15, 0.13, 0.12) });

  t(seller.name, 50, 790, { size: 20, f: bold, color: maroon });
  t(seller.address, 50, 772);
  t(seller.email, 50, 758);
  t("TAX INVOICE / RECEIPT", 380, 790, { size: 12, f: bold });
  t(`Invoice: ${order.invoice.number}`, 380, 772);
  t(`Order: ${order.number}`, 380, 758);
  t(`Date: ${order.invoice.issuedAt.toLocaleDateString("en-IN", { dateStyle: "medium" })}`, 380, 744);
  page.drawLine({ start: { x: 50, y: 725 }, end: { x: 545, y: 725 }, thickness: 1, color: maroon });
  t("Billed to", 50, 705, { f: bold });
  t(order.invoice.billingName, 50, 690);
  t(order.invoice.billingEmail, 50, 676);

  let y = 630;
  page.drawRectangle({ x: 50, y: y - 6, width: 495, height: 22, color: rgb(0.96, 0.93, 0.87) });
  t("Description", 58, y, { f: bold });
  t("Amount", 470, y, { f: bold });
  y -= 26;
  for (const item of order.items) {
    t(item.title.slice(0, 70), 58, y);
    t(rupees(item.unitPrice), 450, y);
    y -= 20;
  }
  y -= 10;
  const row = (label: string, amount: number, b = false) => {
    t(label, 330, y, { f: b ? bold : font });
    t(rupees(amount), 450, y, { f: b ? bold : font });
    y -= 18;
  };
  row("Subtotal", order.subtotal);
  if (order.discount) row("Discount", -order.discount);
  if (order.tax) row("GST", order.tax);
  row("Total paid", order.total, true);
  const p = order.payments.find((x) => x.status === "CAPTURED");
  y -= 20;
  if (p) t(`Payment reference: ${p.providerPaymentId} (${p.provider}${p.method ? `, ${p.method}` : ""})`, 50, y, { size: 9 });
  t("This is a computer-generated document.", 50, 60, { size: 8, color: rgb(0.45, 0.4, 0.35) });
  return pdf.save();
}
