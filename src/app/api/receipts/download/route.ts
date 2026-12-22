import { metric } from "@vercel/functions";
import { NextResponse, type NextRequest } from "next/server";
import { getOrderAndReceiptForDownload } from "@/lib/data/commerce-repository";
import { getBusinessSettings } from "@/lib/data/repository";
import { generateReceiptPdf } from "@/lib/pdf/receipt-generator";
import { getAdminSession } from "@/lib/security/admin-auth";

export async function GET(request: NextRequest) {
  const startedAt = performance.now();

  try {
    const orderNumber = request.nextUrl.searchParams.get("order") || "";
    const token = request.nextUrl.searchParams.get("token");

    if (!orderNumber) {
      return NextResponse.json({ error: "Missing order number" }, { status: 400 });
    }

    const adminSession = await getAdminSession();
    const isAdmin = Boolean(adminSession);

    if (!isAdmin && !token) {
      metric("receipts.downloaded", 1, { outcome: "unauthorized" });
      return NextResponse.json(
        { error: "Unauthorized receipt download attempt." },
        { status: 403 }
      );
    }

    const found = await getOrderAndReceiptForDownload({
      orderNumber,
      receiptToken: token,
      isAdmin,
    });

    if (!found) {
      metric("receipts.downloaded", 1, { outcome: "forbidden_or_missing" });
      return NextResponse.json(
        { error: "Receipt not found or access denied." },
        { status: 403 }
      );
    }

    const settings = await getBusinessSettings();
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
    const pdfBytes = await generateReceiptPdf({
      order: found.order,
      receipt: found.receipt,
      settings,
      siteUrl,
    });

    metric("receipts.downloaded", 1, { outcome: "success" });

    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="VIRAT-AATA-Receipt-${found.order.order_number}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    console.error("Receipt PDF generation error:", err);
    metric("receipts.downloaded", 1, { outcome: "error" });
    return NextResponse.json({ error: "Failed to generate receipt PDF." }, { status: 500 });
  } finally {
    metric("receipts.download_duration_ms", performance.now() - startedAt);
  }
}
