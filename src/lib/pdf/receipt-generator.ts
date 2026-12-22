import fs from "node:fs";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb } from "pdf-lib";
import type { BusinessSettings, Order, PaymentReceiptRecord } from "@/lib/data/types";
import { formatIstDateTime } from "@/lib/notifications/service";

const FOREST = rgb(23 / 255, 63 / 255, 43 / 255); // #173F2B
const WHEAT = rgb(217 / 255, 164 / 255, 65 / 255); // #D9A441
const CHARCOAL = rgb(36 / 255, 40 / 255, 32 / 255); // #242820
const MUTED = rgb(95 / 255, 100 / 255, 90 / 255);
const LIGHT_BG = rgb(250 / 255, 247 / 255, 239 / 255); // #FAF7EF
const BORDER = rgb(222 / 255, 215 / 255, 200 / 255);

function formatPdfINR(paise: number): string {
  const rupees = paise / 100;
  return `₹${new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: paise % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(rupees)}`;
}

function wrapText(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let curr = "";
  for (const w of words) {
    if ((curr + " " + w).trim().length <= maxChars) {
      curr = (curr + " " + w).trim();
    } else {
      if (curr) lines.push(curr);
      curr = w;
    }
  }
  if (curr) lines.push(curr);
  return lines.length > 0 ? lines : ["—"];
}

export async function generateReceiptPdf(params: {
  order: Order;
  receipt: PaymentReceiptRecord;
  settings: BusinessSettings;
  siteUrl: string;
}): Promise<Uint8Array> {
  const { order, receipt, settings, siteUrl } = params;
  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);

  const fontDir = path.join(process.cwd(), "src", "lib", "pdf", "fonts");
  const regularBytes = fs.readFileSync(path.join(fontDir, "NotoSans-Regular.ttf"));
  const boldBytes = fs.readFileSync(path.join(fontDir, "NotoSans-Bold.ttf"));

  const regularFont = await pdfDoc.embedFont(regularBytes);
  const boldFont = await pdfDoc.embedFont(boldBytes);

  const page = pdfDoc.addPage([595.28, 841.89]); // A4
  const { width, height } = page.getSize();
  const margin = 42;
  let y = height - 48;

  // Top Wheat Accent Bar
  page.drawRectangle({ x: 0, y: height - 10, width, height: 10, color: WHEAT });

  // Brand Emblem Box
  page.drawRectangle({ x: margin, y: y - 34, width: 40, height: 40, color: FOREST });
  page.drawCircle({ x: margin + 20, y: y - 14, size: 10, color: WHEAT });
  page.drawText("VA", {
    x: margin + 10,
    y: y - 19,
    size: 13,
    font: boldFont,
    color: FOREST,
  });

  // Header Brand & Business Info
  page.drawText("VIRAT AATA", {
    x: margin + 52,
    y: y - 10,
    size: 20,
    font: boldFont,
    color: FOREST,
  });
  page.drawText(
    receipt.is_gst_tax_invoice ? "TAX INVOICE & PAYMENT RECEIPT" : "OFFICIAL PAYMENT RECEIPT",
    {
      x: margin + 52,
      y: y - 27,
      size: 9.5,
      font: boldFont,
      color: WHEAT,
    }
  );

  // Right status badge
  page.drawRectangle({
    x: width - margin - 178,
    y: y - 26,
    width: 178,
    height: 24,
    color: FOREST,
  });
  page.drawText("PAID — PAYMENT VERIFIED", {
    x: width - margin - 166,
    y: y - 18,
    size: 9.5,
    font: boldFont,
    color: rgb(1, 1, 1),
  });

  y -= 52;

  // Business details left + Receipt metadata right
  const addrLines = wrapText(settings.business_address || "Maharashtra, India", 46);
  let leftY = y;
  page.drawText(settings.brand_name || "VIRAT AATA", {
    x: margin,
    y: leftY,
    size: 10,
    font: boldFont,
    color: CHARCOAL,
  });
  leftY -= 14;
  for (const line of addrLines.slice(0, 2)) {
    page.drawText(line, { x: margin, y: leftY, size: 8.5, font: regularFont, color: MUTED });
    leftY -= 12;
  }
  if (settings.contact_phone) {
    page.drawText(`Phone: ${settings.contact_phone}`, {
      x: margin,
      y: leftY,
      size: 8.5,
      font: regularFont,
      color: MUTED,
    });
    leftY -= 12;
  }
  if (settings.contact_email) {
    page.drawText(`Email: ${settings.contact_email}`, {
      x: margin,
      y: leftY,
      size: 8.5,
      font: regularFont,
      color: MUTED,
    });
    leftY -= 12;
  }
  if (settings.fssai_number) {
    page.drawText(`FSSAI Reg. No.: ${settings.fssai_number}`, {
      x: margin,
      y: leftY,
      size: 8.5,
      font: boldFont,
      color: FOREST,
    });
    leftY -= 12;
  }
  if (settings.gstin && receipt.is_gst_tax_invoice) {
    page.drawText(`GSTIN: ${settings.gstin}`, {
      x: margin,
      y: leftY,
      size: 8.5,
      font: boldFont,
      color: CHARCOAL,
    });
    leftY -= 12;
  }

  let rightY = y;
  const rx = width - margin - 210;
  const metaRows: Array<[string, string]> = [
    ["Receipt No.:", receipt.receipt_number],
    ["Order ID:", order.order_number],
    ["Order Date (IST):", formatIstDateTime(order.created_at)],
    ["Payment Date (IST):", formatIstDateTime(order.payment_captured_at || receipt.issued_at)],
    ["Razorpay Payment ID:", receipt.razorpay_payment_id],
    ["Razorpay Order ID:", receipt.razorpay_order_id],
    ["Method / Currency:", `${order.payment_method_detail || "Razorpay"} / INR`],
  ];

  for (const [k, v] of metaRows) {
    page.drawText(k, { x: rx, y: rightY, size: 8, font: boldFont, color: MUTED });
    page.drawText(v.slice(0, 32), {
      x: rx + 95,
      y: rightY,
      size: 8,
      font: regularFont,
      color: CHARCOAL,
    });
    rightY -= 13;
  }

  y = Math.min(leftY, rightY) - 14;
  page.drawLine({
    start: { x: margin, y },
    end: { x: width - margin, y },
    thickness: 1,
    color: WHEAT,
  });
  y -= 18;

  // Customer & Delivery Address Box
  page.drawRectangle({
    x: margin,
    y: y - 70,
    width: width - margin * 2,
    height: 76,
    color: LIGHT_BG,
    borderColor: BORDER,
    borderWidth: 0.8,
  });
  page.drawText("BILL TO / DELIVERY DETAILS", {
    x: margin + 12,
    y: y - 12,
    size: 8.5,
    font: boldFont,
    color: FOREST,
  });
  page.drawText(
    `${order.customer_name_snapshot}   |   Mobile: ${order.customer_phone_snapshot}`,
    {
      x: margin + 12,
      y: y - 28,
      size: 9.5,
      font: boldFont,
      color: CHARCOAL,
    }
  );
  const fullAddr = [
    order.address_line,
    order.village_or_town_snapshot,
    order.taluka_snapshot,
    order.district_snapshot,
    order.shipping_address_json?.state || "Maharashtra",
    `PIN: ${order.pincode_snapshot}`,
  ]
    .filter(Boolean)
    .join(", ");
  const custAddrLines = wrapText(fullAddr, 82);
  let cy = y - 43;
  for (const l of custAddrLines.slice(0, 2)) {
    page.drawText(l, { x: margin + 12, y: cy, size: 8.5, font: regularFont, color: CHARCOAL });
    cy -= 12;
  }

  y -= 92;

  // Product Table Header
  const colX = {
    sr: margin + 8,
    name: margin + 36,
    pack: margin + 270,
    qty: margin + 345,
    unit: margin + 392,
    total: width - margin - 68,
  };

  page.drawRectangle({
    x: margin,
    y: y - 22,
    width: width - margin * 2,
    height: 24,
    color: FOREST,
  });
  const thY = y - 14;
  page.drawText("#", { x: colX.sr, y: thY, size: 8.5, font: boldFont, color: rgb(1, 1, 1) });
  page.drawText("Product", { x: colX.name, y: thY, size: 8.5, font: boldFont, color: rgb(1, 1, 1) });
  page.drawText("Pack Size", { x: colX.pack, y: thY, size: 8.5, font: boldFont, color: rgb(1, 1, 1) });
  page.drawText("Qty", { x: colX.qty, y: thY, size: 8.5, font: boldFont, color: rgb(1, 1, 1) });
  page.drawText("Unit Price", { x: colX.unit, y: thY, size: 8.5, font: boldFont, color: rgb(1, 1, 1) });
  page.drawText("Total", { x: colX.total, y: thY, size: 8.5, font: boldFont, color: rgb(1, 1, 1) });

  y -= 24;
  const items = order.items ?? [];
  items.forEach((item, idx) => {
    y -= 24;
    if (idx % 2 === 1) {
      page.drawRectangle({
        x: margin,
        y: y - 6,
        width: width - margin * 2,
        height: 22,
        color: LIGHT_BG,
      });
    }
    page.drawText(String(idx + 1), { x: colX.sr, y, size: 8.5, font: regularFont, color: CHARCOAL });
    page.drawText(item.product_name_snapshot.slice(0, 38), {
      x: colX.name,
      y,
      size: 8.5,
      font: regularFont,
      color: CHARCOAL,
    });
    page.drawText(item.pack_label_snapshot.slice(0, 14), {
      x: colX.pack,
      y,
      size: 8.5,
      font: regularFont,
      color: CHARCOAL,
    });
    page.drawText(String(item.quantity), {
      x: colX.qty + 4,
      y,
      size: 8.5,
      font: regularFont,
      color: CHARCOAL,
    });
    page.drawText(formatPdfINR(item.unit_price_paise_snapshot), {
      x: colX.unit,
      y,
      size: 8.5,
      font: regularFont,
      color: CHARCOAL,
    });
    page.drawText(formatPdfINR(item.line_total_paise), {
      x: colX.total,
      y,
      size: 8.5,
      font: boldFont,
      color: CHARCOAL,
    });
  });

  y -= 16;
  page.drawLine({
    start: { x: margin, y },
    end: { x: width - margin, y },
    thickness: 0.8,
    color: BORDER,
  });
  y -= 22;

  // Payment Summary Block (Right-aligned)
  const sumX = width - margin - 230;
  const valX = width - margin - 78;
  const summaryRows: Array<[string, string, boolean]> = [
    ["Subtotal", formatPdfINR(order.subtotal_paise), false],
    ["Discount", formatPdfINR(order.discount_paise || 0), false],
    ["Delivery Charges", formatPdfINR(order.delivery_fee_paise), false],
    [
      receipt.is_gst_tax_invoice ? "Applicable Taxes (GST)" : "Applicable Taxes",
      formatPdfINR(order.tax_paise || 0),
      false,
    ],
    ["Grand Total", formatPdfINR(order.total_paise), true],
    ["Amount Paid", formatPdfINR(receipt.amount_paid_paise), true],
    ["Outstanding Balance", formatPdfINR(Math.max(0, order.total_paise - receipt.amount_paid_paise)), false],
  ];

  for (const [label, val, bold] of summaryRows) {
    page.drawText(label, {
      x: sumX,
      y,
      size: bold ? 9.5 : 8.5,
      font: bold ? boldFont : regularFont,
      color: bold ? FOREST : CHARCOAL,
    });
    page.drawText(val, {
      x: valX,
      y,
      size: bold ? 9.5 : 8.5,
      font: bold ? boldFont : regularFont,
      color: bold ? FOREST : CHARCOAL,
    });
    y -= 16;
  }

  // Footer
  const footerY = 108;
  page.drawLine({
    start: { x: margin, y: footerY + 18 },
    end: { x: width - margin, y: footerY + 18 },
    thickness: 1,
    color: WHEAT,
  });
  page.drawText("Thank you for choosing VIRAT AATA.", {
    x: margin,
    y: footerY,
    size: 10,
    font: boldFont,
    color: FOREST,
  });
  page.drawText("Your order will be delivered by our local delivery team.", {
    x: margin,
    y: footerY - 14,
    size: 9,
    font: regularFont,
    color: CHARCOAL,
  });
  const trackUrl = order.tracking_token
    ? `${siteUrl}/track-order?order=${order.order_number}&token=${order.tracking_token}`
    : `${siteUrl}/track-order`;
  page.drawText(`Track Order: ${trackUrl.slice(0, 82)}`, {
    x: margin,
    y: footerY - 30,
    size: 7.5,
    font: regularFont,
    color: MUTED,
  });
  page.drawText(
    `Website: ${siteUrl}   |   Refund Policy: ${siteUrl}/policies/refund`,
    {
      x: margin,
      y: footerY - 42,
      size: 7.5,
      font: regularFont,
      color: MUTED,
    }
  );
  if (!receipt.is_gst_tax_invoice) {
    page.drawText(
      "Note: This document is a payment receipt, not a GST tax invoice.",
      {
        x: margin,
        y: footerY - 56,
        size: 7.5,
        font: boldFont,
        color: MUTED,
      }
    );
  }

  return await pdfDoc.save();
}
