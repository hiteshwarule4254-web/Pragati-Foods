import { NextResponse, type NextRequest } from "next/server";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { getDemoState } from "@/lib/data/demo-store";
import { listAllOrdersDetailedAdmin } from "@/lib/data/commerce-repository";
import { getAdminSession } from "@/lib/security/admin-auth";

const PAID_STATUSES = new Set([
  "PAID",
  "paid_cod",
  "paid_upi_verified",
  "paid_pickup",
  "PARTIALLY_REFUNDED",
]);

function paiseToInrString(paise: number): string {
  return `INR ${(paise / 100).toFixed(2)}`;
}

export async function GET(request: NextRequest) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const format = request.nextUrl.searchParams.get("format") || "json";
  const [orders] = await Promise.all([listAllOrdersDetailedAdmin()]);
  const state = getDemoState();

  // Build variant manufacturing cost lookup
  const variantCostMap = new Map<string, number>();
  for (const product of state.products) {
    for (const v of product.variants) {
      variantCostMap.set(v.id, v.manufacturing_cost_paise ?? Math.round(v.selling_price_paise * 0.68));
    }
  }

  const paidOrders = orders.filter((o) => PAID_STATUSES.has(o.payment_status));
  const now = Date.now();
  const dayMs = 86400 * 1000;

  let revenuePaise = 0;
  let mfgCostPaise = 0;
  let refundsPaise = 0;
  let dailySalesPaise = 0;
  let weeklySalesPaise = 0;
  let monthlySalesPaise = 0;

  const byProduct = new Map<string, { name: string; units: number; revenuePaise: number }>();
  const byLocation = new Map<string, { location: string; orders: number; revenuePaise: number }>();
  const dailySeries = new Map<string, number>();
  const customerOrderCount = new Map<string, number>();

  for (let i = 6; i >= 0; i--) {
    const d = new Date(now - i * dayMs).toISOString().slice(0, 10);
    dailySeries.set(d, 0);
  }

  for (const o of paidOrders) {
    const createdMs = new Date(o.created_at).getTime();
    const age = now - createdMs;
    const netOrderPaise = o.total_paise;
    revenuePaise += netOrderPaise;
    refundsPaise += (o.refunds ?? []).reduce((s, r) => s + r.amount_paise, 0);

    if (age <= dayMs) dailySalesPaise += netOrderPaise;
    if (age <= 7 * dayMs) weeklySalesPaise += netOrderPaise;
    if (age <= 30 * dayMs) monthlySalesPaise += netOrderPaise;

    const dateKey = o.created_at.slice(0, 10);
    if (dailySeries.has(dateKey)) {
      dailySeries.set(dateKey, (dailySeries.get(dateKey) ?? 0) + netOrderPaise);
    }

    customerOrderCount.set(
      o.customer_phone_snapshot,
      (customerOrderCount.get(o.customer_phone_snapshot) ?? 0) + 1
    );

    const locKey = `${o.village_or_town_snapshot || "Unknown"}, ${o.district_snapshot || "MH"}`;
    const locEntry = byLocation.get(locKey) ?? { location: locKey, orders: 0, revenuePaise: 0 };
    locEntry.orders += 1;
    locEntry.revenuePaise += netOrderPaise;
    byLocation.set(locKey, locEntry);

    for (const item of o.items ?? []) {
      const unitCost =
        variantCostMap.get(item.variant_id) ?? Math.round(item.unit_price_paise_snapshot * 0.68);
      mfgCostPaise += unitCost * item.quantity;

      const prod = byProduct.get(item.product_id) ?? {
        name: item.product_name_snapshot,
        units: 0,
        revenuePaise: 0,
      };
      prod.units += item.quantity;
      prod.revenuePaise += item.line_total_paise;
      byProduct.set(item.product_id, prod);
    }
  }

  const deliveryExpensesPaise = state.deliveryExpenses.reduce(
    (sum, e) => sum + e.total_cost_paise,
    0
  );
  const gatewayFeesPaise = state.settlements.reduce((sum, s) => sum + s.fees_paise, 0);
  const estimatedProfitPaise =
    revenuePaise - refundsPaise - mfgCostPaise - gatewayFeesPaise - deliveryExpensesPaise;

  const totalCustomers = customerOrderCount.size;
  const repeatCustomers = Array.from(customerOrderCount.values()).filter((c) => c > 1).length;
  const retentionRate =
    totalCustomers > 0 ? Math.round((repeatCustomers / totalCustomers) * 100) : 0;

  const report = {
    generatedAt: new Date().toISOString(),
    formulaNote:
      "Estimated Profit = Gross Paid Revenue − Refunds − Recorded Variant Manufacturing Cost − Reported Gateway Fees − Recorded Delivery Expenses",
    dailySalesPaise,
    weeklySalesPaise,
    monthlySalesPaise,
    revenuePaise,
    refundsPaise,
    mfgCostPaise,
    gatewayFeesPaise,
    deliveryExpensesPaise,
    estimatedProfitPaise,
    totalPaidOrders: paidOrders.length,
    totalCustomers,
    repeatCustomers,
    retentionRate,
    dailySeries: Array.from(dailySeries.entries()).map(([date, amountPaise]) => ({
      date,
      amountPaise,
    })),
    productSales: Array.from(byProduct.values()).sort((a, b) => b.revenuePaise - a.revenuePaise),
    locationSales: Array.from(byLocation.values()).sort((a, b) => b.revenuePaise - a.revenuePaise),
  };

  if (format === "csv") {
    const lines = [
      "Metric,Value",
      `Generated At,${report.generatedAt}`,
      `Daily Sales,${paiseToInrString(report.dailySalesPaise)}`,
      `Weekly Sales,${paiseToInrString(report.weeklySalesPaise)}`,
      `Monthly Sales,${paiseToInrString(report.monthlySalesPaise)}`,
      `Gross Paid Revenue,${paiseToInrString(report.revenuePaise)}`,
      `Refunds,${paiseToInrString(report.refundsPaise)}`,
      `Recorded Manufacturing Cost,${paiseToInrString(report.mfgCostPaise)}`,
      `Gateway Fees,${paiseToInrString(report.gatewayFeesPaise)}`,
      `Delivery Expenses,${paiseToInrString(report.deliveryExpensesPaise)}`,
      `Estimated Profit,${paiseToInrString(report.estimatedProfitPaise)}`,
      `Paid Orders,${report.totalPaidOrders}`,
      `Total Customers,${report.totalCustomers}`,
      `Repeat Customers,${report.repeatCustomers}`,
      `Retention Rate,${report.retentionRate}%`,
    ];
    return new NextResponse(lines.join("\n"), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="VIRAT-AATA-Business-Analytics.csv"`,
      },
    });
  }

  if (format === "pdf") {
    const pdf = await PDFDocument.create();
    const page = pdf.addPage([595, 842]);
    const font = await pdf.embedFont(StandardFonts.Helvetica);
    const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

    let y = 790;
    page.drawText("VIRAT AATA - Business Analytics Summary", {
      x: 48,
      y,
      size: 18,
      font: bold,
      color: rgb(0.06, 0.16, 0.12),
    });
    y -= 20;
    page.drawText(`Generated: ${new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST`, {
      x: 48,
      y,
      size: 9,
      font,
      color: rgb(0.35, 0.35, 0.32),
    });
    y -= 18;
    page.drawText("Note: Estimated profit uses recorded manufacturing costs, gateway fees & delivery logs.", {
      x: 48,
      y,
      size: 9,
      font,
      color: rgb(0.45, 0.31, 0.2),
    });

    y -= 30;
    const rows: Array<[string, string]> = [
      ["Daily Sales (24h)", paiseToInrString(report.dailySalesPaise)],
      ["Weekly Sales (7d)", paiseToInrString(report.weeklySalesPaise)],
      ["Monthly Sales (30d)", paiseToInrString(report.monthlySalesPaise)],
      ["Total Paid Revenue", paiseToInrString(report.revenuePaise)],
      ["Refunds", paiseToInrString(report.refundsPaise)],
      ["Recorded Mfg Cost", paiseToInrString(report.mfgCostPaise)],
      ["Gateway Fees", paiseToInrString(report.gatewayFeesPaise)],
      ["Delivery Expenses", paiseToInrString(report.deliveryExpensesPaise)],
      ["Estimated Profit", paiseToInrString(report.estimatedProfitPaise)],
      ["Total Paid Orders", String(report.totalPaidOrders)],
      ["Repeat Customers", `${report.repeatCustomers} / ${report.totalCustomers} (${report.retentionRate}%)`],
    ];

    for (const [label, value] of rows) {
      page.drawText(label, { x: 48, y, size: 11, font, color: rgb(0.14, 0.15, 0.13) });
      page.drawText(value, { x: 350, y, size: 11, font: bold, color: rgb(0.09, 0.25, 0.17) });
      y -= 22;
    }

    y -= 16;
    page.drawText("Top Products by Revenue", {
      x: 48,
      y,
      size: 12,
      font: bold,
      color: rgb(0.06, 0.16, 0.12),
    });
    y -= 18;
    for (const p of report.productSales.slice(0, 8)) {
      page.drawText(`${p.name} (${p.units} units)`, { x: 48, y, size: 10, font });
      page.drawText(paiseToInrString(p.revenuePaise), { x: 350, y, size: 10, font });
      y -= 16;
    }

    const bytes = await pdf.save();
    return new NextResponse(Buffer.from(bytes), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="VIRAT-AATA-Business-Analytics.pdf"`,
      },
    });
  }

  return NextResponse.json(report);
}
