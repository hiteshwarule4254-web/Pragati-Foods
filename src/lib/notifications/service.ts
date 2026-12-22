import { Resend } from "resend";
import type { BusinessSettings, Order } from "@/lib/data/types";
import { formatINR } from "@/lib/utils/format";

function getResendClient(): Resend | null {
  const apiKey = process.env.EMAIL_API_KEY;
  if (!apiKey) return null;
  return new Resend(apiKey);
}

export function formatIstDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export async function dispatchOrderConfirmedEmails(params: {
  order: Order;
  settings: BusinessSettings;
  pdfBuffer?: Uint8Array;
  siteUrl: string;
}): Promise<{
  customerEmailStatus: "sent" | "skipped" | "failed";
  ownerEmailStatus: "sent" | "skipped" | "failed";
  customerError?: string;
  ownerError?: string;
}> {
  const resend = getResendClient();
  const fromAddr =
    process.env.EMAIL_FROM ||
    (params.settings.contact_email
      ? `${params.settings.brand_name} <${params.settings.contact_email}>`
      : "");

  const result: {
    customerEmailStatus: "sent" | "skipped" | "failed";
    ownerEmailStatus: "sent" | "skipped" | "failed";
    customerError?: string;
    ownerError?: string;
  } = {
    customerEmailStatus: "skipped",
    ownerEmailStatus: "skipped",
  };

  if (!resend || !fromAddr) {
    return result;
  }

  const receiptLink = params.order.receipt_token
    ? `${params.siteUrl}/api/receipts/download?order=${encodeURIComponent(
        params.order.order_number
      )}&token=${encodeURIComponent(params.order.receipt_token)}`
    : "";
  const trackLink = params.order.tracking_token
    ? `${params.siteUrl}/track-order?order=${encodeURIComponent(
        params.order.order_number
      )}&token=${encodeURIComponent(params.order.tracking_token)}`
    : "";

  const itemsHtml = (params.order.items ?? [])
    .map(
      (i) =>
        `<li>${i.product_name_snapshot} (${i.pack_label_snapshot}) × ${i.quantity} — ${formatINR(
          i.line_total_paise
        )}</li>`
    )
    .join("");

  // 1. Customer confirmation email (only if customer provided email)
  if (params.order.customer_email && params.order.customer_email.includes("@")) {
    try {
      await resend.emails.send({
        from: fromAddr,
        to: params.order.customer_email,
        subject: `Payment Received | ${params.settings.brand_name} Order #${params.order.order_number}`,
        html: `
          <div style="font-family:sans-serif;max-width:600px;margin:0 auto;color:#242820;">
            <h2 style="color:#173F2B;">${params.settings.brand_name}</h2>
            <p>Namaskar ${params.order.customer_name_snapshot},</p>
            <p>Your payment of <strong>${formatINR(
              params.order.total_paise
            )}</strong> for Order <strong>#${params.order.order_number}</strong> is confirmed.</p>
            <ul>${itemsHtml}</ul>
            <p><strong>Delivery Address:</strong> ${params.order.address_line}, ${
          params.order.village_or_town_snapshot
        }, ${params.order.taluka_snapshot}, ${params.order.district_snapshot} - ${
          params.order.pincode_snapshot
        }</p>
            <p><strong>Order Status:</strong> ${params.order.order_status}</p>
            ${
              trackLink
                ? `<p><a href="${trackLink}">Track Your Order</a></p>`
                : ""
            }
            ${
              receiptLink
                ? `<p><a href="${receiptLink}">Download Payment Receipt (PDF)</a></p>`
                : ""
            }
            <p style="font-size:12px;color:#555;">Support: ${
              params.settings.contact_phone || params.settings.contact_email || "See website"
            }</p>
          </div>
        `,
        attachments: params.pdfBuffer
          ? [
              {
                filename: `VIRAT-AATA-Receipt-${params.order.order_number}.pdf`,
                content: Buffer.from(params.pdfBuffer),
              },
            ]
          : undefined,
      });
      result.customerEmailStatus = "sent";
    } catch (err) {
      result.customerEmailStatus = "failed";
      result.customerError = err instanceof Error ? err.message : "Customer email error";
    }
  }

  // 2. Owner alert email
  const ownerEmail =
    process.env.ADMIN_NOTIFICATION_EMAIL || params.settings.contact_email;
  if (ownerEmail && ownerEmail.includes("@")) {
    try {
      await resend.emails.send({
        from: fromAddr,
        to: ownerEmail,
        subject: `New Paid Order #${params.order.order_number} — ${formatINR(
          params.order.total_paise
        )}`,
        html: `
          <div style="font-family:sans-serif;max-width:600px;margin:0 auto;color:#242820;">
            <h2 style="color:#173F2B;">New Verified Order Received</h2>
            <p><strong>Order ID:</strong> ${params.order.order_number}</p>
            <p><strong>Customer:</strong> ${params.order.customer_name_snapshot} (${
          params.order.customer_phone_snapshot
        })</p>
            <p><strong>Amount Paid:</strong> ${formatINR(params.order.total_paise)} (${
          params.order.payment_status
        })</p>
            <p><strong>Location:</strong> ${params.order.address_line}, ${
          params.order.village_or_town_snapshot
        }, ${params.order.taluka_snapshot}, ${params.order.district_snapshot} - ${
          params.order.pincode_snapshot
        }</p>
            ${
              params.order.customer_notes
                ? `<p><strong>Delivery Instructions:</strong> ${params.order.customer_notes}</p>`
                : ""
            }
            <ul>${itemsHtml}</ul>
            <p><a href="${params.siteUrl}/admin/orders/${params.order.id}">Open Order in Admin Dashboard</a></p>
          </div>
        `,
      });
      result.ownerEmailStatus = "sent";
    } catch (err) {
      result.ownerEmailStatus = "failed";
      result.ownerError = err instanceof Error ? err.message : "Owner email error";
    }
  }

  return result;
}

export async function dispatchRefundEmail(params: {
  order: Order;
  refundAmountPaise: number;
  reason: string;
  settings: BusinessSettings;
}): Promise<void> {
  const resend = getResendClient();
  const fromAddr =
    process.env.EMAIL_FROM ||
    (params.settings.contact_email
      ? `${params.settings.brand_name} <${params.settings.contact_email}>`
      : "");
  if (!resend || !fromAddr || !params.order.customer_email) return;

  try {
    await resend.emails.send({
      from: fromAddr,
      to: params.order.customer_email,
      subject: `Refund Initiated | ${params.settings.brand_name} Order #${params.order.order_number}`,
      html: `
        <div style="font-family:sans-serif;max-width:600px;margin:0 auto;color:#242820;">
          <h2 style="color:#173F2B;">${params.settings.brand_name} — Refund Update</h2>
          <p>Namaskar ${params.order.customer_name_snapshot},</p>
          <p>A refund of <strong>${formatINR(
            params.refundAmountPaise
          )}</strong> for Order <strong>#${
        params.order.order_number
      }</strong> has been initiated.</p>
          <p><strong>Reason:</strong> ${params.reason}</p>
          <p>Bank settlement timelines depend on your original payment method (typically 5–7 working days via Razorpay).</p>
        </div>
      `,
    });
  } catch (err) {
    console.error("Refund email error (non-fatal):", err);
  }
}
