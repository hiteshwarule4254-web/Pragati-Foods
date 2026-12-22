import crypto from "node:crypto";
import Razorpay from "razorpay";

export function getRazorpayMode(): "test" | "live" {
  return process.env.RAZORPAY_MODE === "live" ? "live" : "test";
}

export function getRazorpayKeyId(): string {
  return process.env.RAZORPAY_KEY_ID || "";
}

export function isRazorpayConfigured(): boolean {
  return Boolean(
    process.env.RAZORPAY_KEY_ID &&
      process.env.RAZORPAY_KEY_SECRET &&
      process.env.RAZORPAY_KEY_ID.startsWith("rzp_")
  );
}

export function isRazorpayTestSimulation(): boolean {
  return !isRazorpayConfigured() && getRazorpayMode() === "test";
}

function getSimulationSecret(): string {
  return process.env.ADMIN_SESSION_SECRET || "virat-aata-local-test-sim-secret-only";
}

function getClient(): Razorpay {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    throw new Error("Razorpay credentials are not configured on the server.");
  }
  if (getRazorpayMode() === "live" && keyId.startsWith("rzp_test_")) {
    throw new Error("Cannot run Live mode with a Test key_id.");
  }
  if (getRazorpayMode() === "test" && keyId.startsWith("rzp_live_")) {
    throw new Error("Refusing to use Live key_id while RAZORPAY_MODE=test.");
  }
  return new Razorpay({ key_id: keyId, key_secret: keySecret });
}

export interface GatewayOrderResult {
  razorpayOrderId: string;
  amountPaise: number;
  currency: "INR";
  keyId: string;
  mode: "test" | "live";
  simulated: boolean;
}

export async function createRazorpayGatewayOrder(params: {
  amountPaise: number;
  receipt: string;
  internalOrderId: string;
  customerPhone: string;
}): Promise<GatewayOrderResult> {
  const mode = getRazorpayMode();

  if (!isRazorpayConfigured()) {
    if (mode === "live") {
      throw new Error("RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are required for Live mode.");
    }
    const simId = `order_sim_${crypto.randomBytes(8).toString("hex")}`;
    return {
      razorpayOrderId: simId,
      amountPaise: params.amountPaise,
      currency: "INR",
      keyId: "rzp_test_simulation",
      mode: "test",
      simulated: true,
    };
  }

  const client = getClient();
  const safeReceipt = params.receipt.slice(0, 40);
  const order = await client.orders.create({
    amount: params.amountPaise,
    currency: "INR",
    receipt: safeReceipt,
    notes: {
      internal_order_id: params.internalOrderId,
      order_number: params.receipt,
      merchant: "VIRAT AATA",
    },
  });

  return {
    razorpayOrderId: order.id,
    amountPaise: Number(order.amount),
    currency: "INR",
    keyId: getRazorpayKeyId(),
    mode,
    simulated: false,
  };
}

export function signSimulatedCheckoutPayload(orderId: string, paymentId: string): string {
  return crypto
    .createHmac("sha256", getSimulationSecret())
    .update(`${orderId}|${paymentId}`)
    .digest("hex");
}

export function verifyRazorpayCheckoutSignature(params: {
  serverRazorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}): boolean {
  const secret = isRazorpayConfigured()
    ? process.env.RAZORPAY_KEY_SECRET!
    : getSimulationSecret();

  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${params.serverRazorpayOrderId}|${params.razorpayPaymentId}`)
    .digest("hex");

  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(params.razorpaySignature || "", "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function verifyRazorpayWebhookSignature(
  rawBody: string,
  signatureHeader: string | null
): boolean {
  if (!signatureHeader) return false;
  const secret =
    process.env.RAZORPAY_WEBHOOK_SECRET ||
    (!isRazorpayConfigured() && getRazorpayMode() === "test"
      ? getSimulationSecret()
      : "");

  if (!secret) return false;

  const expected = crypto
    .createHmac("sha256", secret)
    .update(rawBody)
    .digest("hex");

  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signatureHeader, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export interface FetchedGatewayPayment {
  id: string;
  order_id: string;
  amount: number;
  currency: string;
  status: "created" | "authorized" | "captured" | "refunded" | "failed";
  method: string;
  fee: number;
  tax: number;
  captured: boolean;
  error_description?: string | null;
}

export async function fetchRazorpayPayment(
  paymentId: string,
  fallbackOrderId?: string,
  fallbackAmountPaise?: number
): Promise<FetchedGatewayPayment> {
  if (!isRazorpayConfigured()) {
    if (getRazorpayMode() === "live") {
      throw new Error("Razorpay live keys missing.");
    }
    return {
      id: paymentId,
      order_id: fallbackOrderId || "",
      amount: fallbackAmountPaise || 0,
      currency: "INR",
      status: paymentId.includes("fail")
        ? "failed"
        : paymentId.includes("auth")
          ? "authorized"
          : "captured",
      method: "upi (test sim)",
      fee: 0,
      tax: 0,
      captured: !paymentId.includes("fail") && !paymentId.includes("auth"),
    };
  }

  const client = getClient();
  const p = await client.payments.fetch(paymentId);
  return {
    id: p.id,
    order_id: p.order_id,
    amount: Number(p.amount),
    currency: p.currency,
    status: p.status,
    method: p.method || "online",
    fee: Number((p as unknown as { fee?: number }).fee ?? 0),
    tax: Number((p as unknown as { tax?: number }).tax ?? 0),
    captured: Boolean(p.captured),
    error_description: (p as unknown as { error_description?: string | null }).error_description ?? null,
  };
}

export async function fetchRazorpayOrderPayments(
  razorpayOrderId: string
): Promise<FetchedGatewayPayment[]> {
  if (!isRazorpayConfigured()) {
    return [];
  }
  const client = getClient();
  const res = await client.orders.fetchPayments(razorpayOrderId);
  return (res.items || []).map((p) => ({
    id: p.id,
    order_id: p.order_id,
    amount: Number(p.amount),
    currency: p.currency,
    status: p.status,
    method: p.method || "online",
    fee: Number((p as unknown as { fee?: number }).fee ?? 0),
    tax: Number((p as unknown as { tax?: number }).tax ?? 0),
    captured: Boolean(p.captured),
    error_description: (p as unknown as { error_description?: string | null }).error_description ?? null,
  }));
}

export async function createRazorpayRefund(params: {
  paymentId: string;
  amountPaise: number;
  reason: string;
  receipt?: string;
}): Promise<{ id: string; status: "pending" | "processed" | "failed"; amount: number; raw: unknown }> {
  if (!isRazorpayConfigured()) {
    if (getRazorpayMode() === "live") {
      throw new Error("Razorpay live keys missing.");
    }
    const id = `rfnd_sim_${crypto.randomBytes(6).toString("hex")}`;
    return {
      id,
      status: "processed",
      amount: params.amountPaise,
      raw: { id, payment_id: params.paymentId, amount: params.amountPaise, status: "processed", simulated: true },
    };
  }

  const client = getClient();
  const refund = await client.payments.refund(params.paymentId, {
    amount: params.amountPaise,
    speed: "normal",
    notes: { reason: params.reason.slice(0, 250) },
    receipt: params.receipt ? params.receipt.slice(0, 40) : undefined,
  });

  return {
    id: refund.id,
    status: refund.status,
    amount: Number(refund.amount ?? params.amountPaise),
    raw: refund,
  };
}

export async function fetchRazorpaySettlements(): Promise<
  Array<{
    id: string;
    gross_amount_paise: number;
    fees_paise: number;
    tax_paise: number;
    net_amount_paise: number;
    utr_number: string;
    status: "pending" | "processed" | "failed";
    settled_at: string | null;
  }>
> {
  if (!isRazorpayConfigured()) return [];
  const client = getClient();
  const res = await client.settlements.all({ count: 25 });
  return (res.items || []).map((s) => {
    const gross = Number(s.amount || 0);
    const fees = Number(s.fees || 0);
    const tax = Number(s.tax || 0);
    const net = Number(s.amount_settled ?? Math.max(0, gross - fees - tax));
    return {
      id: s.id,
      gross_amount_paise: gross,
      fees_paise: fees,
      tax_paise: tax,
      net_amount_paise: net,
      utr_number: s.utr || "",
      status: s.status === "processed" ? "processed" : s.status === "failed" ? "failed" : "pending",
      settled_at: s.processed_at ? new Date(s.processed_at * 1000).toISOString() : null,
    };
  });
}
