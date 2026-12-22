"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Download, LogOut, MessageSquareWarning, Package, User } from "lucide-react";
import { SiteFooter } from "@/components/storefront/SiteFooter";
import { SiteHeader } from "@/components/storefront/SiteHeader";
import { formatINR as formatInrFromPaise } from "@/lib/utils/format";

interface ProfileOrder {
  id: string;
  orderNumber: string;
  createdAt: string;
  orderStatus: string;
  paymentStatus: string;
  deliveryStatus: string;
  grandTotalPaise: number;
  villageOrTown: string;
  pincode: string;
  items: Array<{ name: string; pack: string; qty: number }>;
  hasReceipt: boolean;
  receiptToken: string | null;
  trackingUrl: string;
}

export function CustomerAccountClient() {
  const [loading, setLoading] = useState(true);
  const [signedIn, setSignedIn] = useState(false);
  const [phone, setPhone] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [orders, setOrders] = useState<ProfileOrder[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  const [complaint, setComplaint] = useState({
    orderNumber: "",
    category: "delivery",
    subject: "",
    message: "",
  });
  const [complaintResult, setComplaintResult] = useState<string | null>(null);

  const loadProfile = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/customer/profile");
      const data = await res.json();
      setSignedIn(Boolean(data.signedIn));
      if (data.profile) {
        setPhone(data.profile.phone || "");
        setFullName(data.profile.full_name || "");
        setEmail(data.profile.email || "");
      }
      setOrders(data.orders ?? []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadProfile();
  }, []);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const res = await fetch("/api/customer/profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "signin", phone, fullName, email }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error || "Could not sign in.");
      return;
    }
    setMsg("Profile saved.");
    await loadProfile();
  };

  const handleSignOut = async () => {
    await fetch("/api/customer/profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "signout" }),
    });
    setSignedIn(false);
    setOrders([]);
  };

  const submitComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    setComplaintResult(null);
    const res = await fetch("/api/complaints", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        orderNumber: complaint.orderNumber,
        customerName: fullName || "Customer",
        customerPhone: phone,
        customerEmail: email,
        category: complaint.category,
        subject: complaint.subject,
        message: complaint.message,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setComplaintResult(data.error || "Could not submit ticket.");
      return;
    }
    setComplaintResult(`Support ticket ${data.ticketNumber} submitted. Our team will contact you.`);
    setComplaint({ orderNumber: "", category: "delivery", subject: "", message: "" });
  };

  return (
    <div className="min-h-screen bg-[#FAF7EF] text-[#242621] flex flex-col">
      <SiteHeader />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-14 space-y-10">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.24em] text-[#697451]">
              Customer Portal
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#102A20]">
              My Account & Previous Orders
            </h1>
          </div>
          {signedIn && (
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#59402D]/25 px-4 py-2 text-xs font-bold cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          )}
        </div>

        {loading ? (
          <p className="text-sm text-[#59402D]">Loading your account...</p>
        ) : !signedIn ? (
          <form
            onSubmit={handleSignIn}
            className="max-w-lg rounded-[32px] bg-white border border-[#59402D]/15 p-7 shadow-sm space-y-4"
          >
            <div className="flex items-center gap-2 text-[#173F2B]">
              <User className="w-5 h-5" />
              <h2 className="font-display text-xl font-bold">
                Access Your Profile & Order History
              </h2>
            </div>
            <p className="text-xs text-[#59402D]">
              Guest checkout is always available. Enter your 10-digit mobile number to view past orders and downloadable receipts (Stage 1 demo access).
            </p>
            <input
              required
              type="tel"
              placeholder="10-digit Mobile Number"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-xl border border-[#59402D]/20 px-4 py-2.5 text-sm"
            />
            <input
              type="text"
              placeholder="Full Name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-xl border border-[#59402D]/20 px-4 py-2.5 text-sm"
            />
            <input
              type="email"
              placeholder="Email (optional, for receipts)"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-[#59402D]/20 px-4 py-2.5 text-sm"
            />
            <button
              type="submit"
              className="w-full rounded-full bg-[#173F2B] text-white py-3 text-sm font-bold hover:bg-[#102A20] cursor-pointer"
            >
              Continue to My Orders
            </button>
            {msg && <p className="text-xs font-semibold text-[#A74D32]">{msg}</p>}
          </form>
        ) : (
          <div className="space-y-8">
            <section className="space-y-4">
              <h2 className="font-display text-2xl font-bold text-[#102A20] flex items-center gap-2">
                <Package className="w-5 h-5 text-[#C89B4B]" />
                Previous Orders ({orders.length})
              </h2>
              {orders.length === 0 ? (
                <div className="rounded-3xl bg-white border border-[#59402D]/15 p-8 text-center space-y-3">
                  <p className="text-sm text-[#59402D]">
                    No orders found for mobile number <strong>{phone}</strong> yet.
                  </p>
                  <Link
                    href="/products"
                    className="inline-flex rounded-full bg-[#173F2B] text-white px-5 py-2 text-xs font-bold"
                  >
                    Explore Flours
                  </Link>
                </div>
              ) : (
                <div className="space-y-4">
                  {orders.map((o) => (
                    <article
                      key={o.id}
                      className="rounded-3xl bg-white border border-[#59402D]/15 p-5 shadow-sm flex flex-wrap items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <p className="font-mono text-xs font-bold text-[#173F2B]">
                          {o.orderNumber}
                        </p>
                        <p className="text-sm font-semibold text-[#102A20]">
                          {o.items.map((i) => `${i.name} (${i.pack}) × ${i.qty}`).join(", ")}
                        </p>
                        <p className="text-xs text-[#59402D]">
                          {o.villageOrTown} — {o.pincode} • Status: <strong>{o.deliveryStatus}</strong>
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-3">
                        <strong className="font-display text-lg text-[#102A20]">
                          {formatInrFromPaise(o.grandTotalPaise)}
                        </strong>
                        <Link
                          href={o.trackingUrl}
                          className="rounded-full border border-[#173F2B]/25 px-4 py-1.5 text-xs font-bold text-[#173F2B]"
                        >
                          Track Order
                        </Link>
                        {o.hasReceipt && o.receiptToken && (
                          <a
                            href={`/api/receipts/download?orderNumber=${encodeURIComponent(o.orderNumber)}&token=${encodeURIComponent(o.receiptToken)}`}
                            className="inline-flex items-center gap-1 rounded-full bg-[#173F2B] text-white px-4 py-1.5 text-xs font-bold"
                          >
                            <Download className="w-3.5 h-3.5" />
                            Receipt PDF
                          </a>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>

            {/* Complaint / Support Submission */}
            <section className="rounded-[32px] bg-[#F2EBDD] border border-[#59402D]/15 p-6 sm:p-8 space-y-4">
              <h2 className="font-display text-2xl font-bold text-[#102A20] flex items-center gap-2">
                <MessageSquareWarning className="w-5 h-5 text-[#A74D32]" />
                Report an Issue or Complaint
              </h2>
              <form onSubmit={submitComplaint} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  placeholder="Order ID (optional, e.g. VA-2026-000001)"
                  value={complaint.orderNumber}
                  onChange={(e) => setComplaint({ ...complaint, orderNumber: e.target.value })}
                  className="rounded-xl bg-white border border-[#59402D]/20 px-3.5 py-2.5 text-sm"
                />
                <select
                  value={complaint.category}
                  onChange={(e) => setComplaint({ ...complaint, category: e.target.value })}
                  className="rounded-xl bg-white border border-[#59402D]/20 px-3.5 py-2.5 text-sm"
                >
                  <option value="delivery">Delivery Delay / Issue</option>
                  <option value="quality">Product Quality</option>
                  <option value="packaging">Damaged Packaging</option>
                  <option value="payment">Payment / Receipt</option>
                  <option value="other">Other</option>
                </select>
                <input
                  required
                  placeholder="Subject"
                  value={complaint.subject}
                  onChange={(e) => setComplaint({ ...complaint, subject: e.target.value })}
                  className="sm:col-span-2 rounded-xl bg-white border border-[#59402D]/20 px-3.5 py-2.5 text-sm"
                />
                <textarea
                  required
                  rows={3}
                  placeholder="Describe your issue..."
                  value={complaint.message}
                  onChange={(e) => setComplaint({ ...complaint, message: e.target.value })}
                  className="sm:col-span-2 rounded-xl bg-white border border-[#59402D]/20 px-3.5 py-2.5 text-sm"
                />
                <button
                  type="submit"
                  className="sm:col-span-2 rounded-full bg-[#173F2B] text-white py-3 text-xs font-bold hover:bg-[#102A20] cursor-pointer"
                >
                  Submit Support Ticket
                </button>
              </form>
              {complaintResult && (
                <p className="text-xs font-semibold text-emerald-800">{complaintResult}</p>
              )}
            </section>
          </div>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
