import { NextResponse, type NextRequest } from "next/server";
import {
  importSettlementManualOrCsvAdmin,
  listAllOrdersDetailedAdmin,
  listDeliveryExpensesAdmin,
  listRefundsAdmin,
  listSettlementsAdmin,
  syncSettlementsFromRazorpayAdmin,
} from "@/lib/data/commerce-repository";
import { requireAdminSession } from "@/lib/security/admin-auth";
import { sanitizeCsvCell } from "@/lib/utils/format";

function buildCsvResponse(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const csv = [
    headers.map(sanitizeCsvCell).join(","),
    ...rows.map((r) => r.map(sanitizeCsvCell).join(",")),
  ].join("\n");
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}

export async function GET(request: NextRequest) {
  try {
    await requireAdminSession();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const exportType = request.nextUrl.searchParams.get("export");
  const [orders, refunds, settlements, expenses] = await Promise.all([
    listAllOrdersDetailedAdmin(),
    listRefundsAdmin(),
    listSettlementsAdmin(),
    listDeliveryExpensesAdmin(),
  ]);

  if (exportType === "payments") {
    return buildCsvResponse(
      `virat-aata-payments-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        "Order Number",
        "Razorpay Order ID",
        "Razorpay Payment ID",
        "Payment Method",
        "Payment Status",
        "Gross Amount (INR)",
        "Gateway Fee (INR)",
        "Gateway Tax (INR)",
        "Captured At",
      ],
      orders
        .filter((o) => o.razorpay_order_id || o.payment_status === "PAID")
        .map((o) => [
          o.order_number,
          o.razorpay_order_id || "",
          o.razorpay_payment_id || "",
          o.payment_method_detail || o.payment_method,
          o.payment_status,
          (o.total_paise / 100).toFixed(2),
          ((o.gateway_fee_paise || 0) / 100).toFixed(2),
          ((o.gateway_tax_paise || 0) / 100).toFixed(2),
          o.payment_captured_at || "",
        ])
    );
  }

  if (exportType === "refunds") {
    return buildCsvResponse(
      `virat-aata-refunds-${new Date().toISOString().slice(0, 10)}.csv`,
      ["Order ID", "Razorpay Payment ID", "Razorpay Refund ID", "Amount (INR)", "Status", "Reason", "Created At"],
      refunds.map((r) => [
        r.order_id,
        r.razorpay_payment_id,
        r.razorpay_refund_id || "",
        (r.amount_paise / 100).toFixed(2),
        r.status,
        r.reason,
        r.created_at,
      ])
    );
  }

  if (exportType === "delivery_expenses") {
    return buildCsvResponse(
      `virat-aata-delivery-expenses-${new Date().toISOString().slice(0, 10)}.csv`,
      ["Date", "Route", "Distance (km)", "Fuel Cost (INR)", "Labour (INR)", "Other (INR)", "Total (INR)", "Deliveries"],
      expenses.map((e) => [
        e.expense_date,
        e.route_label,
        e.distance_km,
        (e.fuel_cost_paise / 100).toFixed(2),
        (e.labour_cost_paise / 100).toFixed(2),
        (e.other_cost_paise / 100).toFixed(2),
        (e.total_cost_paise / 100).toFixed(2),
        e.completed_deliveries_count,
      ])
    );
  }

  if (exportType === "settlements") {
    return buildCsvResponse(
      `virat-aata-settlements-${new Date().toISOString().slice(0, 10)}.csv`,
      ["Settlement ID", "UTR", "Status", "Gross (INR)", "Fees (INR)", "Tax (INR)", "Net Settled (INR)", "Settled At", "Source"],
      settlements.map((s) => [
        s.razorpay_settlement_id,
        s.utr_number,
        s.status,
        (s.gross_amount_paise / 100).toFixed(2),
        (s.fees_paise / 100).toFixed(2),
        (s.tax_paise / 100).toFixed(2),
        (s.net_amount_paise / 100).toFixed(2),
        s.settled_at || "",
        s.source,
      ])
    );
  }

  if (exportType === "monthly_sales") {
    const monthly = new Map<string, { orders: number; grossPaise: number }>();
    for (const o of orders) {
      if (["cancelled", "CANCELLED"].includes(o.order_status)) continue;
      const ym = new Date(o.created_at)
        .toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" })
        .slice(0, 7);
      const curr = monthly.get(ym) ?? { orders: 0, grossPaise: 0 };
      curr.orders += 1;
      curr.grossPaise += o.total_paise;
      monthly.set(ym, curr);
    }
    return buildCsvResponse(
      `virat-aata-monthly-sales-${new Date().toISOString().slice(0, 10)}.csv`,
      ["Month (IST)", "Orders Count", "Gross Sales Value (INR)"],
      Array.from(monthly.entries()).map(([m, v]) => [
        m,
        v.orders,
        (v.grossPaise / 100).toFixed(2),
      ])
    );
  }

  return NextResponse.json({ settlements, refunds });
}

export async function POST(request: NextRequest) {
  try {
    await requireAdminSession();
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      action?: "sync_razorpay" | "import_rows";
      rows?: Array<{
        razorpay_settlement_id: string;
        gross_amount_paise: number;
        fees_paise: number;
        tax_paise: number;
        net_amount_paise: number;
        utr_number: string;
        settled_at: string | null;
      }>;
    };

    if (body.action === "import_rows" && Array.isArray(body.rows)) {
      const count = await importSettlementManualOrCsvAdmin(body.rows);
      return NextResponse.json({ ok: true, count });
    }

    const synced = await syncSettlementsFromRazorpayAdmin();
    return NextResponse.json({ ok: true, synced });
  } catch (err) {
    console.error("Settlement sync POST error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Settlement sync failed" },
      { status: 500 }
    );
  }
}
