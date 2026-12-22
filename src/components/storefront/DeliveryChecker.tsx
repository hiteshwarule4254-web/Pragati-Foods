"use client";

import React, { useState } from "react";
import { AlertCircle, CheckCircle2, LocateFixed, MapPin, Phone } from "lucide-react";
import { screenPinCode, type DeliveryEligibilityResult } from "@/lib/delivery/delivery";

export function DeliveryChecker({
  onVerified,
}: {
  onVerified?: (result: DeliveryEligibilityResult & { pinCode: string; district: string }) => void;
}) {
  const [pinCode, setPinCode] = useState("");
  const [district, setDistrict] = useState("Nandurbar");
  const [villageOrTown, setVillageOrTown] = useState("");
  const [latitude, setLatitude] = useState<string>("");
  const [longitude, setLongitude] = useState<string>("");
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<DeliveryEligibilityResult | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const screen = pinCode.replace(/\D/g, "").length === 6 ? screenPinCode(pinCode) : null;

  const useCurrentLocation = () => {
    setStatusNote(null);
    if (!navigator.geolocation) {
      setStatusNote("GPS location is not supported in this browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude.toFixed(6));
        setLongitude(pos.coords.longitude.toFixed(6));
        setStatusNote("Location coordinates captured. Click Verify Road Distance.");
      },
      () => {
        setStatusNote("Location permission denied. You can enter coordinates or call us to confirm.");
      }
    );
  };

  const handleCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    setChecking(true);
    setResult(null);
    setStatusNote(null);
    try {
      const payload = {
        pinCode,
        district: screen && screen.possibleDistricts.length === 1 ? screen.possibleDistricts[0] : district,
        state: "Maharashtra",
        villageOrTown,
        latitude: latitude ? Number(latitude) : undefined,
        longitude: longitude ? Number(longitude) : undefined,
      };
      const res = await fetch("/api/delivery/check-15km", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.eligibility) {
        setResult(data.eligibility);
        onVerified?.({
          ...data.eligibility,
          pinCode: payload.pinCode,
          district: payload.district,
        });
      }
    } catch {
      setStatusNote("Unable to reach delivery verification service.");
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="rounded-[28px] bg-white border border-[#12392B]/15 p-6 sm:p-8 shadow-sm space-y-5">
      <div className="space-y-1">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#40563A] flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5" />
          Strict 15 km Road-Distance Check
        </p>
        <p className="text-xs text-[#59402D]">
          Available only within <strong>15,000 metres by road</strong> from Lonkheda, Nandurbar inside Nandurbar or Dhule district (Maharashtra).
        </p>
      </div>

      <form onSubmit={handleCheck} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <input
          required
          id="pin-input-main"
          maxLength={6}
          placeholder="6-digit PIN code (e.g. 425409)"
          value={pinCode}
          onChange={(e) => setPinCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          className="rounded-xl border border-[#12392B]/20 bg-[#FAF8F2] px-4 py-3 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#12392B]"
        />

        <select
          id="district-select-15km"
          value={district}
          onChange={(e) => setDistrict(e.target.value)}
          className="rounded-xl border border-[#12392B]/20 bg-[#FAF8F2] px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#12392B]"
        >
          <option value="Nandurbar">Nandurbar District</option>
          <option value="Dhule">Dhule District</option>
        </select>

        <input
          placeholder="Village / Town / Locality"
          value={villageOrTown}
          onChange={(e) => setVillageOrTown(e.target.value)}
          className="sm:col-span-2 rounded-xl border border-[#12392B]/20 bg-[#FAF8F2] px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#12392B]"
        />

        {screen?.requiresDistrictSelection && (
          <p className="sm:col-span-2 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2 text-xs text-amber-950">
            {screen.message}
          </p>
        )}

        <div className="sm:col-span-2 flex flex-wrap gap-2 items-center">
          <button
            type="button"
            onClick={useCurrentLocation}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#12392B]/25 bg-[#F1E9D8] px-4 py-2 text-xs font-bold text-[#12392B] hover:bg-[#D6A746]/30 cursor-pointer"
          >
            <LocateFixed className="w-3.5 h-3.5" />
            Use Current Location
          </button>
          <input
            placeholder="Latitude (optional)"
            value={latitude}
            onChange={(e) => setLatitude(e.target.value)}
            className="w-36 rounded-xl border border-[#12392B]/15 px-3 py-1.5 text-xs font-mono"
          />
          <input
            placeholder="Longitude (optional)"
            value={longitude}
            onChange={(e) => setLongitude(e.target.value)}
            className="w-36 rounded-xl border border-[#12392B]/15 px-3 py-1.5 text-xs font-mono"
          />
        </div>

        <button
          type="submit"
          disabled={checking}
          className="sm:col-span-2 rounded-full bg-[#12392B] text-white py-3 text-sm font-bold hover:bg-[#0B261C] transition cursor-pointer disabled:opacity-60"
        >
          {checking ? "Verifying road distance..." : "Verify 15 km Delivery Eligibility"}
        </button>
      </form>

      {statusNote && <p className="text-xs text-[#40563A] font-medium">{statusNote}</p>}

      {result && (
        <div
          className={`rounded-2xl p-4 text-sm flex items-start gap-2.5 border ${
            result.eligible
              ? "bg-emerald-50 border-emerald-200 text-emerald-950"
              : result.status === "verification_required"
              ? "bg-amber-50 border-amber-200 text-amber-950"
              : "bg-red-50 border-red-200 text-red-950"
          }`}
        >
          {result.eligible ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          )}
          <div className="space-y-1">
            <p className="font-semibold">{result.message}</p>
            {!result.eligible && (
              <a
                href="tel:+919850770544"
                className="inline-flex items-center gap-1 text-xs font-bold underline"
              >
                <Phone className="w-3 h-3" />
                Contact Pragati Foods: +91 9850770544
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
