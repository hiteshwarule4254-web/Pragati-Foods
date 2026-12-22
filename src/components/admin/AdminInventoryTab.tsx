"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, Boxes, Plus, RefreshCw } from "lucide-react";
import type { InventoryBatchItem, InventoryItemType, InventoryMovementRecord } from "@/lib/data/types";

export function AdminInventoryTab() {
  const [batches, setBatches] = useState<InventoryBatchItem[]>([]);
  const [movements, setMovements] = useState<InventoryMovementRecord[]>([]);
  const [filter, setFilter] = useState<"all" | InventoryItemType>("all");
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const [form, setForm] = useState({
    item_type: "raw_material" as InventoryItemType,
    name: "",
    sku_or_code: "",
    batch_number: "",
    unit: "kg",
    quantity_available: "100",
    reorder_level: "25",
    unit_cost_paise: "3200",
    manufactured_date: "",
    expiry_date: "",
    notes: "",
  });

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/inventory");
      const data = await res.json();
      setBatches(data.batches ?? []);
      setMovements(data.movements ?? []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const res = await fetch("/api/admin/inventory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        quantity_available: Number(form.quantity_available),
        reorder_level: Number(form.reorder_level),
        unit_cost_paise: Number(form.unit_cost_paise),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error || "Could not create batch.");
      return;
    }
    setMsg(`Batch ${data.batch.batch_number} added.`);
    setForm({ ...form, name: "", sku_or_code: "", batch_number: "", notes: "" });
    await load();
  };

  const adjustQty = async (id: string, delta: number) => {
    const reason = delta > 0 ? "Stock restock" : "Production consumption / dispatch";
    await fetch("/api/admin/inventory", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, delta, reason }),
    });
    await load();
  };

  const visible =
    filter === "all" ? batches : batches.filter((b) => b.item_type === filter);
  const lowStockCount = batches.filter((b) => b.quantity_available <= b.reorder_level).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#102A20]">
            Batch Inventory Management
          </h1>
          <p className="text-sm text-[#59402D]">
            Track raw grain lots, finished packed flour, and packaging pouches with manufacturing & expiry dates.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#173F2B]/25 px-4 py-2 text-xs font-bold text-[#173F2B] hover:bg-[#F2EBDD] cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      {lowStockCount > 0 && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-950 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
          <span>
            <strong>{lowStockCount}</strong> inventory item(s) are at or below reorder level.
          </span>
        </div>
      )}

      <form
        onSubmit={handleAdd}
        className="rounded-3xl bg-white border border-[#59402D]/15 p-5 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
      >
        <div className="sm:col-span-2 lg:col-span-4 flex items-center gap-2 text-sm font-bold text-[#173F2B]">
          <Plus className="w-4 h-4" />
          Add New Batch Lot
        </div>
        <select
          value={form.item_type}
          onChange={(e) => setForm({ ...form, item_type: e.target.value as InventoryItemType })}
          className="rounded-xl border border-[#59402D]/20 px-3 py-2 text-sm bg-[#FAF7EF]"
        >
          <option value="raw_material">Raw Material (Grain)</option>
          <option value="finished_product">Finished Product (Packed)</option>
          <option value="packaging">Packaging (Pouches/Labels)</option>
        </select>
        <input
          required
          placeholder="Item Name (e.g. Whole Wheat Grain)"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          className="rounded-xl border border-[#59402D]/20 px-3 py-2 text-sm"
        />
        <input
          required
          placeholder="Batch No. (e.g. VA-LOT-2612)"
          value={form.batch_number}
          onChange={(e) => setForm({ ...form, batch_number: e.target.value })}
          className="rounded-xl border border-[#59402D]/20 px-3 py-2 text-sm"
        />
        <input
          placeholder="SKU / Code"
          value={form.sku_or_code}
          onChange={(e) => setForm({ ...form, sku_or_code: e.target.value })}
          className="rounded-xl border border-[#59402D]/20 px-3 py-2 text-sm"
        />
        <input
          type="number"
          min="0"
          placeholder="Quantity"
          value={form.quantity_available}
          onChange={(e) => setForm({ ...form, quantity_available: e.target.value })}
          className="rounded-xl border border-[#59402D]/20 px-3 py-2 text-sm"
        />
        <input
          placeholder="Unit (kg / packs / pcs)"
          value={form.unit}
          onChange={(e) => setForm({ ...form, unit: e.target.value })}
          className="rounded-xl border border-[#59402D]/20 px-3 py-2 text-sm"
        />
        <input
          type="date"
          title="Manufacturing Date"
          value={form.manufactured_date}
          onChange={(e) => setForm({ ...form, manufactured_date: e.target.value })}
          className="rounded-xl border border-[#59402D]/20 px-3 py-2 text-sm"
        />
        <input
          type="date"
          title="Expiry Date"
          value={form.expiry_date}
          onChange={(e) => setForm({ ...form, expiry_date: e.target.value })}
          className="rounded-xl border border-[#59402D]/20 px-3 py-2 text-sm"
        />
        <button
          type="submit"
          className="sm:col-span-2 lg:col-span-4 rounded-xl bg-[#173F2B] text-white py-2.5 text-sm font-bold hover:bg-[#102A20] cursor-pointer"
        >
          Save Inventory Batch
        </button>
        {msg && <p className="sm:col-span-2 lg:col-span-4 text-xs font-semibold text-emerald-800">{msg}</p>}
      </form>

      <div className="flex flex-wrap gap-2">
        {(["all", "raw_material", "finished_product", "packaging"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={`rounded-full px-4 py-1.5 text-xs font-bold capitalize cursor-pointer ${
              filter === tab
                ? "bg-[#173F2B] text-white"
                : "bg-white border border-[#59402D]/20 text-[#242621]"
            }`}
          >
            {tab.replace("_", " ")}
          </button>
        ))}
      </div>

      <div className="rounded-3xl bg-white border border-[#59402D]/15 overflow-x-auto shadow-sm">
        <table className="w-full text-left text-sm min-w-[780px]">
          <thead className="bg-[#F2EBDD] text-[#102A20] text-xs uppercase">
            <tr>
              <th className="px-4 py-3">Item / Batch</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Available</th>
              <th className="px-4 py-3">Mfg / Expiry</th>
              <th className="px-4 py-3">Adjust</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#59402D]/10">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-[#59402D]">
                  Loading inventory batches...
                </td>
              </tr>
            ) : visible.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-[#59402D]">
                  No inventory batches in this category yet.
                </td>
              </tr>
            ) : (
              visible.map((b) => {
                const isLow = b.quantity_available <= b.reorder_level;
                return (
                  <tr key={b.id} className={isLow ? "bg-amber-50/50" : ""}>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#102A20] flex items-center gap-1.5">
                        <Boxes className="w-3.5 h-3.5 text-[#C89B4B]" />
                        {b.name}
                      </p>
                      <p className="text-xs text-[#59402D]">
                        {b.sku_or_code} • Batch: <strong>{b.batch_number}</strong>
                      </p>
                    </td>
                    <td className="px-4 py-3 capitalize text-xs font-semibold">
                      {b.item_type.replace("_", " ")}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`font-bold ${isLow ? "text-amber-700" : "text-[#173F2B]"}`}>
                        {b.quantity_available} {b.unit}
                      </span>
                      {isLow && (
                        <span className="ml-2 rounded-full bg-amber-200 text-amber-950 px-2 py-0.5 text-[10px] font-bold">
                          LOW
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#59402D]">
                      {b.manufactured_date || "—"} / {b.expiry_date || "N/A"}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => adjustQty(b.id, -10)}
                          className="rounded-lg border border-[#59402D]/20 px-2 py-1 text-xs font-bold hover:bg-[#FAF7EF] cursor-pointer"
                        >
                          -10
                        </button>
                        <button
                          type="button"
                          onClick={() => adjustQty(b.id, 10)}
                          className="rounded-lg bg-[#173F2B] text-white px-2 py-1 text-xs font-bold hover:bg-[#102A20] cursor-pointer"
                        >
                          +10
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {movements.length > 0 && (
        <div className="rounded-3xl bg-white border border-[#59402D]/15 p-5 shadow-sm space-y-3">
          <h2 className="font-display text-lg font-bold text-[#102A20]">
            Recent Stock Movement History
          </h2>
          <div className="divide-y divide-[#59402D]/10 text-xs">
            {movements.slice(0, 12).map((m) => (
              <div key={m.id} className="py-2 flex flex-wrap justify-between gap-2">
                <span>
                  <strong>{m.item_name}</strong> ({m.sku_or_code}) — {m.reason}
                </span>
                <span className={m.delta >= 0 ? "text-emerald-700 font-bold" : "text-[#A74D32] font-bold"}>
                  {m.delta >= 0 ? `+${m.delta}` : m.delta}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
