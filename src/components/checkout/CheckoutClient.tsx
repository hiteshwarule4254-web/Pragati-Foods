"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Lock,
  MapPin,
  MessageCircle,
  ShieldCheck,
  ShoppingBag,
  XCircle,
} from "lucide-react";
import { useStore } from "@/components/providers/StoreProvider";
import { SiteFooter } from "@/components/storefront/SiteFooter";
import { SiteHeader } from "@/components/storefront/SiteHeader";
import type {
  Category,
  DeliveryArea,
  DeliveryCheckResponse,
  Language,
  ShippingAddressInput,
} from "@/lib/data/types";
import { buildWhatsAppUrl } from "@/lib/i18n/whatsapp";
import { formatINR, pickLocalized } from "@/lib/utils/format";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, cb: (resp: Record<string, unknown>) => void) => void;
    };
  }
}

const CHECKOUT_COPY: Record<
  Language,
  {
    title: string;
    subtitle: string;
    customerSection: string;
    addressSection: string;
    summarySection: string;
    fullName: string;
    mobile: string;
    altMobile: string;
    emailOptional: string;
    houseNo: string;
    building: string;
    street: string;
    area: string;
    villageTown: string;
    landmark: string;
    taluka: string;
    district: string;
    state: string;
    pincode: string;
    instructions: string;
    checkPin: string;
    editCart: string;
    continueShopping: string;
    contactSupport: string;
    paySecurely: string;
    processing: string;
    subtotal: string;
    discount: string;
    deliveryFee: string;
    taxes: string;
    finalTotal: string;
    free: string;
    emptyCart: string;
    razorpayMethods: string;
  }
> = {
  mr: {
    title: "सुरक्षित ऑनलाइन चेकआउट — VIRAT AATA",
    subtitle: "खाते न बनवता सोप्या पद्धतीने पत्ता भरा आणि Razorpay द्वारे सुरक्षित पेमेंट करा.",
    customerSection: "१. ग्राहकाचा तपशील",
    addressSection: "२. घरपोच डिलिव्हरी पत्ता (महाराष्ट्र)",
    summarySection: "३. ऑर्डर सारांश आणि अंतिम रक्कम",
    fullName: "पूर्ण नाव *",
    mobile: "१० अंकी मोबाईल क्रमांक *",
    altMobile: "पर्यायी मोबाईल क्रमांक (ऐच्छिक)",
    emailOptional: "ईमेल पत्ता (PDF पावतीसाठी ऐच्छिक)",
    houseNo: "घर / दुकान क्रमांक *",
    building: "इमारत / सोसायटीचे नाव",
    street: "रस्ता / गल्ली *",
    area: "भाग / वसाहत *",
    villageTown: "गाव / शहर *",
    landmark: "जवळची खूण (Landmark)",
    taluka: "तालुका *",
    district: "जिल्हा *",
    state: "राज्य",
    pincode: "६ अंकी पिनकोड *",
    instructions: "डिलिव्हरी सूचना (ऐच्छिक)",
    checkPin: "पिनकोड तपासा",
    editCart: "कार्ट बदला",
    continueShopping: "खरेदी सुरू ठेवा",
    contactSupport: "संपर्क साधा",
    paySecurely: "सुरक्षित पेमेंट करा (Razorpay)",
    processing: "पेमेंट सुरू होत आहे...",
    subtotal: "उप-एकूण",
    discount: "सूट (Discount)",
    deliveryFee: "डिलिव्हरी शुल्क",
    taxes: "कर (Taxes)",
    finalTotal: "अंतिम देय रक्कम",
    free: "मोफत",
    emptyCart: "चेकआउटसाठी तुमचे कार्ट रिकामे आहे.",
    razorpayMethods: "UPI (GPay, PhonePe, Paytm, BHIM), डेबिट/क्रेडिट कार्ड आणि नेटबँकिंग उपलब्ध",
  },
  en: {
    title: "Secure Checkout — VIRAT AATA",
    subtitle: "Guest checkout with instant local delivery verification and Razorpay Standard Checkout.",
    customerSection: "1. Customer Details",
    addressSection: "2. Local Delivery Address (Maharashtra)",
    summarySection: "3. Order Summary & Final Payable Amount",
    fullName: "Full Name *",
    mobile: "10-Digit Mobile Number *",
    altMobile: "Alternate Mobile (Optional)",
    emailOptional: "Email Address (Optional, for PDF receipt)",
    houseNo: "House / Flat / Shop No. *",
    building: "Building / Apartment Name",
    street: "Street / Road *",
    area: "Area / Locality *",
    villageTown: "Village or Town *",
    landmark: "Landmark",
    taluka: "Taluka *",
    district: "District *",
    state: "State",
    pincode: "6-Digit PIN Code *",
    instructions: "Delivery Instructions (Optional)",
    checkPin: "Check PIN",
    editCart: "Edit Cart",
    continueShopping: "Continue Shopping",
    contactSupport: "Contact Support",
    paySecurely: "Pay Securely",
    processing: "Preparing Secure Checkout...",
    subtotal: "Subtotal",
    discount: "Applicable Discount",
    deliveryFee: "Delivery Charges",
    taxes: "Applicable Taxes",
    finalTotal: "Final Payable Amount",
    free: "Free",
    emptyCart: "Your cart is currently empty.",
    razorpayMethods: "Supports UPI (GPay, PhonePe, Paytm, BHIM), Debit/Credit Cards & Net Banking",
  },
  hi: {
    title: "सुरक्षित ऑनलाइन चेकआउट — VIRAT AATA",
    subtitle: "बिना रजिस्ट्रेशन के स्थानीय डिलीवरी जांचें और Razorpay द्वारा सुरक्षित भुगतान करें।",
    customerSection: "1. ग्राहक विवरण",
    addressSection: "2. डिलीवरी पता (महाराष्ट्र)",
    summarySection: "3. ऑर्डर सारांश और अंतिम राशि",
    fullName: "पूरा नाम *",
    mobile: "10 अंकों का मोबाइल नंबर *",
    altMobile: "वैकल्पिक मोबाइल नंबर",
    emailOptional: "ईमेल पता (PDF रसीद के लिए वैकल्पिक)",
    houseNo: "मकान / दुकान संख्या *",
    building: "भवन / अपार्टमेंट का नाम",
    street: "सड़क / गली *",
    area: "क्षेत्र / मोहल्ला *",
    villageTown: "गाँव या कस्बा *",
    landmark: "नज़दीकी पहचान (Landmark)",
    taluka: "तालुका *",
    district: "जिला *",
    state: "राज्य",
    pincode: "6 अंकों का पिन कोड *",
    instructions: "डिलीवरी निर्देश (वैकल्पिक)",
    checkPin: "पिन जांचें",
    editCart: "कार्ट बदलें",
    continueShopping: "खरीदारी जारी रखें",
    contactSupport: "सहायता संपर्क",
    paySecurely: "सुरक्षित भुगतान करें (Razorpay)",
    processing: "सुरक्षित पेमेंट खुल रहा है...",
    subtotal: "उप-योग",
    discount: "छूट (Discount)",
    deliveryFee: "डिलीवरी शुल्क",
    taxes: "लागू कर (Taxes)",
    finalTotal: "अंतिम देय राशि",
    free: "मुफ़्त",
    emptyCart: "आपका कार्ट अभी खाली है।",
    razorpayMethods: "UPI (GPay, PhonePe, Paytm, BHIM), डेबिट/क्रेडिट कार्ड और नेटबैंकिंग समर्थित",
  },
};

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window !== "undefined" && window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function CheckoutClient({
  announcementText,
  categories,
  isDemoMode,
  razorpayMode,
}: {
  announcementText: string;
  categories: Category[];
  isDemoMode: boolean;
  razorpayMode: "test" | "live";
}) {
  const {
    language,
    cart,
    cartSubtotalPaise,
    selectedArea,
    setSelectedArea,
    clearCart,
    settings,
  } = useStore();
  const router = useRouter();
  const copy = CHECKOUT_COPY[language] ?? CHECKOUT_COPY.mr;

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [alternatePhone, setAlternatePhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [honeypot, setHoneypot] = useState("");

  const [address, setAddress] = useState<ShippingAddressInput>({
    house_number: "",
    building_name: "",
    street: "",
    area: "",
    village_or_town: selectedArea?.village_or_town || "",
    landmark: "",
    taluka: selectedArea?.taluka || "",
    district: selectedArea?.district || "",
    state: selectedArea?.state || "Maharashtra",
    pincode: selectedArea?.pincode || "",
    delivery_instructions: "",
  });

  const [pinMatches, setPinMatches] = useState<DeliveryArea[]>(
    selectedArea ? [selectedArea] : []
  );
  const [pinStatus, setPinStatus] = useState<DeliveryCheckResponse["state"] | null>(
    selectedArea ? selectedArea.service_status : null
  );
  const [pinChecking, setPinChecking] = useState(false);
  const [pinMessage, setPinMessage] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState(() =>
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `idem-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  );

  // Simulation Checkout Modal state (only active when Razorpay keys are unconfigured in test mode)
  const [simModal, setSimModal] = useState<{
    internalOrderId: string;
    orderNumber: string;
    razorpayOrderId: string;
    amountPaise: number;
    trackingToken: string;
    receiptToken: string;
  } | null>(null);
  const [simProcessing, setSimProcessing] = useState(false);

  const checkPincode = useCallback(
    async (rawPin: string) => {
      const clean = rawPin.trim();
      if (!/^[1-9][0-9]{5}$/.test(clean)) {
        setPinMessage("Please enter a valid 6-digit Indian PIN code.");
        setPinStatus("unavailable");
        setPinMatches([]);
        return;
      }
      setPinChecking(true);
      setPinMessage(null);
      try {
        const res = await fetch(`/api/delivery/check?pincode=${encodeURIComponent(clean)}`);
        const data = (await res.json()) as DeliveryCheckResponse & { error?: string };
        if (!res.ok) {
          setPinMessage(data.error || "Unable to verify PIN code.");
          setPinStatus("unavailable");
          setPinMatches([]);
          return;
        }
        setPinStatus(data.state);
        setPinMatches(data.matches);
        if (data.matches.length > 0) {
          const best =
            data.matches.find((m) => !m.is_suspended && m.service_status === "available") ||
            data.matches[0];
          setSelectedArea(best);
          setAddress((prev) => ({
            ...prev,
            pincode: best.pincode,
            village_or_town: best.village_or_town,
            taluka: best.taluka,
            district: best.district,
            state: best.state || "Maharashtra",
          }));
        } else {
          setSelectedArea(null);
        }
      } catch {
        setPinMessage("Network error checking PIN code.");
      } finally {
        setPinChecking(false);
      }
    },
    [setSelectedArea]
  );

  useEffect(() => {
    if (selectedArea && selectedArea.pincode && pinMatches.length === 0) {
      checkPincode(selectedArea.pincode);
    }
  }, [selectedArea, pinMatches.length, checkPincode]);

  const activeArea = useMemo(() => {
    if (pinMatches.length === 0) return selectedArea;
    return (
      pinMatches.find((m) => m.village_or_town === address.village_or_town) ||
      pinMatches[0]
    );
  }, [pinMatches, address.village_or_town, selectedArea]);

  const areaDeliveryAvailable = Boolean(
    activeArea && !activeArea.is_suspended && activeArea.service_status === "available"
  );
  const deliveryFeePaise = useMemo(() => {
    if (!activeArea) return 0;
    if (
      activeArea.free_delivery_threshold_paise !== null &&
      cartSubtotalPaise >= activeArea.free_delivery_threshold_paise
    ) {
      return 0;
    }
    return activeArea.delivery_fee_paise;
  }, [activeArea, cartSubtotalPaise]);

  const minOrderMissing = Boolean(
    activeArea &&
      activeArea.min_order_paise > 0 &&
      cartSubtotalPaise < activeArea.min_order_paise
  );

  const finalTotalPaise = cartSubtotalPaise + deliveryFeePaise;

  const verifyPaymentOnServer = async (payload: {
    internalOrderId: string;
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
    trackingToken: string;
  }) => {
    const verifyRes = await fetch("/api/payments/razorpay/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        internalOrderId: payload.internalOrderId,
        razorpay_order_id: payload.razorpay_order_id,
        razorpay_payment_id: payload.razorpay_payment_id,
        razorpay_signature: payload.razorpay_signature,
      }),
    });
    const vData = await verifyRes.json();
    if (vData.verified) {
      clearCart();
      router.push(
        `/order/success?order=${encodeURIComponent(vData.orderNumber)}&token=${encodeURIComponent(
          vData.trackingToken
        )}&rtoken=${encodeURIComponent(vData.receiptToken || "")}`
      );
      return;
    }
    if (vData.status === "PENDING") {
      clearCart();
      router.push(
        `/order/pending?order=${encodeURIComponent(vData.orderNumber)}&token=${encodeURIComponent(
          vData.trackingToken || payload.trackingToken
        )}`
      );
      return;
    }
    router.push(
      `/order/failed?order=${encodeURIComponent(vData.orderNumber || "")}&token=${encodeURIComponent(
        vData.trackingToken || payload.trackingToken
      )}&reason=${encodeURIComponent(vData.error || "Verification failed")}`
    );
  };

  const handlePaySecurely = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (!areaDeliveryAvailable || !activeArea) {
      setErrorMsg("Delivery is currently unavailable or requires confirmation for this PIN.");
      return;
    }
    if (minOrderMissing) {
      setErrorMsg(
        `Minimum order amount for ${activeArea.village_or_town} is ${formatINR(
          activeArea.min_order_paise
        )}.`
      );
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    try {
      // Step 1: Server-side validation
      const valRes = await fetch("/api/checkout/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pincode: address.pincode,
          district: address.district,
          taluka: address.taluka,
          village_or_town: address.village_or_town,
          items: cart.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
        }),
      });
      const valData = await valRes.json();
      if (!valRes.ok || !valData.valid) {
        setErrorMsg(valData.error || "Checkout validation failed.");
        setSubmitting(false);
        return;
      }

      // Step 2: Create internal pending order (VA-YYYY-XXXXXX) with idempotency key
      const ordRes = await fetch("/api/orders/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName,
          customerPhone,
          alternatePhone,
          customerEmail,
          address,
          preferredLanguage: language,
          idempotencyKey,
          items: cart.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
          websiteHoneypot: honeypot,
        }),
      });
      const ordData = await ordRes.json();
      if (!ordRes.ok) {
        setErrorMsg(ordData.error || "Could not initialize internal order.");
        setSubmitting(false);
        return;
      }

      // Step 3: Create Razorpay order via official SDK
      const rzpRes = await fetch("/api/payments/razorpay/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ internalOrderId: ordData.orderId }),
      });
      const rzpData = await rzpRes.json();
      if (rzpRes.status === 409 && rzpData.alreadyPaid) {
        clearCart();
        router.push(
          `/order/success?order=${encodeURIComponent(rzpData.orderNumber)}&token=${encodeURIComponent(
            rzpData.trackingToken
          )}&rtoken=${encodeURIComponent(rzpData.receiptToken || "")}`
        );
        return;
      }
      if (!rzpRes.ok) {
        setErrorMsg(rzpData.error || "Could not start Razorpay checkout.");
        setSubmitting(false);
        return;
      }

      // Step 4A: If test simulation mode (keys unconfigured in test mode), show safe test modal
      if (rzpData.simulated) {
        setSimModal({
          internalOrderId: ordData.orderId,
          orderNumber: ordData.orderNumber,
          razorpayOrderId: rzpData.razorpayOrderId,
          amountPaise: rzpData.amountPaise,
          trackingToken: ordData.trackingToken,
          receiptToken: ordData.receiptToken,
        });
        setSubmitting(false);
        return;
      }

      // Step 4B: Open official Razorpay Standard Checkout
      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        setErrorMsg("Unable to load Razorpay Checkout script. Check your internet connection.");
        setSubmitting(false);
        return;
      }

      const rzp = new window.Razorpay({
        key: rzpData.keyId,
        amount: rzpData.amountPaise,
        currency: "INR",
        name: "VIRAT AATA",
        description: `Order ${ordData.orderNumber}`,
        order_id: rzpData.razorpayOrderId,
        prefill: {
          name: customerName,
          contact: customerPhone,
          email: customerEmail || undefined,
        },
        notes: {
          order_number: ordData.orderNumber,
        },
        theme: {
          color: "#173F2B",
        },
        modal: {
          ondismiss: () => {
            setSubmitting(false);
            setErrorMsg(
              "Payment window was closed before completion. You may retry securely or check payment status."
            );
            setIdempotencyKey(
              typeof crypto !== "undefined" && crypto.randomUUID
                ? crypto.randomUUID()
                : `idem-${Date.now()}`
            );
          },
        },
        handler: async (resp: {
          razorpay_payment_id: string;
          razorpay_order_id: string;
          razorpay_signature: string;
        }) => {
          await verifyPaymentOnServer({
            internalOrderId: ordData.orderId,
            razorpay_order_id: resp.razorpay_order_id,
            razorpay_payment_id: resp.razorpay_payment_id,
            razorpay_signature: resp.razorpay_signature,
            trackingToken: ordData.trackingToken,
          });
        },
      });

      rzp.on("payment.failed", (failResp: Record<string, unknown>) => {
        const err = failResp.error as { description?: string } | undefined;
        router.push(
          `/order/failed?order=${encodeURIComponent(ordData.orderNumber)}&token=${encodeURIComponent(
            ordData.trackingToken
          )}&reason=${encodeURIComponent(err?.description || "Payment declined by bank")}`
        );
      });

      rzp.open();
    } catch {
      setErrorMsg("Network error starting checkout.");
      setSubmitting(false);
    }
  };

  const handleSimulatedAction = async (outcome: "captured" | "authorized" | "failed") => {
    if (!simModal) return;
    setSimProcessing(true);
    try {
      const signRes = await fetch("/api/payments/razorpay/sim-sign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          razorpayOrderId: simModal.razorpayOrderId,
          outcome,
        }),
      });
      const signData = await signRes.json();
      if (!signRes.ok) {
        setErrorMsg(signData.error || "Simulation error");
        setSimProcessing(false);
        return;
      }

      await verifyPaymentOnServer({
        internalOrderId: simModal.internalOrderId,
        razorpay_order_id: signData.razorpay_order_id,
        razorpay_payment_id: signData.razorpay_payment_id,
        razorpay_signature: signData.razorpay_signature,
        trackingToken: simModal.trackingToken,
      });
    } catch {
      setErrorMsg("Simulation request failed.");
      setSimProcessing(false);
    }
  };

  const whatsappContactUrl = settings.whatsapp_number
    ? buildWhatsAppUrl(
        settings.whatsapp_number,
        `Namaskar VIRAT AATA, please help confirm delivery for PIN ${address.pincode || "[PIN]"} (${address.village_or_town || "locality"}).`
      )
    : null;

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader
        announcementText={announcementText}
        categories={categories}
        isDemoMode={isDemoMode}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div>
            <h1 className="font-display text-2xl sm:text-4xl font-bold text-forest">
              {copy.title}
            </h1>
            <p className="text-sm text-ink-muted mt-1">{copy.subtitle}</p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-wheat-soft border border-wheat/40 px-3 py-1 text-xs font-bold text-earth">
            <Lock className="w-3.5 h-3.5 text-forest" />
            Razorpay {razorpayMode === "live" ? "Live Mode" : "Test Mode"}
          </span>
        </div>

        {cart.length === 0 ? (
          <div className="rounded-3xl bg-white border border-earth/20 p-10 text-center max-w-xl mx-auto space-y-4">
            <ShoppingBag className="w-12 h-12 text-earth/50 mx-auto" />
            <h2 className="font-display text-2xl font-bold text-forest">{copy.emptyCart}</h2>
            <Link
              href="/products"
              className="inline-flex items-center justify-center rounded-full bg-forest text-ivory px-6 py-3 text-sm font-semibold hover:bg-forest-deep"
            >
              {copy.continueShopping}
            </Link>
          </div>
        ) : (
          <form
            onSubmit={handlePaySecurely}
            className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
          >
            {/* Left Column: Customer Details + Full Address */}
            <div className="lg:col-span-7 space-y-6">
              {/* 1. Customer Details */}
              <section className="rounded-3xl bg-white border border-earth/20 p-5 sm:p-6 space-y-4">
                <h2 className="font-display text-xl font-bold text-forest">
                  {copy.customerSection}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-earth mb-1">
                      {copy.fullName}
                    </label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2.5"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-earth mb-1">
                      {copy.mobile}
                    </label>
                    <input
                      type="tel"
                      required
                      pattern="[6-9][0-9]{9}"
                      maxLength={10}
                      placeholder="98XXXXXXXX"
                      value={customerPhone}
                      onChange={(e) =>
                        setCustomerPhone(e.target.value.replace(/\D/g, "").slice(0, 10))
                      }
                      className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2.5"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-earth mb-1">
                      {copy.altMobile}
                    </label>
                    <input
                      type="tel"
                      maxLength={10}
                      placeholder="Optional"
                      value={alternatePhone}
                      onChange={(e) =>
                        setAlternatePhone(e.target.value.replace(/\D/g, "").slice(0, 10))
                      }
                      className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2.5"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-earth mb-1">
                      {copy.emailOptional}
                    </label>
                    <input
                      type="email"
                      placeholder="customer@example.com"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2.5"
                    />
                  </div>
                </div>
              </section>

              {/* 2. Delivery Address */}
              <section className="rounded-3xl bg-white border border-earth/20 p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-xl font-bold text-forest">
                    {copy.addressSection}
                  </h2>
                  <span className="text-xs font-medium text-ink-muted">
                    Self-managed Maharashtra delivery
                  </span>
                </div>

                {/* Live 6-digit PIN lookup bar */}
                <div className="rounded-2xl bg-ivory border border-earth/20 p-4 space-y-3">
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <div className="flex-1">
                      <label className="block text-xs font-semibold text-earth mb-1">
                        {copy.pincode}
                      </label>
                      <div className="flex items-center rounded-xl border border-earth/25 bg-white px-3">
                        <MapPin className="w-4 h-4 text-forest shrink-0" />
                        <input
                          type="text"
                          required
                          maxLength={6}
                          inputMode="numeric"
                          placeholder="413102"
                          value={address.pincode}
                          onChange={(e) =>
                            setAddress({
                              ...address,
                              pincode: e.target.value.replace(/\D/g, "").slice(0, 6),
                            })
                          }
                          className="w-full bg-transparent px-2.5 py-2 text-sm font-medium focus:outline-none"
                        />
                      </div>
                    </div>
                    <div className="sm:self-end">
                      <button
                        type="button"
                        onClick={() => checkPincode(address.pincode)}
                        disabled={pinChecking}
                        className="w-full sm:w-auto rounded-xl bg-forest text-ivory px-4 py-2 text-sm font-semibold cursor-pointer"
                      >
                        {pinChecking ? "..." : copy.checkPin}
                      </button>
                    </div>
                  </div>

                  {pinMatches.length > 1 && (
                    <div>
                      <label className="block text-xs font-semibold text-earth mb-1">
                        Select Village / Town / Locality
                      </label>
                      <select
                        value={address.village_or_town}
                        onChange={(e) => {
                          const match = pinMatches.find(
                            (m) => m.village_or_town === e.target.value
                          );
                          if (match) {
                            setSelectedArea(match);
                            setAddress({
                              ...address,
                              village_or_town: match.village_or_town,
                              taluka: match.taluka,
                              district: match.district,
                              state: match.state || "Maharashtra",
                            });
                          }
                        }}
                        className="w-full rounded-xl border border-earth/25 bg-white px-3 py-2 text-sm font-medium"
                      >
                        {pinMatches.map((m) => (
                          <option key={m.id} value={m.village_or_town}>
                            {m.village_or_town} ({m.taluka}, {m.district})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {pinMessage && (
                    <p className="text-xs font-semibold text-red-700">{pinMessage}</p>
                  )}

                  {pinStatus === "available" && areaDeliveryAvailable && activeArea && (
                    <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-forest flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-bold">
                          Delivery available: {activeArea.village_or_town}, {activeArea.taluka}
                        </p>
                        <p className="mt-0.5">
                          Fee:{" "}
                          {deliveryFeePaise === 0
                            ? copy.free
                            : formatINR(deliveryFeePaise)}{" "}
                          • {activeArea.estimated_duration_en || activeArea.delivery_schedule_en}
                        </p>
                      </div>
                    </div>
                  )}

                  {(pinStatus === "contact_to_confirm" ||
                    pinStatus === "unavailable" ||
                    (activeArea && !areaDeliveryAvailable)) && (
                    <div className="rounded-xl bg-red-50 border border-red-200 p-3.5 text-xs text-red-900 space-y-2">
                      <p className="font-bold flex items-center gap-1.5">
                        {pinStatus === "contact_to_confirm" ? (
                          <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
                        ) : (
                          <XCircle className="w-4 h-4 shrink-0" />
                        )}
                        {pinStatus === "contact_to_confirm"
                          ? "Delivery availability requires manual confirmation before online payment."
                          : "Delivery is currently unavailable in this location. Payment is blocked."}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <Link
                          href={`/contact?type=unserviceable_area&pincode=${address.pincode}`}
                          className="rounded-lg bg-forest text-ivory px-3 py-1.5 font-semibold"
                        >
                          {copy.contactSupport}
                        </Link>
                        {whatsappContactUrl && (
                          <a
                            href={whatsappContactUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg bg-agri text-white px-3 py-1.5 font-semibold"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            WhatsApp Enquiry
                          </a>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Structured Address Inputs */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div>
                    <label className="block text-xs font-semibold text-earth mb-1">
                      {copy.houseNo}
                    </label>
                    <input
                      type="text"
                      required
                      value={address.house_number}
                      onChange={(e) =>
                        setAddress({ ...address, house_number: e.target.value })
                      }
                      className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-earth mb-1">
                      {copy.building}
                    </label>
                    <input
                      type="text"
                      value={address.building_name}
                      onChange={(e) =>
                        setAddress({ ...address, building_name: e.target.value })
                      }
                      className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-earth mb-1">
                      {copy.street}
                    </label>
                    <input
                      type="text"
                      required
                      value={address.street}
                      onChange={(e) =>
                        setAddress({ ...address, street: e.target.value })
                      }
                      className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-earth mb-1">
                      {copy.area}
                    </label>
                    <input
                      type="text"
                      required
                      value={address.area}
                      onChange={(e) =>
                        setAddress({ ...address, area: e.target.value })
                      }
                      className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-earth mb-1">
                      {copy.villageTown}
                    </label>
                    <input
                      type="text"
                      required
                      value={address.village_or_town}
                      onChange={(e) =>
                        setAddress({ ...address, village_or_town: e.target.value })
                      }
                      className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-earth mb-1">
                      {copy.landmark}
                    </label>
                    <input
                      type="text"
                      value={address.landmark}
                      onChange={(e) =>
                        setAddress({ ...address, landmark: e.target.value })
                      }
                      className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-earth mb-1">
                      {copy.taluka}
                    </label>
                    <input
                      type="text"
                      required
                      value={address.taluka}
                      onChange={(e) =>
                        setAddress({ ...address, taluka: e.target.value })
                      }
                      className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-earth mb-1">
                      {copy.district}
                    </label>
                    <input
                      type="text"
                      required
                      value={address.district}
                      onChange={(e) =>
                        setAddress({ ...address, district: e.target.value })
                      }
                      className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-earth mb-1">
                      {copy.state}
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={address.state}
                      className="w-full rounded-xl border border-earth/15 bg-ivory-muted px-3 py-2 text-ink-muted"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-earth mb-1">
                      {copy.instructions}
                    </label>
                    <input
                      type="text"
                      placeholder="Gate timing, call before arrival..."
                      value={address.delivery_instructions}
                      onChange={(e) =>
                        setAddress({ ...address, delivery_instructions: e.target.value })
                      }
                      className="w-full rounded-xl border border-earth/25 bg-ivory px-3 py-2"
                    />
                  </div>
                </div>
              </section>
            </div>

            {/* Right Column: Order Summary + Pay Securely */}
            <aside className="lg:col-span-5 rounded-3xl bg-white border border-earth/20 p-5 sm:p-6 space-y-5 shadow-xs lg:sticky lg:top-28">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold text-forest">
                  {copy.summarySection}
                </h2>
                <Link
                  href="/cart"
                  className="text-xs font-semibold text-forest underline underline-offset-2"
                >
                  {copy.editCart}
                </Link>
              </div>

              <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                {cart.map((item) => {
                  const name = pickLocalized(language, {
                    en: item.name_en,
                    mr: item.name_mr,
                    hi: item.name_hi,
                  });
                  const pack = pickLocalized(language, {
                    en: item.pack_label_en,
                    mr: item.pack_label_mr,
                    hi: item.pack_label_hi,
                  });
                  return (
                    <div
                      key={item.variantId}
                      className="flex items-center gap-3 rounded-2xl bg-ivory p-2.5 border border-earth/10"
                    >
                      <img
                        src={item.image_url || "/illustrations/pouch-wheat.svg"}
                        alt={name}
                        className="w-12 h-14 rounded-lg object-contain bg-white p-1 shrink-0"
                      />
                      <div className="flex-1 min-w-0 text-xs">
                        <p className="font-bold text-forest truncate">{name}</p>
                        <p className="text-ink-muted">
                          {pack} × {item.quantity} ({formatINR(item.selling_price_paise)} each)
                        </p>
                      </div>
                      <span className="font-bold text-sm text-forest shrink-0">
                        {formatINR(item.selling_price_paise * item.quantity)}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="rounded-2xl bg-ivory p-4 space-y-2 text-sm border border-earth/15">
                <div className="flex justify-between">
                  <span className="text-ink-muted">{copy.subtotal}</span>
                  <span className="font-semibold">{formatINR(cartSubtotalPaise)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink-muted">{copy.discount}</span>
                  <span className="font-semibold">{formatINR(0)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink-muted">{copy.deliveryFee}</span>
                  <span className="font-semibold">
                    {activeArea
                      ? deliveryFeePaise === 0
                        ? copy.free
                        : formatINR(deliveryFeePaise)
                      : "—"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink-muted">{copy.taxes}</span>
                  <span className="text-xs text-ink-muted">
                    {settings.gstin ? "Included (Verified GST)" : "₹0 (Not GST Registered)"}
                  </span>
                </div>
                <div className="flex justify-between text-lg font-bold text-forest pt-2.5 border-t border-earth/15">
                  <span>{copy.finalTotal}</span>
                  <span>{formatINR(finalTotalPaise)}</span>
                </div>
              </div>

              {minOrderMissing && activeArea && (
                <p className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-2.5">
                  Minimum order amount for {activeArea.village_or_town} is{" "}
                  {formatINR(activeArea.min_order_paise)}.
                </p>
              )}

              <input
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
                className="hidden"
                aria-hidden="true"
              />

              {errorMsg && (
                <p role="alert" className="text-xs font-semibold text-red-700 bg-red-50 p-3 rounded-xl border border-red-200">
                  {errorMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting || !areaDeliveryAvailable || minOrderMissing}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-forest text-ivory py-3.5 px-5 text-sm sm:text-base font-bold hover:bg-forest-deep disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer shadow-sm"
              >
                <CreditCard className="w-5 h-5 text-wheat" />
                {submitting
                  ? copy.processing
                  : `${copy.paySecurely} • ${formatINR(finalTotalPaise)}`}
              </button>

              <p className="text-[11px] text-ink-muted text-center leading-relaxed flex items-center justify-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-agri shrink-0" />
                <span>{copy.razorpayMethods}</span>
              </p>

              <div className="flex items-center justify-between pt-2 border-t border-earth/10 text-xs font-semibold">
                <Link
                  href="/products"
                  className="inline-flex items-center gap-1 text-forest hover:underline"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  {copy.continueShopping}
                </Link>
                <Link href="/contact" className="text-earth hover:underline">
                  {copy.contactSupport}
                </Link>
              </div>
            </aside>
          </form>
        )}
      </main>

      {/* Safe Razorpay Test Simulation Modal (ONLY when Razorpay keys aren't configured yet in Test Mode) */}
      {simModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal/65 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Razorpay Test Mode Simulation"
        >
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-earth/20 space-y-4">
            <div className="rounded-xl bg-forest text-ivory p-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-wheat font-bold">RAZORPAY TEST SIMULATION</p>
                <p className="font-display text-lg font-bold">VIRAT AATA</p>
                <p className="text-xs text-ivory/80">Order {simModal.orderNumber}</p>
              </div>
              <p className="text-xl font-bold text-wheat">
                {formatINR(simModal.amountPaise)}
              </p>
            </div>

            <p className="text-xs text-ink-muted leading-relaxed">
              Live/Test Razorpay keys (<code>RAZORPAY_KEY_ID</code> /{" "}
              <code>RAZORPAY_KEY_SECRET</code>) are not configured in <code>.env.local</code> yet.
              Choose a simulated Razorpay outcome below to test server signature verification,
              PDF receipt generation, and inventory updates:
            </p>

            <div className="space-y-2.5">
              <button
                type="button"
                disabled={simProcessing}
                onClick={() => handleSimulatedAction("captured")}
                className="w-full rounded-xl bg-forest text-ivory py-3 px-4 text-sm font-bold hover:bg-forest-deep cursor-pointer"
              >
                Simulate Successful Payment (Captured)
              </button>
              <button
                type="button"
                disabled={simProcessing}
                onClick={() => handleSimulatedAction("authorized")}
                className="w-full rounded-xl bg-amber-100 text-amber-950 border border-amber-300 py-2.5 px-4 text-sm font-semibold cursor-pointer"
              >
                Simulate Pending / Delayed Confirmation
              </button>
              <button
                type="button"
                disabled={simProcessing}
                onClick={() => handleSimulatedAction("failed")}
                className="w-full rounded-xl bg-red-50 text-red-800 border border-red-200 py-2.5 px-4 text-sm font-semibold cursor-pointer"
              >
                Simulate Failed Payment
              </button>
              <button
                type="button"
                disabled={simProcessing}
                onClick={() => setSimModal(null)}
                className="w-full rounded-xl border border-earth/25 py-2 text-xs font-semibold text-ink-muted cursor-pointer"
              >
                Cancel Checkout
              </button>
            </div>
          </div>
        </div>
      )}

      <SiteFooter />
    </div>
  );
}
