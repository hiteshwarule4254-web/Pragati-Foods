"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download, RefreshCw, Upload } from "lucide-react";
import { AdminSubNav } from "@/components/admin/AdminSubNav";
import type { Order, RefundRecord, SettlementRecord } from "@/lib/data/types";
import { formatIstDateTime } from "@/lib/notifications/service";
import type { AdminSession } from "@/lib/security/admin-auth";
import { formatINR } from "@/lib/utils/format";

export function AdminPaymentsClient({
  session,
  orders,
  refunds,
  initialSettlements,
  supabaseUrl,
  supabasePublishableKey,
}: {
  session: AdminSession;
  orders: Order[];
  refunds: RefundRecord[];
  initialSettlements: SettlementRecord[];
  supabaseUrl: string;
  supabasePublishableKey: string;
}) {
  const router = useRouter();
  const [settlements, setSettlements] = useState(initialSettlements);
  const [msg, setMsg] = useState<string | null>(null);
  const [manualStl, setManualStl] = useState({
    razorpay_settlement_id: "",
    grossRupees: 0,
    feesRupees: 0,
    taxRupees: 0,
    utr_number: "",
    settled_at: new Date().toISOString().slice(0, 10),
  });

  const grossOrderValuePaise = orders
    .filter((o) => !["cancelled", "CANCELLED"].includes(o.order_status))
    .reduce((s, o) => s + o.total_paise, 0);

  const capturedOrders = orders.filter((o) =>
    ["PAID", "PARTIALLY_REFUNDED", "REFUNDED"].includes(o.payment_status)
  );
  const capturedTotalPaise = capturedOrders.reduce((s, o) => s + o.total_paise, 0);
  const totalGatewayFeesPaise = capturedOrders.reduce(
    (s, o) => s + (o.gateway_fee_paise || 0),
    0
  );
  const totalGatewayTaxPaise = capturedOrders.reduce(
    (s, o) => s + (o.gateway_tax_paise || 0),
    0
  );
  const totalRefundedPaise = refunds
    .filter((r) => r.status !== "refund_failed")
    .reduce((s, r) => s + r.amount_paise, 0);
  const netSettledPaise = settlements
    .filter((s) => s.status === "processed")
    .reduce((s, st) => s + st.net_amount_paise, 0);
  const pendingSettlementPaise = Math.max(
    0,
    capturedTotalPaise - totalRefundedPaise - totalGatewayFeesPaise - totalGatewayTaxPaise - netSettledPaise
  );

  const handleSyncRazorpay = async () => {
    const res = await fetch("/api/admin/settlements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "sync_razorpay" }),
    });
    const data = await res.json();
    setMsg(
      res.ok
        ? `Synced ${data.synced} settlement(s) from Razorpay API.`
        : data.error || "Sync failed"
    );
    router.refresh();
  };

  const handleImportManualSettlement = async (e: React.FormEvent) => {
    e.preventDefault();
    const gross = Math.round(manualStl.grossRupees * 100);
    const fees = Math.round(manualStl.feesRupees * 100);
    const tax = Math.round(manualStl.taxRupees * 100);
    const net = Math.max(0, gross - fees - tax);

    const res = await fetch("/api/admin/settlements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "import_rows",
        rows: [
          {
            razorpay_settlement_id: manualStl.razorpay_settlement_id,
            gross_amount_paise: gross,
            fees_paise: fees,
            tax_paise: tax,
            net_amount_paise: net,
            utr_number: manualStl.utr_number,
            settled_at: manualStl.settled_at,
          },
        ],
      }),
    });
    if (res.ok) {
      setSettlements((prev) => [
        {
          id: `stl-${Date.now()}`,
          razorpay_settlement_id: manualStl.razorpay_settlement_id,
          gross_amount_paise: gross,
          fees_paise: fees,
          tax_paise: tax,
          net_amount_paise: net,
          utr_number: manualStl.utr_number,
          status: "processed",
          settled_at: manualStl.settled_at,
          source: "csv_import",
          created_at: new Date().toISOString(),
        },
        ...prev,
      ]);
      setMsg("Settlement record added.");
    }
  };

  return (
    <div className="min-h-screen bg-ivory">
      <AdminSubNav
        session={session}
        supabaseUrl={supabaseUrl}
        supabasePublishableKey={supabasePublishableKey}
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-forest">
              Payments, Refunds &amp; Bank Settlements
            </h1>
            <p className="text-xs text-ink-muted">
              Tracks payment capture separately from Razorpay bank settlement. Fees shown only
              when reported by Razorpay or imported.
            </p>
          </div>
          <button
            type="button"
            onClick={handleSyncRazorpay}
            className="inline-flex items-center gap-1.5 rounded-xl bg-forest text-ivory px-4 py-2 text-xs font-semibold cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-wheat" />
            Sync Razorpay Settlements
          </button>
        </div>

        {msg && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-sm font-semibold text-forest">
            {msg}
          </div>
        )}

        {/* Financial Breakdown Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl bg-white border border-earth/15 p-4">
            <p className="text-xs text-ink-muted">Gross Order Value</p>
            <p className="text-xl font-bold text-forest">{formatINR(grossOrderValuePaise)}</p>
          </div>
          <div className="rounded-2xl bg-white border border-earth/15 p-4">
            <p className="text-xs text-ink-muted">Captured Online Payments</p>
            <p className="text-xl font-bold text-agri">{formatINR(capturedTotalPaise)}</p>
          </div>
          <div className="rounded-2xl bg-white border border-earth/15 p-4">
            <p className="text-xs text-ink-muted">Gateway Fees + Tax (Reported)</p>
            <p className="text-xl font-bold text-charcoal">
              {formatINR(totalGatewayFeesPaise)} + {formatINR(totalGatewayTaxPaise)}
            </p>
          </div>
          <div className="rounded-2xl bg-white border border-earth/15 p-4">
            <p className="text-xs text-ink-muted">Refunds Processed</p>
            <p className="text-xl font-bold text-red-700">{formatINR(totalRefundedPaise)}</p>
          </div>
          <div className="rounded-2xl bg-white border border-earth/15 p-4">
            <p className="text-xs text-ink-muted">Verified Bank Settlements</p>
            <p className="text-xl font-bold text-forest">{formatINR(netSettledPaise)}</p>
          </div>
          <div className="rounded-2xl bg-white border border-earth/15 p-4">
            <p className="text-xs text-ink-muted">Pending Settlement Estimate</p>
            <p className="text-xl font-bold text-amber-800">{formatINR(pendingSettlementPaise)}</p>
          </div>
        </div>

        {/* 6 CSV Exports Bar */}
        <div className="rounded-2xl bg-white border border-earth/20 p-4 flex flex-wrap items-center gap-2.5 text-xs">
          <span className="font-bold text-earth mr-2">Financial &amp; Ops CSV Exports:</span>
          {[
            { href: "/api/admin/orders?format=csv", label: "Orders CSV" },
            { href: "/api/admin/settlements?export=payments", label: "Payments CSV" },
            { href: "/api/admin/settlements?export=refunds", label: "Refunds CSV" },
            { href: "/api/admin/settlements?export=delivery_expenses", label: "Delivery Expenses CSV" },
            { href: "/api/admin/settlements?export=settlements", label: "Settlements CSV" },
            { href: "/api/admin/settlements?export=monthly_sales", label: "Monthly Sales CSV" },
          ].map((ex) => (
            <a
              key={ex.label}
              href={ex.href}
              className="inline-flex items-center gap-1 rounded-xl border border-earth/25 bg-ivory px-3 py-1.5 font-semibold text-forest hover:bg-wheat-soft/40"
            >
              <Download className="w-3.5 h-3.5" />
              {ex.label}
            </a>
          ))}
        </div>

        {/* Settlements List or Honest Awaiting Message */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-2xl bg-white border border-earth/20 p-5 space-y-3">
            <h2 className="font-display text-lg font-bold text-forest">
              Bank Settlement Records
            </h2>
            {settlements.length === 0 ? (
              <p className="text-sm text-ink-muted bg-ivory p-4 rounded-xl border border-earth/15">
                Awaiting settlement information. Use &ldquo;Sync Razorpay Settlements&rdquo; or
                import your Razorpay settlement UTR entry on the right.
              </p>
            ) : (
              <div className="space-y-2 text-xs">
                {settlements.map((s) => (
                  <div
                    key={s.id}
                    className="rounded-xl bg-ivory p-3 border border-earth/15 flex flex-wrap justify-between gap-2"
                  >
                    <div>
                      <p className="font-bold text-forest">
                        {s.razorpay_settlement_id} (UTR: {s.utr_number || "Pending"})
                      </p>
                      <p className="text-ink-muted">
                        Date: {s.settled_at ? formatIstDateTime(s.settled_at) : "Pending"} •{" "}
                        Source: {s.source}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-forest">Net: {formatINR(s.net_amount_paise)}</p>
                      <p className="text-ink-muted">
                        Gross {formatINR(s.gross_amount_paise)} − Fee {formatINR(s.fees_paise)} −
                        Tax {formatINR(s.tax_paise)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <form
            onSubmit={handleImportManualSettlement}
            className="lg:col-span-5 rounded-2xl bg-white border border-earth/20 p-5 space-y-3 text-xs"
          >
            <h2 className="font-display text-lg font-bold text-forest flex items-center gap-1.5">
              <Upload className="w-4 h-4" />
              Record / Import Settlement Entry
            </h2>
            <input
              type="text"
              required
              placeholder="Razorpay Settlement ID (setl_...)"
              value={manualStl.razorpay_settlement_id}
              onChange={(e) =>
                setManualStl({ ...manualStl, razorpay_settlement_id: e.target.value })
              }
              className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2"
            />
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-earth font-semibold mb-1">Gross (₹)</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={manualStl.grossRupees}
                  onChange={(e) =>
                    setManualStl({ ...manualStl, grossRupees: Number(e.target.value) })
                  }
                  className="w-full rounded-xl border border-earth/25 bg-ivory px-2.5 py-2"
                />
              </div>
              <div>
                <label className="block text-earth font-semibold mb-1">Fee (₹)</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={manualStl.feesRupees}
                  onChange={(e) =>
                    setManualStl({ ...manualStl, feesRupees: Number(e.target.value) })
                  }
                  className="w-full rounded-xl border border-earth/25 bg-ivory px-2.5 py-2"
                />
              </div>
              <div>
                <label className="block text-earth font-semibold mb-1">Tax (₹)</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={manualStl.taxRupees}
                  onChange={(e) =>
                    setManualStl({ ...manualStl, taxRupees: Number(e.target.value) })
                  }
                  className="w-full rounded-xl border border-earth/25 bg-ivory px-2.5 py-2"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Bank UTR Reference"
                value={manualStl.utr_number}
                onChange={(e) => setManualStl({ ...manualStl, utr_number: e.target.value })}
                className="rounded-xl border border-earth/25 bg-ivory px-3 py-2"
              />
              <input
                type="date"
                value={manualStl.settled_at}
                onChange={(e) => setManualStl({ ...manualStl, settled_at: e.target.value })}
                className="rounded-xl border border-earth/25 bg-ivory px-3 py-2"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-xl bg-forest text-ivory py-2.5 font-semibold cursor-pointer"
            >
              Save Settlement Record
            </button>
          </form>
        </div>

        {/* Captured Orders Ledger */}
        <section className="rounded-2xl bg-white border border-earth/20 p-5 space-y-3">
          <h2 className="font-display text-lg font-bold text-forest">
            Captured &amp; Pending Gateway Orders
          </h2>
          {orders.filter((o) => o.razorpay_order_id).length === 0 ? (
            <p className="text-xs text-ink-muted">No Razorpay payment orders yet.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {orders
                .filter((o) => o.razorpay_order_id)
                .map((o) => (
                  <div
                    key={o.id}
                    className="rounded-xl bg-ivory p-3 border border-earth/10 flex flex-wrap justify-between gap-2"
                  >
                    <div>
                      <Link
                        href={`/admin/orders/${o.id}`}
                        className="font-bold text-forest hover:underline"
                      >
                        {o.order_number}
                      </Link>{" "}
                      — {o.razorpay_order_id} {o.razorpay_payment_id ? `/ ${o.razorpay_payment_id}` : ""}
                    </div>
                    <div className="font-bold">
                      {formatINR(o.total_paise)} ({o.payment_status})
                    </div>
                  </div>
                ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
