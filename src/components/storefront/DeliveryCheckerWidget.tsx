"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  MapPin,
  MessageCircle,
  Store,
  XCircle,
} from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";
import type { DeliveryArea, DeliveryCheckResponse } from "@/lib/data/types";
import { buildWhatsAppUrl } from "@/lib/i18n/whatsapp";
import { formatINR, pickLocalized } from "@/lib/utils/format";

export function DeliveryCheckerWidget({
  compact = false,
  onAreaSelected,
}: {
  compact?: boolean;
  onAreaSelected?: (area: DeliveryArea) => void;
}) {
  const { language, dict, selectedArea, setSelectedArea, settings } = useStore();
  const [pincode, setPincode] = useState(selectedArea?.pincode || "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DeliveryCheckResponse | null>(null);
  const [chosenId, setChosenId] = useState<string>(selectedArea?.id || "");

  const handleCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = pincode.trim();
    if (!/^[1-9][0-9]{5}$/.test(cleaned)) {
      setError(dict.deliveryChecker.invalidPincode);
      setResult(null);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/delivery/check?pincode=${encodeURIComponent(cleaned)}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || dict.deliveryChecker.invalidPincode);
        setResult(null);
      } else {
        const typed = data as DeliveryCheckResponse;
        setResult(typed);
        if (typed.matches.length > 0) {
          const first =
            typed.matches.find((m) => !m.is_suspended && m.service_status === "available") ||
            typed.matches[0];
          setChosenId(first.id);
          setSelectedArea(first);
          onAreaSelected?.(first);
        } else {
          setChosenId("");
          setSelectedArea(null);
        }
      }
    } catch {
      setError("Network error while checking PIN code.");
    } finally {
      setLoading(false);
    }
  };

  const activeArea =
    result?.matches.find((m) => m.id === chosenId) ||
    (result?.matches.length ? result.matches[0] : null) ||
    (selectedArea && selectedArea.pincode === pincode.trim() ? selectedArea : null);

  const confirmWhatsappUrl = settings.whatsapp_number
    ? buildWhatsAppUrl(
        settings.whatsapp_number,
        `Hello ${settings.brand_name}, please confirm delivery availability for PIN ${pincode.trim()}${
          activeArea ? ` (${activeArea.village_or_town}, ${activeArea.taluka})` : ""
        }.`
      )
    : null;

  return (
    <div
      className={`rounded-2xl bg-white border border-earth/20 ${
        compact ? "p-4" : "p-5 sm:p-6 shadow-xs"
      }`}
    >
      <form onSubmit={handleCheck} className="flex flex-col sm:flex-row gap-2.5">
        <div className="flex-1">
          <label
            htmlFor={compact ? "pin-input-compact" : "pin-input-main"}
            className="block text-xs font-semibold text-earth mb-1"
          >
            {dict.deliveryChecker.pincodeLabel}
          </label>
          <div className="flex items-center rounded-xl border border-earth/25 bg-ivory px-3 focus-within:border-forest focus-within:ring-1 focus-within:ring-forest">
            <MapPin className="w-4 h-4 text-forest shrink-0" />
            <input
              id={compact ? "pin-input-compact" : "pin-input-main"}
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={pincode}
              onChange={(e) => setPincode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder={dict.deliveryChecker.pincodePlaceholder}
              className="w-full bg-transparent px-2.5 py-2.5 text-sm font-medium text-charcoal focus:outline-none"
            />
          </div>
        </div>
        <div className="sm:self-end">
          <button
            type="submit"
            disabled={loading}
            className="w-full sm:w-auto rounded-xl bg-forest text-ivory px-5 py-2.5 text-sm font-semibold hover:bg-forest-deep disabled:opacity-60 transition-colors cursor-pointer"
          >
            {loading ? dict.deliveryChecker.checking : dict.deliveryChecker.checkBtn}
          </button>
        </div>
      </form>

      {error && (
        <p className="mt-2.5 text-xs font-medium text-red-700" role="alert">
          {error}
        </p>
      )}

      {/* Demo sample PINs helper */}
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px] text-ink-muted">
        <span>Try demo PINs:</span>
        {["413102", "413115", "413106", "411038"].map((samplePin) => (
          <button
            key={samplePin}
            type="button"
            onClick={() => setPincode(samplePin)}
            className="rounded-md bg-ivory-muted px-2 py-0.5 font-mono text-forest hover:bg-wheat-soft cursor-pointer"
          >
            {samplePin}
          </button>
        ))}
      </div>

      {result && (
        <div className="mt-4 pt-4 border-t border-earth/15 space-y-3">
          {result.matches.length > 1 && (
            <div>
              <label
                htmlFor="area-select"
                className="block text-xs font-semibold text-earth mb-1"
              >
                {dict.deliveryChecker.selectAreaLabel}
              </label>
              <select
                id="area-select"
                value={chosenId}
                onChange={(e) => {
                  setChosenId(e.target.value);
                  const found = result.matches.find((m) => m.id === e.target.value);
                  if (found) {
                    setSelectedArea(found);
                    onAreaSelected?.(found);
                  }
                }}
                className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2 text-sm font-medium text-charcoal focus:border-forest focus:outline-none"
              >
                {result.matches.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.village_or_town} — {m.taluka}, {m.district}
                  </option>
                ))}
              </select>
            </div>
          )}

          {activeArea && !activeArea.is_suspended && activeArea.service_status === "available" && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 space-y-1.5 text-sm">
              <div className="flex items-center gap-2 font-bold text-forest">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>
                  {dict.deliveryChecker.availableBadge}: {activeArea.village_or_town} (
                  {activeArea.taluka}, {activeArea.district})
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-charcoal pt-1">
                <p>
                  <strong>{dict.deliveryChecker.feeLabel}:</strong>{" "}
                  {activeArea.delivery_fee_paise === 0
                    ? dict.deliveryChecker.freeLabel
                    : formatINR(activeArea.delivery_fee_paise)}
                </p>
                {activeArea.min_order_paise > 0 && (
                  <p>
                    <strong>{dict.deliveryChecker.minOrderLabel}:</strong>{" "}
                    {formatINR(activeArea.min_order_paise)}
                  </p>
                )}
                {activeArea.free_delivery_threshold_paise !== null && (
                  <p>
                    <strong>{dict.deliveryChecker.freeThresholdLabel}:</strong>{" "}
                    {formatINR(activeArea.free_delivery_threshold_paise)}
                  </p>
                )}
                {activeArea.pickup_available && (
                  <p className="inline-flex items-center gap-1 text-forest font-semibold">
                    <Store className="w-3.5 h-3.5" />
                    {dict.deliveryChecker.pickupAvailable}
                  </p>
                )}
              </div>
              <p className="text-xs text-ink-muted pt-1">
                <strong>{dict.deliveryChecker.scheduleLabel}:</strong>{" "}
                {pickLocalized(language, {
                  en: activeArea.delivery_schedule_en,
                  mr: activeArea.delivery_schedule_mr,
                  hi: activeArea.delivery_schedule_hi,
                })}
              </p>
            </div>
          )}

          {activeArea &&
            (activeArea.is_suspended || activeArea.service_status === "contact_to_confirm") && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 space-y-2 text-sm">
                <div className="flex items-center gap-2 font-bold text-amber-900">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>
                    {dict.deliveryChecker.confirmBadge}: {activeArea.village_or_town} (
                    {activeArea.taluka}, {activeArea.district})
                  </span>
                </div>
                <p className="text-xs text-amber-900/90">
                  {activeArea.is_suspended
                    ? "Delivery is temporarily paused for this route. Please check with us before ordering."
                    : pickLocalized(language, {
                        en: activeArea.delivery_schedule_en,
                        mr: activeArea.delivery_schedule_mr,
                        hi: activeArea.delivery_schedule_hi,
                      })}
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  {confirmWhatsappUrl && (
                    <a
                      href={confirmWhatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-forest text-ivory px-3 py-1.5 text-xs font-semibold"
                    >
                      <MessageCircle className="w-3.5 h-3.5 text-wheat" />
                      {dict.deliveryChecker.whatsappConfirmCta}
                    </a>
                  )}
                  <Link
                    href={`/contact?type=unserviceable_area&pincode=${result.pincode}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-800/30 bg-white px-3 py-1.5 text-xs font-semibold text-amber-950"
                  >
                    {dict.deliveryChecker.enquiryCta}
                  </Link>
                </div>
              </div>
            )}

          {(!activeArea || activeArea.service_status === "unavailable") && (
            <div className="rounded-xl bg-red-50 border border-red-200 p-3.5 space-y-2 text-sm">
              <div className="flex items-center gap-2 font-bold text-red-900">
                <XCircle className="w-4 h-4 shrink-0" />
                <span>
                  {dict.deliveryChecker.unavailableBadge} ({result.pincode})
                </span>
              </div>
              <p className="text-xs text-red-900/85">
                Stage 1 delivery covers selected Maharashtra talukas only. You can submit an
                enquiry to request coverage or bulk pickup.
              </p>
              <Link
                href={`/contact?type=unserviceable_area&pincode=${result.pincode}`}
                className="inline-flex items-center gap-1.5 rounded-lg bg-forest text-ivory px-3.5 py-2 text-xs font-semibold"
              >
                {dict.deliveryChecker.enquiryCta}
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
