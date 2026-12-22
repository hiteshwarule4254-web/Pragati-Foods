"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Calculator, MapPin, Phone, Plus, Printer, Truck } from "lucide-react";
import { AdminSubNav } from "@/components/admin/AdminSubNav";
import type {
  DeliveryExpenseRecord,
  DeliveryPersonnel,
  DeliveryStatus,
  Order,
} from "@/lib/data/types";
import type { AdminSession } from "@/lib/security/admin-auth";
import { formatINR } from "@/lib/utils/format";

export function AdminDeliveryClient({
  session,
  initialOrders,
  initialPersonnel,
  initialExpenses,
  supabaseUrl,
  supabasePublishableKey,
}: {
  session: AdminSession;
  initialOrders: Order[];
  initialPersonnel: DeliveryPersonnel[];
  initialExpenses: DeliveryExpenseRecord[];
  supabaseUrl: string;
  supabasePublishableKey: string;
}) {
  const [orders, setOrders] = useState(initialOrders);
  const [personnel, setPersonnel] = useState(initialPersonnel);
  const [expenses, setExpenses] = useState(initialExpenses);
  const [groupBy, setGroupBy] = useState<"village" | "pincode" | "taluka">("village");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [newStaff, setNewStaff] = useState({
    fullName: "",
    phone: "",
    vehicleLabel: "",
    staffCode: "",
  });

  // Self-Delivery Cost Calculator state
  const [calc, setCalc] = useState({
    expenseDate: new Date().toISOString().slice(0, 10),
    personnelId: initialPersonnel[0]?.id || "",
    routeLabel: "",
    distanceKm: 24,
    vehicleMileageKmpl: 35,
    fuelPriceRupees: 105,
    labourCostRupees: 350,
    otherCostRupees: 50,
    completedDeliveriesCount: 6,
    notes: "",
  });

  const liveFuelCost =
    calc.vehicleMileageKmpl > 0
      ? (calc.distanceKm / calc.vehicleMileageKmpl) * calc.fuelPriceRupees
      : 0;
  const liveTotalCost = liveFuelCost + calc.labourCostRupees + calc.otherCostRupees;
  const liveAverageCost =
    calc.completedDeliveriesCount > 0
      ? liveTotalCost / calc.completedDeliveriesCount
      : 0;

  const activeDeliveries = useMemo(
    () =>
      orders.filter(
        (o) =>
          !["cancelled", "CANCELLED", "AWAITING_PAYMENT"].includes(o.order_status)
      ),
    [orders]
  );

  const groupedDeliveries = useMemo(() => {
    const map = new Map<string, Order[]>();
    for (const o of activeDeliveries) {
      const key =
        groupBy === "pincode"
          ? `PIN ${o.pincode_snapshot}`
          : groupBy === "taluka"
            ? `${o.taluka_snapshot}, ${o.district_snapshot}`
            : `${o.village_or_town_snapshot} (${o.pincode_snapshot})`;
      const arr = map.get(key) ?? [];
      arr.push(o);
      map.set(key, arr);
    }
    return Array.from(map.entries());
  }, [activeDeliveries, groupBy]);

  const dailyDeliveredCount = activeDeliveries.filter(
    (o) => (o.delivery?.delivery_status || o.order_status) === "Delivered"
  ).length;
  const dailyFailedCount = activeDeliveries.filter(
    (o) => (o.delivery?.delivery_status || o.order_status) === "Delivery Failed"
  ).length;

  const totalDistanceLogged = expenses.reduce((s, e) => s + Number(e.distance_km), 0);
  const totalFuelLoggedPaise = expenses.reduce((s, e) => s + e.fuel_cost_paise, 0);
  const totalExpensesLoggedPaise = expenses.reduce((s, e) => s + e.total_cost_paise, 0);
  const totalCompletedFromExpenses = expenses.reduce(
    (s, e) => s + e.completed_deliveries_count,
    0
  );
  const avgLoggedCostPaise =
    totalCompletedFromExpenses > 0
      ? Math.round(totalExpensesLoggedPaise / totalCompletedFromExpenses)
      : 0;

  const handleAssign = async (
    orderId: string,
    personnelId: string,
    scheduledDate: string
  ) => {
    const res = await fetch("/api/admin/delivery/assign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "assign_order",
        data: {
          orderId,
          personnelId: personnelId || null,
          scheduledDate: scheduledDate || null,
          deliveryNotes: "",
        },
      }),
    });
    if (res.ok) {
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                assigned_personnel_id: personnelId || null,
                expected_delivery_date: scheduledDate || null,
              }
            : o
        )
      );
      setStatusMsg("Assigned internal delivery rider.");
    }
  };

  const handleDeliveryStatus = async (orderId: string, deliveryStatus: DeliveryStatus) => {
    const res = await fetch(`/api/admin/delivery/${orderId}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        deliveryStatus,
        failureReason: deliveryStatus === "Delivery Failed" ? "Customer unavailable" : "",
        confirmationNote: deliveryStatus === "Delivered" ? "Delivered by internal team" : "",
        deliveryNotes: "",
      }),
    });
    if (res.ok) {
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                delivery: {
                  ...(o.delivery ?? {
                    id: `del-${orderId}`,
                    order_id: orderId,
                    personnel_id: o.assigned_personnel_id ?? null,
                    scheduled_date: o.expected_delivery_date ?? null,
                    attempt_count: 0,
                    failure_reason: "",
                    delivery_notes: "",
                    confirmation_note: "",
                    delivered_at: null,
                  }),
                  delivery_status: deliveryStatus,
                },
              }
            : o
        )
      );
      setStatusMsg(`Delivery status updated to ${deliveryStatus}.`);
    }
  };

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/delivery/assign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "create_personnel", data: newStaff }),
    });
    const data = await res.json();
    if (res.ok && data.personnel) {
      setPersonnel((prev) => [...prev, data.personnel]);
      setNewStaff({ fullName: "", phone: "", vehicleLabel: "", staffCode: "" });
      setStatusMsg("Internal delivery team member added.");
    } else {
      setStatusMsg(data.error || "Could not add staff.");
    }
  };

  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/delivery/assign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create_expense",
        data: {
          expenseDate: calc.expenseDate,
          personnelId: calc.personnelId || null,
          routeLabel: calc.routeLabel || "Local Maharashtra Route",
          distanceKm: calc.distanceKm,
          vehicleMileageKmpl: calc.vehicleMileageKmpl,
          fuelPricePaise: Math.round(calc.fuelPriceRupees * 100),
          labourCostPaise: Math.round(calc.labourCostRupees * 100),
          otherCostPaise: Math.round(calc.otherCostRupees * 100),
          completedDeliveriesCount: calc.completedDeliveriesCount,
          notes: calc.notes,
        },
      }),
    });
    const data = await res.json();
    if (res.ok && data.expense) {
      setExpenses((prev) => [data.expense, ...prev]);
      setStatusMsg("Delivery expense logged.");
    }
  };

  return (
    <div className="min-h-screen bg-ivory">
      <div className="print:hidden">
        <AdminSubNav
          session={session}
          supabaseUrl={supabaseUrl}
          supabasePublishableKey={supabasePublishableKey}
        />
      </div>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-forest">
              Self-Managed Local Delivery System
            </h1>
            <p className="text-xs text-ink-muted">
              Manage VIRAT AATA internal riders, village/PIN manifests, and delivery fuel/labour
              economics. Zero external couriers.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-forest text-ivory px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              <Printer className="w-4 h-4 text-wheat" />
              Print Daily Delivery Manifest
            </button>
            <Link
              href="/delivery-staff"
              className="inline-flex items-center gap-1.5 rounded-xl border border-forest text-forest bg-white px-4 py-2 text-xs font-semibold"
            >
              <Truck className="w-4 h-4" />
              Open Rider Mobile View
            </Link>
          </div>
        </div>

        {statusMsg && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-sm font-semibold text-forest print:hidden">
            {statusMsg}
          </div>
        )}

        {/* Daily Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="rounded-2xl bg-white border border-earth/15 p-3.5">
            <p className="text-[11px] text-ink-muted">Active / Scheduled</p>
            <p className="text-xl font-bold text-forest">{activeDeliveries.length}</p>
          </div>
          <div className="rounded-2xl bg-white border border-earth/15 p-3.5">
            <p className="text-[11px] text-ink-muted">Successful Deliveries</p>
            <p className="text-xl font-bold text-agri">{dailyDeliveredCount}</p>
          </div>
          <div className="rounded-2xl bg-white border border-earth/15 p-3.5">
            <p className="text-[11px] text-ink-muted">Failed Attempts</p>
            <p className="text-xl font-bold text-red-700">{dailyFailedCount}</p>
          </div>
          <div className="rounded-2xl bg-white border border-earth/15 p-3.5">
            <p className="text-[11px] text-ink-muted">Total Distance</p>
            <p className="text-xl font-bold text-charcoal">{totalDistanceLogged} km</p>
          </div>
          <div className="rounded-2xl bg-white border border-earth/15 p-3.5">
            <p className="text-[11px] text-ink-muted">Fuel / Total Expenses</p>
            <p className="text-base font-bold text-earth">
              {formatINR(totalFuelLoggedPaise)} / {formatINR(totalExpensesLoggedPaise)}
            </p>
          </div>
          <div className="rounded-2xl bg-white border border-earth/15 p-3.5">
            <p className="text-[11px] text-ink-muted">Avg Cost / Delivery</p>
            <p className="text-xl font-bold text-forest">{formatINR(avgLoggedCostPaise)}</p>
          </div>
        </div>

        {/* Grouped Delivery Manifest */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-xl font-bold text-forest">
              Daily Delivery Manifest ({activeDeliveries.length} orders)
            </h2>
            <div className="flex items-center gap-2 text-xs print:hidden">
              <span className="font-semibold text-earth">Group by:</span>
              {(["village", "pincode", "taluka"] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGroupBy(g)}
                  className={`rounded-full px-3 py-1 font-semibold capitalize cursor-pointer ${
                    groupBy === g
                      ? "bg-forest text-ivory"
                      : "bg-white border border-earth/20 text-charcoal"
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          {groupedDeliveries.length === 0 ? (
            <div className="rounded-2xl bg-white border border-earth/15 p-8 text-center text-sm text-ink-muted">
              No confirmed orders awaiting delivery yet.
            </div>
          ) : (
            <div className="space-y-5">
              {groupedDeliveries.map(([groupLabel, list]) => (
                <div
                  key={groupLabel}
                  className="rounded-2xl bg-white border border-earth/20 p-4 sm:p-5 space-y-3"
                >
                  <h3 className="font-display font-bold text-base text-forest border-b border-earth/10 pb-2">
                    {groupLabel} — {list.length} order(s)
                  </h3>
                  <div className="space-y-3">
                    {list.map((o) => {
                      const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                        `${o.address_line}, ${o.village_or_town_snapshot}, ${o.taluka_snapshot}, ${o.district_snapshot}, Maharashtra ${o.pincode_snapshot}`
                      )}`;
                      return (
                        <div
                          key={o.id}
                          className="rounded-xl bg-ivory border border-earth/15 p-3.5 grid grid-cols-1 lg:grid-cols-12 gap-3 items-center text-xs"
                        >
                          <div className="lg:col-span-5 space-y-1">
                            <p className="font-bold text-sm text-forest">
                              {o.order_number} — {o.customer_name_snapshot}
                            </p>
                            <p className="text-charcoal">
                              {o.address_line}, {o.village_or_town_snapshot} ({o.pincode_snapshot})
                            </p>
                            <div className="flex flex-wrap gap-3 pt-1">
                              <a
                                href={`tel:${o.customer_phone_snapshot}`}
                                className="inline-flex items-center gap-1 font-semibold text-forest hover:underline"
                              >
                                <Phone className="w-3.5 h-3.5" />
                                {o.customer_phone_snapshot}
                              </a>
                              <a
                                href={mapsUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-semibold text-agri hover:underline"
                              >
                                <MapPin className="w-3.5 h-3.5" />
                                Google Maps
                              </a>
                            </div>
                          </div>

                          <div className="lg:col-span-3 space-y-1 print:hidden">
                            <select
                              defaultValue={o.assigned_personnel_id || ""}
                              onChange={(e) =>
                                handleAssign(
                                  o.id,
                                  e.target.value,
                                  o.expected_delivery_date || new Date().toISOString().slice(0, 10)
                                )
                              }
                              className="w-full rounded-lg border border-earth/25 bg-white px-2.5 py-1.5"
                            >
                              <option value="">Assign Rider...</option>
                              {personnel.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.full_name} ({p.staff_code})
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="lg:col-span-4 print:hidden">
                            <select
                              value={o.delivery?.delivery_status || "Awaiting Preparation"}
                              onChange={(e) =>
                                handleDeliveryStatus(o.id, e.target.value as DeliveryStatus)
                              }
                              className="w-full rounded-lg border border-earth/25 bg-white px-2.5 py-1.5 font-semibold"
                            >
                              <option value="Awaiting Preparation">Awaiting Preparation</option>
                              <option value="Preparing">Preparing</option>
                              <option value="Packed">Packed</option>
                              <option value="Ready for Delivery">Ready for Delivery</option>
                              <option value="Out for Delivery">Out for Delivery</option>
                              <option value="Delivered">Delivered</option>
                              <option value="Delivery Failed">Delivery Failed</option>
                              <option value="Rescheduled">Rescheduled</option>
                              <option value="Returned">Returned</option>
                            </select>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Internal Staff + Cost Calculator */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 print:hidden">
          <form
            onSubmit={handleAddStaff}
            className="lg:col-span-5 rounded-2xl bg-white border border-earth/20 p-5 space-y-4 text-sm"
          >
            <h2 className="font-display text-lg font-bold text-forest flex items-center gap-2">
              <Plus className="w-4 h-4" />
              Internal Delivery Personnel ({personnel.length})
            </h2>
            <ul className="space-y-2 text-xs">
              {personnel.map((p) => (
                <li
                  key={p.id}
                  className="rounded-xl bg-ivory p-2.5 border border-earth/10 flex justify-between"
                >
                  <span>
                    <strong>{p.full_name}</strong> ({p.staff_code})
                  </span>
                  <span className="text-ink-muted">
                    {p.phone} • {p.vehicle_label}
                  </span>
                </li>
              ))}
            </ul>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs pt-2 border-t border-earth/10">
              <input
                type="text"
                required
                placeholder="Full Name"
                value={newStaff.fullName}
                onChange={(e) => setNewStaff({ ...newStaff, fullName: e.target.value })}
                className="rounded-xl border border-earth/25 bg-ivory px-3 py-2"
              />
              <input
                type="tel"
                required
                maxLength={10}
                placeholder="10-digit Mobile"
                value={newStaff.phone}
                onChange={(e) =>
                  setNewStaff({
                    ...newStaff,
                    phone: e.target.value.replace(/\D/g, "").slice(0, 10),
                  })
                }
                className="rounded-xl border border-earth/25 bg-ivory px-3 py-2"
              />
              <input
                type="text"
                required
                placeholder="Staff Code (e.g. VA-DEL-03)"
                value={newStaff.staffCode}
                onChange={(e) => setNewStaff({ ...newStaff, staffCode: e.target.value })}
                className="rounded-xl border border-earth/25 bg-ivory px-3 py-2"
              />
              <input
                type="text"
                placeholder="Vehicle (e.g. Pickup Van)"
                value={newStaff.vehicleLabel}
                onChange={(e) => setNewStaff({ ...newStaff, vehicleLabel: e.target.value })}
                className="rounded-xl border border-earth/25 bg-ivory px-3 py-2"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl bg-forest text-ivory px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              Add Delivery Person
            </button>
          </form>

          {/* Self-Delivery Cost Calculator */}
          <form
            onSubmit={handleSaveExpense}
            className="lg:col-span-7 rounded-2xl bg-white border border-earth/20 p-5 space-y-4 text-sm"
          >
            <h2 className="font-display text-lg font-bold text-forest flex items-center gap-2">
              <Calculator className="w-4 h-4 text-wheat" />
              Self-Delivery Cost Calculator &amp; Expense Log
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-earth mb-1">Date</label>
                <input
                  type="date"
                  value={calc.expenseDate}
                  onChange={(e) => setCalc({ ...calc, expenseDate: e.target.value })}
                  className="w-full rounded-xl border border-earth/25 bg-ivory px-2.5 py-2"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-earth mb-1">Route / Area</label>
                <input
                  type="text"
                  required
                  placeholder="Baramati - Malegaon loop"
                  value={calc.routeLabel}
                  onChange={(e) => setCalc({ ...calc, routeLabel: e.target.value })}
                  className="w-full rounded-xl border border-earth/25 bg-ivory px-2.5 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-earth mb-1">Distance (km)</label>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  value={calc.distanceKm}
                  onChange={(e) => setCalc({ ...calc, distanceKm: Number(e.target.value) })}
                  className="w-full rounded-xl border border-earth/25 bg-ivory px-2.5 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-earth mb-1">Mileage (km/L)</label>
                <input
                  type="number"
                  min={1}
                  step="0.5"
                  value={calc.vehicleMileageKmpl}
                  onChange={(e) =>
                    setCalc({ ...calc, vehicleMileageKmpl: Number(e.target.value) })
                  }
                  className="w-full rounded-xl border border-earth/25 bg-ivory px-2.5 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-earth mb-1">Fuel Price (₹/L)</label>
                <input
                  type="number"
                  min={0}
                  value={calc.fuelPriceRupees}
                  onChange={(e) =>
                    setCalc({ ...calc, fuelPriceRupees: Number(e.target.value) })
                  }
                  className="w-full rounded-xl border border-earth/25 bg-ivory px-2.5 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-earth mb-1">Labour (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={calc.labourCostRupees}
                  onChange={(e) =>
                    setCalc({ ...calc, labourCostRupees: Number(e.target.value) })
                  }
                  className="w-full rounded-xl border border-earth/25 bg-ivory px-2.5 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-earth mb-1">Other (₹)</label>
                <input
                  type="number"
                  min={0}
                  value={calc.otherCostRupees}
                  onChange={(e) =>
                    setCalc({ ...calc, otherCostRupees: Number(e.target.value) })
                  }
                  className="w-full rounded-xl border border-earth/25 bg-ivory px-2.5 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-earth mb-1">Deliveries Done</label>
                <input
                  type="number"
                  min={0}
                  value={calc.completedDeliveriesCount}
                  onChange={(e) =>
                    setCalc({
                      ...calc,
                      completedDeliveriesCount: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-xl border border-earth/25 bg-ivory px-2.5 py-2"
                />
              </div>
            </div>

            <div className="rounded-xl bg-ivory p-3.5 border border-earth/15 grid grid-cols-3 gap-2 text-xs text-center">
              <div>
                <p className="text-ink-muted">Fuel Cost</p>
                <p className="font-bold text-forest">₹{liveFuelCost.toFixed(2)}</p>
              </div>
              <div>
                <p className="text-ink-muted">Total Cost</p>
                <p className="font-bold text-forest">₹{liveTotalCost.toFixed(2)}</p>
              </div>
              <div>
                <p className="text-ink-muted">Avg Cost / Delivery</p>
                <p className="font-bold text-agri">
                  {calc.completedDeliveriesCount > 0
                    ? `₹${liveAverageCost.toFixed(2)}`
                    : "₹0.00 (0 deliveries)"}
                </p>
              </div>
            </div>

            <button
              type="submit"
              className="rounded-xl bg-forest text-ivory px-5 py-2 text-xs font-semibold cursor-pointer"
            >
              Record Delivery Expense
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
