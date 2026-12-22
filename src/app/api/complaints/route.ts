import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getDemoState, persistDemoState } from "@/lib/data/demo-store";
import type { ComplaintCategory, CustomerComplaint } from "@/lib/data/types";
import { emitSyncEvent } from "@/lib/events/sync-bus";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      orderNumber?: string;
      customerName?: string;
      customerPhone?: string;
      customerEmail?: string;
      category?: string;
      subject?: string;
      message?: string;
    };

    const customerName = String(body.customerName || "").trim();
    const customerPhone = String(body.customerPhone || "").replace(/\D/g, "").slice(-10);
    const subject = String(body.subject || "").trim();
    const message = String(body.message || "").trim();

    if (!customerName || customerPhone.length !== 10 || !subject || !message) {
      return NextResponse.json(
        { error: "Please provide name, 10-digit mobile number, subject, and message." },
        { status: 400 }
      );
    }

    const allowed: ComplaintCategory[] = ["delivery", "quality", "packaging", "payment", "other"];
    const category: ComplaintCategory = allowed.includes(body.category as ComplaintCategory)
      ? (body.category as ComplaintCategory)
      : "other";

    const state = getDemoState();
    const seq = state.complaintCounter++;
    const now = new Date().toISOString();
    const complaint: CustomerComplaint = {
      id: crypto.randomUUID(),
      ticket_number: `VA-CMP-${String(seq).padStart(4, "0")}`,
      order_number: body.orderNumber?.trim() || null,
      customer_name: customerName,
      customer_phone: customerPhone,
      customer_email: String(body.customerEmail || "").trim(),
      category,
      subject,
      message,
      status: "open",
      admin_resolution_note: "",
      created_at: now,
      updated_at: now,
    };

    state.complaints.unshift(complaint);
    state.notifications.unshift({
      id: crypto.randomUUID(),
      order_id: null,
      audience: "owner",
      channel: "dashboard",
      recipient: state.businessSettings.contact_email || "owner",
      subject: `Customer Complaint ${complaint.ticket_number}`,
      body_summary: `${customerName} (${category}): ${subject}`,
      status: "pending",
      error_message: "",
      created_at: now,
      sent_at: null,
    });
    persistDemoState(state);

    emitSyncEvent("complaints", complaint.id);
    emitSyncEvent("notifications");

    return NextResponse.json(
      { ok: true, ticketNumber: complaint.ticket_number },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not submit complaint" },
      { status: 500 }
    );
  }
}
