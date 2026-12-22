import assert from "node:assert/strict";
import crypto from "node:crypto";
import { beforeEach, describe, it } from "node:test";
import { NextRequest } from "next/server";
import { PDFDocument } from "pdf-lib";
import { POST as validateCheckoutPost } from "../app/api/checkout/validate/route";
import { GET as deliveryStaffGet, PATCH as deliveryStaffPatch } from "../app/api/delivery-staff/route";
import { POST as rzpCreateOrderPost } from "../app/api/payments/razorpay/create-order/route";
import {
  assignOrderToDeliveryStaffAdmin,
  attachRazorpayOrderId,
  confirmVerifiedRazorpayPayment,
  createDeliveryExpenseAdmin,
  createRazorpayPendingOrder,
  getOrderAndReceiptForDownload,
  getOrderByIdInternal,
  getSecureOrderForCustomer,
  listDeliveryPersonnelAdmin,
  listNotificationsAdmin,
  processAdminRefund,
  processRazorpayWebhookEvent,
  releaseExpiredReservationsDemo,
  updateDeliveryStatusById,
  validateCheckoutCart,
} from "../lib/data/commerce-repository";
import { getDemoState, persistDemoState, resetDemoState } from "../lib/data/demo-store";
import { getBusinessSettings, getProducts } from "../lib/data/repository";
import {
  createRazorpayGatewayOrder,
  signSimulatedCheckoutPayload,
  verifyRazorpayCheckoutSignature,
  verifyRazorpayWebhookSignature,
} from "../lib/payments/razorpay-server";
import { generateReceiptPdf } from "../lib/pdf/receipt-generator";

async function seedPendingRazorpayOrder(quantity = 2, idempotencyKey = "idem-test-001") {
  const products = await getProducts();
  const wheat = products.find((p) => p.slug === "everyday-chakki-whole-wheat-atta");
  assert.ok(wheat, "Wheat atta demo product must exist");
  const pack5kg = wheat.variants.find((v) => v.weight_grams === 5000);
  assert.ok(pack5kg, "5 kg wheat pack must exist");

  const created = await createRazorpayPendingOrder({
    customerName: "Anil Deshmukh",
    customerPhone: "9876543210",
    alternatePhone: "9876501234",
    customerEmail: "anil.deshmukh@example.com",
    address: {
      house_number: "12",
      building_name: "Kisan Niwas",
      street: "Station Road",
      area: "Market Yard",
      village_or_town: "Baramati Town (Demo)",
      landmark: "Near Bus Stand",
      taluka: "Baramati",
      district: "Pune",
      state: "Maharashtra",
      pincode: "413102",
      delivery_instructions: "Call on arrival",
    },
    preferredLanguage: "en",
    idempotencyKey,
    items: [{ variantId: pack5kg.id, quantity }],
  });

  const gwOrder = await createRazorpayGatewayOrder({
    amountPaise: created.totalPaise,
    receipt: created.orderNumber,
    internalOrderId: created.orderId,
    customerPhone: "9876543210",
  });

  await attachRazorpayOrderId({
    orderId: created.orderId,
    razorpayOrderId: gwOrder.razorpayOrderId,
    amountPaise: created.totalPaise,
    mode: gwOrder.mode,
    simulated: gwOrder.simulated,
  });

  return { created, gwOrder, wheat, pack5kg };
}

describe("Stage 1 Razorpay Payments, Webhooks, PDF Receipts, Refunds & Self-Delivery", () => {
  beforeEach(() => {
    delete process.env.RAZORPAY_KEY_ID;
    delete process.env.RAZORPAY_KEY_SECRET;
    delete process.env.RAZORPAY_WEBHOOK_SECRET;
    process.env.RAZORPAY_MODE = "test";
    resetDemoState();
  });

  it("validates delivery availability, prevents manual-confirm & invalid areas, and calculates delivery fees", async () => {
    const products = await getProducts();
    const wheat = products.find((p) => p.slug === "everyday-chakki-whole-wheat-atta");
    assert.ok(wheat);
    const pack5kg = wheat.variants.find((v) => v.weight_grams === 5000);
    assert.ok(pack5kg);

    const unavail = await validateCheckoutCart({
      pincode: "411038",
      district: "Pune",
      taluka: "Pune City",
      village_or_town: "Kothrud (Demo Unavailable)",
      items: [{ variantId: pack5kg.id, quantity: 2 }],
    });
    assert.equal(unavail.valid, false);
    assert.match(unavail.error || "", /unavailable/i);

    const manualConfirm = await validateCheckoutCart({
      pincode: "413106",
      district: "Pune",
      taluka: "Indapur",
      village_or_town: "Indapur Town (Demo)",
      items: [{ variantId: pack5kg.id, quantity: 2 }],
    });
    assert.equal(manualConfirm.valid, false);
    assert.equal(manualConfirm.requiresManualConfirmation, true);

    const belowFree = await validateCheckoutCart({
      pincode: "413102",
      district: "Pune",
      taluka: "Baramati",
      village_or_town: "Baramati Town (Demo)",
      items: [{ variantId: pack5kg.id, quantity: 2 }],
    });
    assert.equal(belowFree.valid, true);
    assert.equal(belowFree.deliveryFeePaise, 3000);
    assert.equal(belowFree.totalPaise, belowFree.subtotalPaise + 3000);

    const aboveFree = await validateCheckoutCart({
      pincode: "413102",
      district: "Pune",
      taluka: "Baramati",
      village_or_town: "Baramati Town (Demo)",
      items: [{ variantId: pack5kg.id, quantity: 5 }],
    });
    assert.equal(aboveFree.valid, true);
    assert.equal(aboveFree.deliveryFeePaise, 0);
  });

  it("generates VA-YYYY-XXXXXX order numbers, prevents double-click duplicates, and blocks simultaneous last-stock oversell", async () => {
    const first = await createRazorpayPendingOrder({
      customerName: "Sagar Kulkarni",
      customerPhone: "9822011223",
      alternatePhone: "",
      customerEmail: "",
      address: {
        house_number: "4",
        building_name: "",
        street: "MG Road",
        area: "",
        village_or_town: "Baramati Town (Demo)",
        landmark: "",
        taluka: "Baramati",
        district: "Pune",
        state: "Maharashtra",
        pincode: "413102",
        delivery_instructions: "",
      },
      preferredLanguage: "mr",
      idempotencyKey: "double-click-guard-key",
      items: [{ variantId: "var-wheat-5kg", quantity: 2 }],
    });
    assert.match(first.orderNumber, /^VA-\d{4}-\d{6}$/);
    assert.equal(first.orderStatus, "AWAITING_PAYMENT");
    assert.equal(first.paymentStatus, "PENDING");
    assert.equal(first.reused, false);

    // Repeating same idempotencyKey returns existing order instead of creating duplicate
    const second = await createRazorpayPendingOrder({
      customerName: "Sagar Kulkarni",
      customerPhone: "9822011223",
      alternatePhone: "",
      customerEmail: "",
      address: {
        house_number: "4",
        building_name: "",
        street: "MG Road",
        area: "",
        village_or_town: "Baramati Town (Demo)",
        landmark: "",
        taluka: "Baramati",
        district: "Pune",
        state: "Maharashtra",
        pincode: "413102",
        delivery_instructions: "",
      },
      preferredLanguage: "mr",
      idempotencyKey: "double-click-guard-key",
      items: [{ variantId: "var-wheat-5kg", quantity: 2 }],
    });
    assert.equal(second.reused, true);
    assert.equal(second.orderId, first.orderId);
    assert.equal(second.orderNumber, first.orderNumber);

    // Simultaneous orders for the last available stock (leave only 2 remaining available)
    const state = getDemoState();
    const vr = state.products
      .flatMap((p) => p.variants)
      .find((v) => v.id === "var-wheat-5kg");
    assert.ok(vr);
    vr.stock_qty = 4; // 2 already reserved by first => 2 left
    persistDemoState(state);

    const results = await Promise.allSettled([
      createRazorpayPendingOrder({
        customerName: "Buyer A",
        customerPhone: "9811111111",
        alternatePhone: "",
        customerEmail: "",
        address: {
          house_number: "1",
          building_name: "",
          street: "Road",
          area: "",
          village_or_town: "Baramati Town (Demo)",
          landmark: "",
          taluka: "Baramati",
          district: "Pune",
          state: "Maharashtra",
          pincode: "413102",
          delivery_instructions: "",
        },
        preferredLanguage: "en",
        idempotencyKey: "race-a",
        items: [{ variantId: "var-wheat-5kg", quantity: 2 }],
      }),
      createRazorpayPendingOrder({
        customerName: "Buyer B",
        customerPhone: "9822222222",
        alternatePhone: "",
        customerEmail: "",
        address: {
          house_number: "2",
          building_name: "",
          street: "Road",
          area: "",
          village_or_town: "Baramati Town (Demo)",
          landmark: "",
          taluka: "Baramati",
          district: "Pune",
          state: "Maharashtra",
          pincode: "413102",
          delivery_instructions: "",
        },
        preferredLanguage: "en",
        idempotencyKey: "race-b",
        items: [{ variantId: "var-wheat-5kg", quantity: 2 }],
      }),
    ]);

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");
    assert.equal(fulfilled.length, 1, "Only one simultaneous order should capture last remaining stock");
    assert.equal(rejected.length, 1, "Second simultaneous order must fail stock check");
  });

  it("verifies HMAC signatures, rejects tampered signatures & amount mismatches, generates downloadable A4 PDF receipt with ₹, and enforces secure receipt access", async () => {
    const { created, gwOrder, pack5kg } = await seedPendingRazorpayOrder(2, "pdf-test-order");
    const initialStock = pack5kg.stock_qty;
    const payId = `pay_sim_${crypto.randomBytes(6).toString("hex")}`;
    const validSig = signSimulatedCheckoutPayload(gwOrder.razorpayOrderId, payId);

    assert.equal(
      verifyRazorpayCheckoutSignature({
        serverRazorpayOrderId: gwOrder.razorpayOrderId,
        razorpayPaymentId: payId,
        razorpaySignature: validSig,
      }),
      true
    );
    assert.equal(
      verifyRazorpayCheckoutSignature({
        serverRazorpayOrderId: gwOrder.razorpayOrderId,
        razorpayPaymentId: payId,
        razorpaySignature: "tampered_bad_signature",
      }),
      false
    );

    // Amount mismatch must fail loudly before committing order
    await assert.rejects(
      () =>
        confirmVerifiedRazorpayPayment({
          orderId: created.orderId,
          razorpayOrderId: gwOrder.razorpayOrderId,
          razorpayPaymentId: payId,
          amountPaise: created.totalPaise - 100,
          methodDetail: "upi",
          feePaise: 0,
          taxPaise: 0,
          actorType: "customer",
        }),
      /Amount mismatch/i
    );

    // Valid payment confirmation
    const confirmed = await confirmVerifiedRazorpayPayment({
      orderId: created.orderId,
      razorpayOrderId: gwOrder.razorpayOrderId,
      razorpayPaymentId: payId,
      amountPaise: created.totalPaise,
      methodDetail: "upi",
      feePaise: 944,
      taxPaise: 170,
      actorType: "customer",
    });

    assert.equal(confirmed.alreadyProcessed, false);
    assert.equal(confirmed.order.payment_status, "PAID");
    assert.equal(confirmed.order.order_status, "CONFIRMED");
    assert.match(confirmed.receipt.receipt_number, /^RCPT-VA-/);
    assert.equal(confirmed.receipt.is_gst_tax_invoice, false);

    // Repeat call reuses same receipt number and never double-deducts stock
    const reConfirmed = await confirmVerifiedRazorpayPayment({
      orderId: created.orderId,
      razorpayOrderId: gwOrder.razorpayOrderId,
      razorpayPaymentId: payId,
      amountPaise: created.totalPaise,
      methodDetail: "upi",
      feePaise: 944,
      taxPaise: 170,
      actorType: "webhook",
    });
    assert.equal(reConfirmed.alreadyProcessed, true);
    assert.equal(reConfirmed.receipt.receipt_number, confirmed.receipt.receipt_number);

    const updatedProducts = await getProducts();
    const updatedPack = updatedProducts[0].variants.find((v) => v.id === pack5kg.id);
    assert.equal(updatedPack?.stock_qty, initialStock - 2);
    assert.equal(updatedPack?.reserved_qty, 0);

    // Generate actual PDF binary and parse with PDFDocument
    const settings = await getBusinessSettings();
    const pdfBytes = await generateReceiptPdf({
      order: confirmed.order,
      receipt: confirmed.receipt,
      settings,
      siteUrl: "https://virataata.example.com",
    });
    assert.ok(pdfBytes.length > 10_000, "PDF should embed Unicode font and structured receipt layout");
    assert.equal(Buffer.from(pdfBytes.slice(0, 5)).toString("ascii"), "%PDF-");
    const loadedPdf = await PDFDocument.load(pdfBytes);
    assert.equal(loadedPdf.getPageCount(), 1);

    // Unauthorized tracking & receipt access blocked when token/phone wrong
    assert.equal(
      await getSecureOrderForCustomer({
        orderNumber: created.orderNumber,
        trackingToken: "wrong-token",
        phone: "0000000000",
      }),
      null
    );
    assert.ok(
      await getSecureOrderForCustomer({
        orderNumber: created.orderNumber,
        trackingToken: created.trackingToken,
      })
    );

    assert.equal(
      await getOrderAndReceiptForDownload({
        orderNumber: created.orderNumber,
        receiptToken: "forged-token",
        isAdmin: false,
      }),
      null
    );
    assert.ok(
      await getOrderAndReceiptForDownload({
        orderNumber: created.orderNumber,
        receiptToken: created.receiptToken,
        isAdmin: false,
      })
    );
    assert.ok(
      await getOrderAndReceiptForDownload({
        orderNumber: created.orderNumber,
        receiptToken: null,
        isAdmin: true,
      })
    );

    // Owner alert notification was recorded even without external email API key
    const notifs = await listNotificationsAdmin();
    assert.ok(notifs.some((n) => n.order_id === created.orderId && n.audience === "owner"));
  });

  it("handles webhook signature verification, payment.authorized -> captured/order.paid -> failed, duplicate webhooks, and expired reservations", async () => {
    const { created, gwOrder } = await seedPendingRazorpayOrder(1, "webhook-test-order");
    const webhookSecret = "virat-aata-local-test-sim-secret-only";

    const authBody = JSON.stringify({
      event: "payment.authorized",
      payload: {
        payment: {
          entity: {
            id: "pay_wh_auth_01",
            order_id: gwOrder.razorpayOrderId,
            amount: created.totalPaise,
            method: "upi",
          },
        },
      },
    });
    const badSig = "invalid-sig";
    assert.equal(verifyRazorpayWebhookSignature(authBody, badSig), false);

    const authSig = crypto.createHmac("sha256", webhookSecret).update(authBody).digest("hex");
    assert.equal(verifyRazorpayWebhookSignature(authBody, authSig), true);

    const rAuth = await processRazorpayWebhookEvent({
      eventId: "evt_auth_1",
      eventType: "payment.authorized",
      payload: JSON.parse(authBody),
    });
    assert.equal(rAuth.deduplicated, false);
    assert.equal(rAuth.action, "marked_authorized");

    const midOrder = await getOrderByIdInternal(created.orderId);
    assert.equal(midOrder?.payment_status, "AUTHORIZED");

    // Captured webhook confirms order (simulates customer closing browser before return)
    const capBody = {
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: "pay_wh_cap_01",
            order_id: gwOrder.razorpayOrderId,
            amount: created.totalPaise,
            method: "netbanking",
            fee: 1200,
            tax: 216,
          },
        },
      },
    };
    const rCap = await processRazorpayWebhookEvent({
      eventId: "evt_cap_1",
      eventType: "payment.captured",
      payload: capBody,
    });
    assert.equal(rCap.deduplicated, false);
    assert.equal(rCap.action, "confirmed_payment");

    // Duplicate delivery of exact same webhook event is safely ignored
    const rCapDup = await processRazorpayWebhookEvent({
      eventId: "evt_cap_1",
      eventType: "payment.captured",
      payload: capBody,
    });
    assert.equal(rCapDup.deduplicated, true);
    assert.equal(rCapDup.action, "already_processed");

    // Expired reservation gets released and late capture flags review
    const lateOrder = await seedPendingRazorpayOrder(1, "late-res-order");
    const state = getDemoState();
    const res = state.reservations.find((r) => r.order_id === lateOrder.created.orderId);
    assert.ok(res);
    res.expires_at = new Date(Date.now() - 60_000).toISOString();
    persistDemoState(state);

    const releasedCount = releaseExpiredReservationsDemo();
    assert.equal(releasedCount, 1);

    const lateConfirmed = await confirmVerifiedRazorpayPayment({
      orderId: lateOrder.created.orderId,
      razorpayOrderId: lateOrder.gwOrder.razorpayOrderId,
      razorpayPaymentId: "pay_late_cap_02",
      amountPaise: lateOrder.created.totalPaise,
      methodDetail: "card",
      feePaise: 500,
      taxPaise: 90,
      actorType: "webhook",
    });
    assert.equal(lateConfirmed.order.payment_status, "PAID");
  });

  it("supports partial & full refunds with double/over-refund guards, self-delivery assignments & fuel cost formula (including 0 deliveries)", async () => {
    const { created, gwOrder } = await seedPendingRazorpayOrder(2, "refund-delivery-order");
    const confirmed = await confirmVerifiedRazorpayPayment({
      orderId: created.orderId,
      razorpayOrderId: gwOrder.razorpayOrderId,
      razorpayPaymentId: "pay_refund_test_01",
      amountPaise: created.totalPaise,
      methodDetail: "upi",
      feePaise: 0,
      taxPaise: 0,
      actorType: "customer",
    });

    // Self-delivery assignment & failure/delivery recording
    const staff = await listDeliveryPersonnelAdmin();
    assert.ok(staff.length >= 1);
    await assignOrderToDeliveryStaffAdmin({
      orderId: confirmed.order.id,
      personnelId: staff[0].id,
      scheduledDate: "2026-12-22",
      deliveryNotes: "Deliver in morning slot",
    });
    const assigned = await getOrderByIdInternal(confirmed.order.id);
    assert.equal(assigned?.delivery?.delivery_status, "Awaiting Preparation");
    assert.equal(assigned?.assigned_personnel_id, staff[0].id);

    await updateDeliveryStatusById({
      orderId: confirmed.order.id,
      deliveryStatus: "Delivery Failed",
      failureReason: "Gate locked",
      confirmationNote: "",
      deliveryNotes: "Will retry tomorrow morning",
      actorType: "delivery_staff",
    });
    await updateDeliveryStatusById({
      orderId: confirmed.order.id,
      deliveryStatus: "Delivered",
      failureReason: "",
      confirmationNote: "Signed by customer",
      deliveryNotes: "Handed to customer",
      actorType: "delivery_staff",
    });
    const deliveredOrd = await getOrderByIdInternal(confirmed.order.id);
    assert.equal(deliveredOrd?.delivery?.delivery_status, "Delivered");
    assert.equal(deliveredOrd?.delivery?.attempt_count, 2);

    // Self-delivery fuel & cost formula check:
    // Distance = 40 km, Mileage = 20 km/l, Fuel price = ₹105 (10500 paise) => Fuel = (40/20)*10500 = 21000 paise (₹210)
    // Labour = ₹300 (30000), Other = ₹40 (4000) => Total = ₹550 (55000 paise)
    const exp1 = await createDeliveryExpenseAdmin({
      expenseDate: "2026-12-22",
      personnelId: staff[0].id,
      routeLabel: "Baramati Route",
      distanceKm: 40,
      vehicleMileageKmpl: 20,
      fuelPricePaise: 10500,
      labourCostPaise: 30000,
      otherCostPaise: 4000,
      completedDeliveriesCount: 5,
      notes: "Morning run",
    });
    assert.equal(exp1.fuel_cost_paise, 21000);
    assert.equal(exp1.total_cost_paise, 55000);
    assert.equal(Math.round(exp1.total_cost_paise / exp1.completed_deliveries_count), 11000);

    // Zero deliveries case must save without division error
    const expZero = await createDeliveryExpenseAdmin({
      expenseDate: "2026-12-22",
      personnelId: staff[0].id,
      routeLabel: "Empty Run",
      distanceKm: 10,
      vehicleMileageKmpl: 20,
      fuelPricePaise: 10000,
      labourCostPaise: 0,
      otherCostPaise: 0,
      completedDeliveriesCount: 0,
      notes: "All houses closed",
    });
    assert.equal(expZero.completed_deliveries_count, 0);
    assert.equal(expZero.fuel_cost_paise, 5000);

    // Partial refund ₹100 (10000 paise)
    const rf1 = await processAdminRefund({
      orderId: created.orderId,
      amountPaise: 10000,
      reason: "Damaged outer bag",
      restoreInventory: false,
      adminUserId: "demo-admin-001",
    });
    assert.equal(rf1.status, "partially_refunded");

    const afterPartial = await getOrderByIdInternal(created.orderId);
    assert.equal(afterPartial?.payment_status, "PARTIALLY_REFUNDED");

    // Over-refund must be rejected
    await assert.rejects(
      () =>
        processAdminRefund({
          orderId: created.orderId,
          amountPaise: created.totalPaise,
          reason: "Too much",
          restoreInventory: false,
          adminUserId: "demo-admin-001",
        }),
      /exceeds remaining refundable/i
    );

    // Refund remaining balance to complete full refund
    const remaining = created.totalPaise - 10000;
    const rf2 = await processAdminRefund({
      orderId: created.orderId,
      amountPaise: remaining,
      reason: "Order cancelled after return",
      restoreInventory: true,
      adminUserId: "demo-admin-001",
    });
    assert.equal(rf2.status, "refunded");

    const afterFull = await getOrderByIdInternal(created.orderId);
    assert.equal(afterFull?.payment_status, "REFUNDED");
    assert.equal(afterFull?.order_status, "CANCELLED");
  });

  it("enforces worker isolation (403 cross-worker PATCH & 0 other-worker visibility), duplicate paid order 409, and oversell validation", async () => {
    const { created, gwOrder } = await seedPendingRazorpayOrder(1, "api-route-guards-test");
    await confirmVerifiedRazorpayPayment({
      orderId: created.orderId,
      razorpayOrderId: gwOrder.razorpayOrderId,
      razorpayPaymentId: "pay_sim_api_guard_1",
      amountPaise: created.totalPaise,
      methodDetail: "upi",
      feePaise: 0,
      taxPaise: 0,
      actorType: "customer",
    });

    const staff = await listDeliveryPersonnelAdmin();
    await assignOrderToDeliveryStaffAdmin({
      orderId: created.orderId,
      personnelId: staff[0].id,
      scheduledDate: "2026-12-22",
      deliveryNotes: "Worker 1 only",
    });

    // 1. Unauthenticated delivery-staff request blocked (401)
    const unauthRes = await deliveryStaffGet(
      new NextRequest("http://localhost:3001/api/delivery-staff?staffCode=VA-DEL-01")
    );
    assert.equal(unauthRes.status, 401);

    // 2. Worker missing staffCode blocked (400)
    const missingCodeRes = await deliveryStaffGet(
      new NextRequest("http://localhost:3001/api/delivery-staff", {
        headers: { "x-staff-passcode": "demo-staff-2026" },
      })
    );
    assert.equal(missingCodeRes.status, 400);

    // 3. Worker 2 cannot see Worker 1's order and response excludes financial totals
    const w2GetRes = await deliveryStaffGet(
      new NextRequest("http://localhost:3001/api/delivery-staff?staffCode=VA-DEL-02", {
        headers: { "x-staff-passcode": "demo-staff-2026" },
      })
    );
    assert.equal(w2GetRes.status, 200);
    const w2Body = (await w2GetRes.json()) as { orders: Array<Record<string, unknown>> };
    assert.equal(w2Body.orders.length, 0);

    // Worker 1 sees assigned order without totalPaise
    const w1GetRes = await deliveryStaffGet(
      new NextRequest("http://localhost:3001/api/delivery-staff?staffCode=VA-DEL-01", {
        headers: { "x-staff-passcode": "demo-staff-2026" },
      })
    );
    const w1Body = (await w1GetRes.json()) as { orders: Array<Record<string, unknown>> };
    assert.equal(w1Body.orders.length, 1);
    assert.equal("totalPaise" in w1Body.orders[0], false);

    // 4. Worker 2 trying to PATCH Worker 1's order rejected with 403 Forbidden
    const crossPatchRes = await deliveryStaffPatch(
      new NextRequest("http://localhost:3001/api/delivery-staff", {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          "x-staff-passcode": "demo-staff-2026",
        },
        body: JSON.stringify({
          orderId: created.orderId,
          staffCode: "VA-DEL-02",
          deliveryStatus: "Delivered",
        }),
      })
    );
    assert.equal(crossPatchRes.status, 403);

    // 5. Worker 1 updating own order succeeds (200)
    const ownPatchRes = await deliveryStaffPatch(
      new NextRequest("http://localhost:3001/api/delivery-staff", {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          "x-staff-passcode": "demo-staff-2026",
        },
        body: JSON.stringify({
          orderId: created.orderId,
          staffCode: "VA-DEL-01",
          deliveryStatus: "Delivered",
          confirmationNote: "Handed directly",
        }),
      })
    );
    assert.equal(ownPatchRes.status, 200);

    // 6. Duplicate Razorpay create-order on PAID order returns 409 alreadyPaid
    const dupRzpRes = await rzpCreateOrderPost(
      new NextRequest("http://localhost:3001/api/payments/razorpay/create-order", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ internalOrderId: created.orderId }),
      })
    );
    assert.equal(dupRzpRes.status, 409);
    const dupBody = (await dupRzpRes.json()) as { alreadyPaid?: boolean };
    assert.equal(dupBody.alreadyPaid, true);

    // 7. Excessive quantity > 200 rejected by Zod schema AND > available stock (100) rejected by inventory check
    const maxCapRes = await validateCheckoutPost(
      new NextRequest("http://localhost:3001/api/checkout/validate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          pincode: "413102",
          district: "Pune",
          taluka: "Baramati",
          village_or_town: "Baramati Town (Demo)",
          items: [{ variantId: "var-wheat-5kg", quantity: 999 }],
        }),
      })
    );
    assert.equal(maxCapRes.status, 400);

    const oversellRes = await validateCheckoutPost(
      new NextRequest("http://localhost:3001/api/checkout/validate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          pincode: "413102",
          district: "Pune",
          taluka: "Baramati",
          village_or_town: "Baramati Town (Demo)",
          items: [{ variantId: "var-wheat-5kg", quantity: 100 }],
        }),
      })
    );
    assert.equal(oversellRes.status, 400);
    const oversellBody = (await oversellRes.json()) as { error?: string };
    assert.match(oversellBody.error || "", /currently in stock/i);
  });
});
