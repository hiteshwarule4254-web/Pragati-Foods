"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CalendarClock,
  CheckCircle2,
  LogOut,
  MapPin,
  Navigation,
  Phone,
  Radio,
  RefreshCw,
  Truck,
  XCircle,
} from "lucide-react";
import { formatINR as formatInrFromPaise } from "@/lib/utils/format";

interface WorkerOrder {
  orderId: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  addressLine: string;
  villageOrTown: string;
  taluka: string;
  district: string;
  pincode: string;
  customerNotes: string;
  deliveryStatus: string;
  scheduledDate: string | null;
  deliveredAt: string | null;
  failureReason: string;
  confirmationNote: string;
  paymentMethod: string;
  paymentCollected: boolean;
  collectAmountPaise: number;
  itemsSummary: string;
  itemCount: number;
}

interface WorkerInfo {
  staffCode: string;
  fullName: string;
  email: string;
}

export function DeliveryStaffClient({
  isAdmin,
  initialWorker,
}: {
  isAdmin: boolean;
  initialWorker: WorkerInfo | null;
}) {
  const [worker, setWorker] = useState<WorkerInfo | null>(initialWorker);
  const [identifier, setIdentifier] = useState("vikas@virataata.in");
  const [password, setPassword] = useState("");
  const [orders, setOrders] = useState<WorkerOrder[]>([]);
  const [tab, setTab] = useState<"today" | "pending" | "completed">("today");
  const [loading, setLoading] = useState(false);
  const [liveConnected, setLiveConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadAssigned = useCallback(async (overrideCode?: string) => {
    setLoading(true);
    setError(null);
    try {
      const code = overrideCode ?? worker?.staffCode ?? "";
      const query = code ? `?staffCode=${encodeURIComponent(code)}` : "";
      const res = await fetch(`/api/delivery-staff${query}`);
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401) setWorker(null);
        setError(data.error || "Unable to load assigned deliveries.");
        return;
      }
      if (data.staff) {
        setWorker({
          staffCode: data.staff.staffCode,
          fullName: data.staff.fullName,
          email: data.staff.email || "",
        });
      }
      setOrders(data.orders ?? []);
    } catch {
      setError("Network error while loading deliveries.");
    } finally {
      setLoading(false);
    }
  }, [worker?.staffCode]);

  useEffect(() => {
    if (worker || isAdmin) {
      void loadAssigned();
    }
  }, [worker?.staffCode, isAdmin]);

  useEffect(() => {
    if (!worker && !isAdmin) return;
    const es = new EventSource("/api/events/stream");
    es.addEventListener("connected", () => setLiveConnected(true));
    es.addEventListener("sync", () => {
      void loadAssigned();
    });
    es.onerror = () => setLiveConnected(false);
    return () => es.close();
  }, [worker, isAdmin, loadAssigned]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/delivery-staff/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid credentials.");
        return;
      }
      setWorker({
        staffCode: data.worker.staffCode,
        fullName: data.worker.fullName,
        email: data.worker.email || "",
      });
      setPassword("");
      await loadAssigned(data.worker.staffCode);
    } catch {
      setError("Login failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/delivery-staff/login", { method: "DELETE" });
    setWorker(null);
    setOrders([]);
  };

  const updateOrderStatus = async (
    orderId: string,
    deliveryStatus: "Out for Delivery" | "Delivered" | "Delivery Failed" | "Rescheduled"
  ) => {
    setError(null);
    setNotice(null);
    let note = "";
    let failureReason = "";
    let scheduledDate: string | undefined;

    if (deliveryStatus === "Delivered") {
      note = window.prompt("Optional confirmation note (e.g. Handed to family member):") || "";
    } else if (deliveryStatus === "Delivery Failed") {
      failureReason = window.prompt("Reason for failed delivery:") || "Customer unavailable";
    } else if (deliveryStatus === "Rescheduled") {
      scheduledDate =
        window.prompt("Enter new delivery date (YYYY-MM-DD):", new Date().toISOString().slice(0, 10)) ||
        undefined;
    }

    const res = await fetch("/api/delivery-staff", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orderId,
        staffCode: worker?.staffCode,
        deliveryStatus,
        note,
        failureReason,
        scheduledDate,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not update status.");
      return;
    }
    setNotice(`Order ${data.orderNumber} updated to "${data.deliveryStatus}".`);
    await loadAssigned();
  };

  if (!worker && !isAdmin) {
    return (
      <div className="min-h-screen bg-[#102A20] flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-sm rounded-3xl bg-[#FAF7EF] p-6 shadow-xl space-y-5">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-[#173F2B] text-[#E2BE78] flex items-center justify-center mx-auto">
              <Truck className="w-6 h-6" />
            </div>
            <h1 className="font-display text-2xl font-bold text-[#102A20]">
              VIRAT AATA Rider App
            </h1>
            <p className="text-xs text-[#59402D]">
              Sign in with your individual delivery worker account.
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-3.5">
            <div>
              <label htmlFor="worker-id" className="block text-xs font-bold text-[#102A20] mb-1">
                Worker Email or Staff Code
              </label>
              <input
                id="worker-id"
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="vikas@virataata.in or VA-DEL-01"
                className="w-full rounded-xl border border-[#59402D]/25 bg-white px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="worker-pw" className="block text-xs font-bold text-[#102A20] mb-1">
                Worker Password / Passcode
              </label>
              <input
                id="worker-pw"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your passcode"
                className="w-full rounded-xl border border-[#59402D]/25 bg-white px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="rounded-xl bg-[#F2EBDD] p-3 text-[11px] text-[#59402D] space-y-0.5">
              <p className="font-bold text-[#102A20]">Local Demo Staff Accounts:</p>
              <p>1. <code>vikas@virataata.in</code> / <code>VA-DEL-01</code></p>
              <p>2. <code>mahesh@virataata.in</code> / <code>VA-DEL-02</code></p>
              <p>Default demo passcode: <code>demo-staff-2026</code></p>
            </div>

            {error && (
              <p role="alert" className="text-xs font-semibold text-red-700">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-[#173F2B] text-white py-3 text-sm font-bold hover:bg-[#102A20] cursor-pointer"
            >
              {loading ? "Signing in..." : "Open My Assigned Deliveries"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const todayStr = new Date().toISOString().slice(0, 10);
  const completedCount = orders.filter((o) => o.deliveryStatus === "Delivered").length;
  const pendingCount = orders.filter((o) => o.deliveryStatus !== "Delivered").length;
  const todayCount = orders.filter(
    (o) => !o.scheduledDate || o.scheduledDate === todayStr || o.deliveryStatus === "Out for Delivery"
  ).length;

  const visibleOrders = orders.filter((o) => {
    if (tab === "completed") return o.deliveryStatus === "Delivered";
    if (tab === "pending") return o.deliveryStatus !== "Delivered";
    return !o.scheduledDate || o.scheduledDate === todayStr || o.deliveryStatus === "Out for Delivery";
  });

  return (
    <div className="min-h-screen bg-[#FAF7EF] pb-12">
      <header className="bg-[#102A20] text-white px-4 py-4 sticky top-0 z-30 shadow-sm">
        <div className="max-w-lg mx-auto flex items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Truck className="w-5 h-5 text-[#E2BE78]" />
              <h1 className="font-display text-lg font-bold">
                {worker ? worker.fullName : "Delivery Dispatch"}
              </h1>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-white/70 mt-0.5">
              <span>{worker ? worker.staffCode : "Admin View"}</span>
              <span className="inline-flex items-center gap-1 text-emerald-300 font-semibold">
                <Radio className="w-2.5 h-2.5" />
                {liveConnected ? "LIVE" : "SYNC"}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => loadAssigned()}
              className="rounded-full bg-white/10 p-2 hover:bg-white/20 cursor-pointer"
              aria-label="Refresh assigned deliveries"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            {worker && (
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-full bg-[#C89B4B] text-[#102A20] px-3 py-1.5 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Exit
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-lg mx-auto px-4 pt-4 space-y-4">
        {/* Compact Worker Stats */}
        <div className="grid grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={() => setTab("today")}
            className={`rounded-2xl p-3 text-center border cursor-pointer ${
              tab === "today"
                ? "bg-[#173F2B] text-white border-[#173F2B]"
                : "bg-white text-[#102A20] border-[#59402D]/15"
            }`}
          >
            <p className="font-display text-xl font-bold">{todayCount}</p>
            <p className="text-[11px] font-semibold opacity-85">Today</p>
          </button>
          <button
            type="button"
            onClick={() => setTab("pending")}
            className={`rounded-2xl p-3 text-center border cursor-pointer ${
              tab === "pending"
                ? "bg-[#173F2B] text-white border-[#173F2B]"
                : "bg-white text-[#102A20] border-[#59402D]/15"
            }`}
          >
            <p className="font-display text-xl font-bold">{pendingCount}</p>
            <p className="text-[11px] font-semibold opacity-85">Pending</p>
          </button>
          <button
            type="button"
            onClick={() => setTab("completed")}
            className={`rounded-2xl p-3 text-center border cursor-pointer ${
              tab === "completed"
                ? "bg-[#173F2B] text-white border-[#173F2B]"
                : "bg-white text-[#102A20] border-[#59402D]/15"
            }`}
          >
            <p className="font-display text-xl font-bold">{completedCount}</p>
            <p className="text-[11px] font-semibold opacity-85">Completed</p>
          </button>
        </div>

        {notice && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-semibold text-emerald-900">
            {notice}
          </div>
        )}
        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-semibold text-red-900">
            {error}
          </div>
        )}

        {visibleOrders.length === 0 ? (
          <div className="rounded-3xl bg-white border border-[#59402D]/15 p-10 text-center text-sm text-[#59402D]">
            No {tab} deliveries assigned to your account.
          </div>
        ) : (
          <div className="space-y-4">
            {visibleOrders.map((o) => {
              const mapsQuery = encodeURIComponent(
                `${o.addressLine}, ${o.villageOrTown}, ${o.taluka}, ${o.district}, Maharashtra ${o.pincode}`
              );
              const isDone = o.deliveryStatus === "Delivered";
              return (
                <article
                  key={o.orderId}
                  className="rounded-3xl bg-white border border-[#59402D]/15 p-5 shadow-sm space-y-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono text-xs font-bold text-[#173F2B]">
                        {o.orderNumber}
                      </span>
                      <h2 className="font-display text-xl font-bold text-[#102A20]">
                        {o.customerName}
                      </h2>
                    </div>
                    <span
                      className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                        isDone
                          ? "bg-emerald-100 text-emerald-900"
                          : "bg-[#F2EBDD] text-[#173F2B]"
                      }`}
                    >
                      {o.deliveryStatus}
                    </span>
                  </div>

                  {/* Collection indicator only — no revenue or profit shown to workers */}
                  <div
                    className={`rounded-xl px-3.5 py-2 text-xs font-bold flex items-center justify-between ${
                      o.paymentCollected
                        ? "bg-emerald-50 text-emerald-900 border border-emerald-200"
                        : "bg-amber-50 text-amber-950 border border-amber-300"
                    }`}
                  >
                    <span>
                      {o.paymentCollected ? "PREPAID — Do Not Collect Cash" : "COLLECT ON DELIVERY"}
                    </span>
                    <span>
                      {o.paymentCollected ? "PAID" : formatInrFromPaise(o.collectAmountPaise)}
                    </span>
                  </div>

                  <div className="space-y-1.5 text-sm text-[#242621]">
                    <p className="flex items-start gap-2">
                      <MapPin className="w-4 h-4 text-[#A74D32] shrink-0 mt-0.5" />
                      <span>
                        {o.addressLine}, {o.villageOrTown}, {o.taluka}, {o.district} —{" "}
                        <strong>{o.pincode}</strong>
                      </span>
                    </p>
                    <p className="rounded-xl bg-[#FAF7EF] px-3 py-2 text-xs font-semibold text-[#173F2B]">
                      Items ({o.itemCount}): {o.itemsSummary}
                    </p>
                    {o.customerNotes && (
                      <p className="text-xs text-[#59402D]">
                        <strong>Note:</strong> {o.customerNotes}
                      </p>
                    )}
                  </div>

                  {/* Primary Large Touch Controls */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <a
                      href={`tel:${o.customerPhone}`}
                      className="rounded-2xl bg-[#F2EBDD] text-[#102A20] py-3 text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-[#E2BE78]/40"
                    >
                      <Phone className="w-4 h-4" />
                      Call Customer
                    </a>
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${mapsQuery}`}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-2xl bg-[#F2EBDD] text-[#102A20] py-3 text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-[#E2BE78]/40"
                    >
                      <Navigation className="w-4 h-4" />
                      Open Google Maps
                    </a>
                  </div>

                  {!isDone && (
                    <div className="grid grid-cols-2 gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => updateOrderStatus(o.orderId, "Out for Delivery")}
                        className="rounded-2xl bg-[#173F2B] text-white py-3 text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-[#102A20] cursor-pointer"
                      >
                        <Truck className="w-4 h-4" />
                        Start Delivery
                      </button>
                      <button
                        type="button"
                        onClick={() => updateOrderStatus(o.orderId, "Delivered")}
                        className="rounded-2xl bg-emerald-700 text-white py-3 text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-emerald-800 cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        Mark Delivered
                      </button>
                      <button
                        type="button"
                        onClick={() => updateOrderStatus(o.orderId, "Delivery Failed")}
                        className="rounded-2xl border border-[#A74D32]/30 text-[#A74D32] py-2.5 text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-red-50 cursor-pointer"
                      >
                        <XCircle className="w-4 h-4" />
                        Delivery Failed
                      </button>
                      <button
                        type="button"
                        onClick={() => updateOrderStatus(o.orderId, "Rescheduled")}
                        className="rounded-2xl border border-[#59402D]/25 text-[#59402D] py-2.5 text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-[#FAF7EF] cursor-pointer"
                      >
                        <CalendarClock className="w-4 h-4" />
                        Reschedule
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
