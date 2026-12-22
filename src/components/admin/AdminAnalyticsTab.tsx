"use client";

import React, { useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Download, FileSpreadsheet, FileText, Plus, Trash2, TrendingUp } from "lucide-react";
import type { BusinessExpenseRecord } from "@/lib/data/types";
import { formatINR } from "@/lib/utils/format";

interface AnalyticsReport {
  generatedAt: string;
  formulaNote: string;
  dailySalesPaise: number;
  weeklySalesPaise: number;
  monthlySalesPaise: number;
  revenuePaise: number;
  refundsPaise: number;
  mfgCostPaise: number;
  gatewayFeesPaise: number;
  deliveryExpensesPaise: number;
  estimatedProfitPaise: number;
  totalPaidOrders: number;
  totalCustomers: number;
  repeatCustomers: number;
  retentionRate: number;
  dailySeries: Array<{ date: string; amountPaise: number }>;
  productSales: Array<{ name: string; units: number; revenuePaise: number }>;
  locationSales: Array<{ location: string; orders: number; revenuePaise: number }>;
}

const DATE_RANGES = [
  { id: "today", label: "Today" },
  { id: "yesterday", label: "Yesterday" },
  { id: "7d", label: "Last 7 Days" },
  { id: "30d", label: "Last 30 Days" },
  { id: "monthly", label: "Monthly" },
  { id: "yearly", label: "Yearly" },
] as const;

export function AdminAnalyticsTab() {
  const [data, setData] = useState<AnalyticsReport | null>(null);
  const [expenses, setExpenses] = useState<BusinessExpenseRecord[]>([]);
  const [range, setRange] = useState<string>("7d");
  const [expForm, setExpForm] = useState({
    expense_date: new Date().toISOString().slice(0, 10),
    category: "packaging" as BusinessExpenseRecord["category"],
    description: "",
    amount_rupees: "",
  });

  const loadAll = async () => {
    const [repRes, expRes] = await Promise.all([
      fetch(`/api/admin/analytics/report?range=${encodeURIComponent(range)}`),
      fetch("/api/admin/expenses"),
    ]);
    if (repRes.ok) setData(await repRes.json());
    if (expRes.ok) {
      const ed = await expRes.json();
      setExpenses(ed.expenses ?? []);
    }
  };

  useEffect(() => {
    void loadAll();
  }, [range]);

  const addExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/expenses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...expForm,
        amount_rupees: Number(expForm.amount_rupees),
      }),
    });
    if (res.ok) {
      setExpForm({ ...expForm, description: "", amount_rupees: "" });
      await loadAll();
    }
  };

  const deleteExpense = async (id: string) => {
    await fetch(`/api/admin/expenses?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await loadAll();
  };

  if (!data) {
    return (
      <div className="rounded-3xl bg-white border border-[#12392B]/15 p-10 text-center text-sm text-[#59402D]">
        Loading real-time business analytics...
      </div>
    );
  }

  const chartSeries = data.dailySeries.map((d) => ({
    date: d.date.slice(5),
    revenueInr: Number((d.amountPaise / 100).toFixed(2)),
  }));

  const productChart = data.productSales.slice(0, 6).map((p) => ({
    name: p.name.replace(/\s*\(Demo\)/gi, "").slice(0, 18),
    revenueInr: Number((p.revenuePaise / 100).toFixed(2)),
    units: p.units,
  }));

  const totalExtraExpensesPaise = expenses.reduce((s, e) => s + e.amount_paise, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#12392B] flex items-center gap-2">
            <TrendingUp className="w-6 h-6 text-[#D6A746]" />
            Business Analytics &amp; Financial Reports
          </h1>
          <p className="text-xs text-[#59402D] mt-1">
            All amounts in INR ₹ (Asia/Kolkata). {data.formulaNote}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <a
            href="/api/admin/analytics/report?format=csv"
            className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#12392B]/25 px-4 py-2 text-xs font-bold text-[#12392B] hover:bg-[#F1E9D8]"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Export CSV / Excel
          </a>
          <a
            href="/api/admin/analytics/report?format=pdf"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#12392B] text-white px-4 py-2 text-xs font-bold hover:bg-[#0D2B20]"
          >
            <FileText className="w-3.5 h-3.5" />
            Export PDF Report
          </a>
        </div>
      </div>

      {/* Date Range Filters */}
      <div className="flex flex-wrap gap-1.5">
        {DATE_RANGES.map((r) => (
          <button
            key={r.id}
            type="button"
            onClick={() => setRange(r.id)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-bold cursor-pointer transition ${
              range === r.id
                ? "bg-[#12392B] text-white"
                : "bg-white border border-[#12392B]/15 text-[#20251F] hover:bg-[#F1E9D8]"
            }`}
          >
            {r.label}
          </button>
        ))}
      </div>

      {/* Financial KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Metric label="Gross Paid Sales" value={formatINR(data.revenuePaise)} />
        <Metric label="Daily Sales (24h)" value={formatINR(data.dailySalesPaise)} />
        <Metric label="Monthly Sales (30d)" value={formatINR(data.monthlySalesPaise)} />
        <Metric
          label="Estimated Net Profit"
          value={formatINR(data.estimatedProfitPaise - totalExtraExpensesPaise)}
          highlight
        />
        <Metric label="Recorded COGS / Mfg" value={formatINR(data.mfgCostPaise)} />
        <Metric label="Recorded Expenses" value={formatINR(totalExtraExpensesPaise + data.deliveryExpensesPaise)} />
        <Metric label="Gateway Fees + Refunds" value={formatINR(data.gatewayFeesPaise + data.refundsPaise)} />
        <Metric
          label="Customer Retention"
          value={`${data.retentionRate}% (${data.repeatCustomers}/${data.totalCustomers})`}
        />
      </div>

      {/* Recharts Revenue Trend + Best Sellers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-3xl bg-white border border-[#12392B]/15 p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-[#12392B]">
              Revenue Trend (INR)
            </h2>
            <span className="inline-flex items-center gap-1 text-xs text-[#59402D]">
              <Download className="w-3 h-3" />
              {data.totalPaidOrders} paid order(s)
            </span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5DEC9" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="revenueInr"
                  stroke="#12392B"
                  fill="#D6A746"
                  fillOpacity={0.35}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-3xl bg-white border border-[#12392B]/15 p-6 shadow-sm space-y-4">
          <h2 className="font-display text-lg font-bold text-[#12392B]">
            Product Performance (INR)
          </h2>
          {productChart.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-[#59402D]">
              No paid commercial product orders recorded yet.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={productChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5DEC9" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="revenueInr" fill="#12392B" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Expense Management Module */}
      <div className="rounded-3xl bg-white border border-[#12392B]/15 p-6 shadow-sm space-y-4">
        <h2 className="font-display text-lg font-bold text-[#12392B]">
          Business Expenses Log (Packaging, Utilities, Raw Materials, Delivery)
        </h2>
        <form onSubmit={addExpense} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <input
            type="date"
            required
            value={expForm.expense_date}
            onChange={(e) => setExpForm({ ...expForm, expense_date: e.target.value })}
            className="rounded-xl border border-[#12392B]/20 px-3 py-2 text-xs"
          />
          <select
            value={expForm.category}
            onChange={(e) =>
              setExpForm({
                ...expForm,
                category: e.target.value as BusinessExpenseRecord["category"],
              })
            }
            className="rounded-xl border border-[#12392B]/20 px-3 py-2 text-xs"
          >
            <option value="packaging">Packaging Bags / Pouches</option>
            <option value="raw_material">Raw Grain Purchase</option>
            <option value="delivery">Delivery / Fuel</option>
            <option value="gateway">Payment Gateway Fees</option>
            <option value="utilities">Mill Electricity / Utilities</option>
            <option value="other">Other Expense</option>
          </select>
          <input
            required
            placeholder="Expense description"
            value={expForm.description}
            onChange={(e) => setExpForm({ ...expForm, description: e.target.value })}
            className="rounded-xl border border-[#12392B]/20 px-3 py-2 text-xs"
          />
          <div className="flex gap-2">
            <input
              required
              type="number"
              min="1"
              step="0.01"
              placeholder="Amount (INR)"
              value={expForm.amount_rupees}
              onChange={(e) => setExpForm({ ...expForm, amount_rupees: e.target.value })}
              className="w-full rounded-xl border border-[#12392B]/20 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="rounded-xl bg-[#12392B] text-white px-4 py-2 text-xs font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add
            </button>
          </div>
        </form>

        {expenses.length > 0 && (
          <div className="divide-y divide-[#12392B]/10 text-xs">
            {expenses.map((ex) => (
              <div key={ex.id} className="py-2 flex items-center justify-between gap-2">
                <span>
                  <strong>{ex.expense_date}</strong> • <span className="capitalize">{ex.category.replace("_", " ")}</span> — {ex.description}
                </span>
                <div className="flex items-center gap-3">
                  <strong className="text-[#12392B]">{formatINR(ex.amount_paise)}</strong>
                  <button
                    type="button"
                    onClick={() => deleteExpense(ex.id)}
                    aria-label="Delete expense"
                    className="text-[#A54F35] hover:opacity-75 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Metric({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl p-4 border ${
        highlight
          ? "bg-[#12392B] text-white border-[#D6A746]/40"
          : "bg-white text-[#12392B] border-[#12392B]/12"
      }`}
    >
      <p className={`text-xs ${highlight ? "text-[#D6A746]" : "text-[#59402D]"}`}>{label}</p>
      <p className="font-display text-xl font-bold mt-1">{value}</p>
    </div>
  );
}
