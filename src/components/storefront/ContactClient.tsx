"use client";

import React, { useState } from "react";
import { Mail, MapPin, MessageCircle, Phone, Send } from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";
import { SiteFooter } from "@/components/storefront/SiteFooter";
import { SiteHeader } from "@/components/storefront/SiteHeader";
import type { Category, EnquiryType } from "@/lib/data/types";
import { buildWhatsAppUrl } from "@/lib/i18n/whatsapp";

export function ContactClient({
  announcementText,
  categories,
  initialType,
  initialPincode,
  isDemoMode,
}: {
  announcementText: string;
  categories: Category[];
  initialType: EnquiryType;
  initialPincode: string;
  isDemoMode: boolean;
}) {
  const { dict, settings } = useStore();
  const [enquiryType, setEnquiryType] = useState<EnquiryType>(initialType);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [district, setDistrict] = useState("");
  const [taluka, setTaluka] = useState("");
  const [villageOrTown, setVillageOrTown] = useState("");
  const [pincode, setPincode] = useState(initialPincode);
  const [businessOrHousehold, setBusinessOrHousehold] = useState("household");
  const [productInterest, setProductInterest] = useState("");
  const [message, setMessage] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setStatusMsg(null);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enquiryType,
          fullName,
          phone,
          email,
          district,
          taluka,
          villageOrTown,
          pincode,
          businessOrHousehold,
          productInterest,
          message,
          websiteHoneypot: honeypot,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Unable to submit enquiry.");
      } else {
        setStatusMsg("Enquiry recorded. Our team will reach out directly by phone or WhatsApp.");
        setFullName("");
        setPhone("");
        setMessage("");
      }
    } catch {
      setErrorMsg("Network error submitting enquiry.");
    } finally {
      setSubmitting(false);
    }
  };

  const waUrl = settings.whatsapp_number
    ? buildWhatsAppUrl(
        settings.whatsapp_number,
        `Hello ${settings.brand_name}, I would like to discuss a local / bulk enquiry.`
      )
    : null;

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader
        announcementText={announcementText}
        categories={categories}
        isDemoMode={isDemoMode}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 space-y-5">
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-forest">
              {dict.nav.contact}
            </h1>
            <p className="text-sm sm:text-base text-ink-muted">
              Reach out for local area delivery confirmation, kirana store bulk rates,
              small hotel/catering requirements, or customer feedback.
            </p>

            <div className="rounded-2xl bg-white border border-earth/15 p-5 space-y-3 text-sm">
              <p className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-forest shrink-0 mt-1" />
                <span>{settings.business_address}</span>
              </p>
              <p className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-forest shrink-0" />
                <span>{settings.contact_phone || "[Phone Pending Owner Entry]"}</span>
              </p>
              <p className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-forest shrink-0" />
                <span>{settings.contact_email || "[Email Pending Owner Entry]"}</span>
              </p>
              {waUrl && (
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-full bg-forest text-ivory px-4 py-2 text-xs font-semibold"
                >
                  <MessageCircle className="w-4 h-4 text-wheat" />
                  Chat on WhatsApp
                </a>
              )}
            </div>
          </div>

          <form
            onSubmit={handleSubmit}
            className="lg:col-span-7 rounded-3xl bg-white border border-earth/20 p-6 space-y-4 shadow-xs"
          >
            <h2 className="font-display text-2xl font-bold text-forest">
              Order &amp; Bulk Enquiry Form
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-earth mb-1">
                  Enquiry Type
                </label>
                <select
                  value={enquiryType}
                  onChange={(e) => setEnquiryType(e.target.value as EnquiryType)}
                  className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2 text-sm"
                >
                  <option value="general">General Enquiry</option>
                  <option value="bulk_order">Kirana / Hotel Bulk Order</option>
                  <option value="unserviceable_area">Area Delivery Request</option>
                  <option value="product_question">Product Question</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-earth mb-1">
                  {dict.cart.customerType}
                </label>
                <select
                  value={businessOrHousehold}
                  onChange={(e) => setBusinessOrHousehold(e.target.value)}
                  className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2 text-sm"
                >
                  <option value="household">{dict.cart.customerTypes.household}</option>
                  <option value="retailer">{dict.cart.customerTypes.retailer}</option>
                  <option value="hotel_restaurant">
                    {dict.cart.customerTypes.hotel_restaurant}
                  </option>
                  <option value="other">{dict.cart.customerTypes.other}</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-earth mb-1">
                  {dict.cart.customerName} *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-earth mb-1">
                  {dict.cart.customerPhone} *
                </label>
                <input
                  type="tel"
                  required
                  pattern="[6-9][0-9]{9}"
                  maxLength={10}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                  className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold text-earth mb-1">
                  PIN Code
                </label>
                <input
                  type="text"
                  maxLength={6}
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-earth mb-1">
                  Village / Town
                </label>
                <input
                  type="text"
                  value={villageOrTown}
                  onChange={(e) => setVillageOrTown(e.target.value)}
                  className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-earth mb-1">
                  Taluka
                </label>
                <input
                  type="text"
                  value={taluka}
                  onChange={(e) => setTaluka(e.target.value)}
                  className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-earth mb-1">
                  District
                </label>
                <input
                  type="text"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-earth mb-1">
                  Email (Optional)
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-earth mb-1">
                  Products / Monthly Qty Interest
                </label>
                <input
                  type="text"
                  value={productInterest}
                  onChange={(e) => setProductInterest(e.target.value)}
                  placeholder="e.g. Wheat Atta 10kg x 5 sacks"
                  className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-earth mb-1">
                Message *
              </label>
              <textarea
                required
                minLength={5}
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2 text-sm"
              />
            </div>

            <input
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
              className="hidden"
              aria-hidden="true"
            />

            {errorMsg && <p className="text-xs font-semibold text-red-700">{errorMsg}</p>}
            {statusMsg && <p className="text-xs font-semibold text-forest">{statusMsg}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-forest text-ivory px-6 py-3 text-sm font-semibold hover:bg-forest-deep cursor-pointer"
            >
              <Send className="w-4 h-4 text-wheat" />
              {submitting ? "Sending..." : "Submit Enquiry"}
            </button>
          </form>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
