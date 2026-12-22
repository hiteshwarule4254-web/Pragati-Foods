import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { resetDemoState } from "../lib/data/demo-store";
import {
  checkDeliveryPincode,
  createOrderEnquiry,
  getAdminOverviewStats,
  getApprovedReviews,
  getProducts,
  submitCustomerReview,
  updateOrderAdmin,
} from "../lib/data/repository";
import { buildWhatsAppOrderMessage } from "../lib/i18n/whatsapp";
import { detectForbiddenClaims } from "../lib/utils/compliance-guard";
import { computePricePerKgPaise, sanitizeCsvCell } from "../lib/utils/format";

describe("Stage 1 E-Commerce Core Domain & Security Tests", () => {
  beforeEach(() => {
    resetDemoState();
  });

  it("calculates exact per-kg unit pricing and sanitizes CSV formula injection", () => {
    assert.equal(computePricePerKgPaise(22500, 5000), 4500);
    assert.equal(computePricePerKgPaise(5500, 500), 11000);
    assert.equal(sanitizeCsvCell("=SUM(A1:A2)"), "\"'=SUM(A1:A2)\"");
    assert.equal(sanitizeCsvCell("+cmd|calc"), "\"'+cmd|calc\"");
  });

  it("blocks unverified organic and medical claims when organic certification is pending", () => {
    const violations = detectForbiddenClaims(
      {
        name_en: "100% Organic Wheat Atta",
        description_en: "Chemical free and lab tested flour",
      },
      false
    );
    assert.ok(violations.length >= 3);
    assert.equal(detectForbiddenClaims({ name_en: "100% Organic" }, true).length, 0);
  });

  it("returns all three delivery serviceability states and multi-village matches", async () => {
    const avail = await checkDeliveryPincode("413102");
    assert.equal(avail.state, "available");
    assert.equal(avail.matches.length, 2);

    const confirm = await checkDeliveryPincode("413106");
    assert.equal(confirm.state, "contact_to_confirm");

    const unavail = await checkDeliveryPincode("411038");
    assert.equal(unavail.state, "unavailable");
  });

  it("starts with zero fake reviews and keeps newly submitted reviews pending", async () => {
    assert.equal((await getApprovedReviews()).length, 0);

    const submitted = await submitCustomerReview({
      reviewerName: "Test Buyer",
      reviewerLocation: "Baramati",
      rating: 5,
      title: "",
      comment: "Rotis stayed soft for a long time.",
      language: "en",
    });
    assert.equal(submitted.status, "pending");
    assert.equal((await getApprovedReviews()).length, 0);
  });

  it("recalculates order totals server-side, reserves stock atomically, and updates inventory on confirm/cancel", async () => {
    const products = await getProducts();
    const wheat = products.find((p) => p.slug === "everyday-chakki-whole-wheat-atta");
    assert.ok(wheat);
    const pack5kg = wheat.variants.find((v) => v.weight_grams === 5000);
    assert.ok(pack5kg);

    const initialStock = pack5kg.stock_qty;

    // Order below free delivery threshold (2 * 225 = 450 INR < 1000 INR => 30 INR delivery)
    const created = await createOrderEnquiry({
      customerName: "Suresh Patil",
      customerPhone: "9876543210",
      district: "Pune",
      taluka: "Baramati",
      villageOrTown: "Baramati Town (Demo)",
      pincode: "413102",
      addressLine: "Main Bazaar Road",
      customerType: "household",
      preferredLanguage: "mr",
      orderChannel: "whatsapp",
      paymentMethod: "cod",
      customerNotes: "",
      items: [{ variantId: pack5kg.id, quantity: 2 }],
    });

    assert.equal(created.orderStatus, "pending_confirmation");
    assert.equal(created.subtotalPaise, 45000);
    assert.equal(created.deliveryFeePaise, 3000);
    assert.equal(created.totalPaise, 48000);
    assert.ok(created.whatsappMessage.includes("413102"));
    assert.ok(created.whatsappMessage.includes("₹480"));

    // Reservation increased, physical stock unchanged until confirmed
    const afterOrderProducts = await getProducts();
    const reservedVariant = afterOrderProducts
      .find((p) => p.id === wheat.id)
      ?.variants.find((v) => v.id === pack5kg.id);
    assert.equal(reservedVariant?.reserved_qty, 2);
    assert.equal(reservedVariant?.stock_qty, initialStock);

    // Admin confirms order -> deducts physical stock, releases reservation, increments confirmed_units_sold
    await updateOrderAdmin({
      orderId: created.orderId,
      adminUserId: "demo-admin-001",
      orderStatus: "confirmed",
      paymentStatus: "paid_cod",
    });

    const afterConfirmProducts = await getProducts();
    const confirmedProduct = afterConfirmProducts.find((p) => p.id === wheat.id);
    const confirmedVariant = confirmedProduct?.variants.find((v) => v.id === pack5kg.id);
    assert.equal(confirmedVariant?.stock_qty, initialStock - 2);
    assert.equal(confirmedVariant?.reserved_qty, 0);
    assert.equal(confirmedProduct?.confirmed_units_sold, 2);

    const stats = await getAdminOverviewStats();
    assert.equal(stats.totalConfirmedOrders, 1);
    assert.equal(stats.confirmedRevenuePaise, 48000);
  });

  it("blocks orders for unavailable locations and prevents overselling beyond stock", async () => {
    const products = await getProducts();
    const ragi = products.find((p) => p.slug === "nachni-ragi-flour");
    assert.ok(ragi);
    const ragiVar = ragi.variants[0];

    await assert.rejects(
      () =>
        createOrderEnquiry({
          customerName: "Amit Kulkarni",
          customerPhone: "9876543211",
          district: "Pune",
          taluka: "Pune City",
          villageOrTown: "Kothrud (Demo Unavailable)",
          pincode: "411038",
          addressLine: "DP Road",
          customerType: "household",
          preferredLanguage: "en",
          orderChannel: "whatsapp",
          paymentMethod: "cod",
          customerNotes: "",
          items: [{ variantId: ragiVar.id, quantity: 1 }],
        }),
      /unavailable/i
    );

    await assert.rejects(
      () =>
        createOrderEnquiry({
          customerName: "Amit Kulkarni",
          customerPhone: "9876543211",
          district: "Pune",
          taluka: "Baramati",
          villageOrTown: "Baramati Town (Demo)",
          pincode: "413102",
          addressLine: "Station Road",
          customerType: "household",
          preferredLanguage: "en",
          orderChannel: "whatsapp",
          paymentMethod: "cod",
          customerNotes: "",
          items: [{ variantId: ragiVar.id, quantity: 999 }],
        }),
      /Insufficient stock/i
    );
  });

  it("formats multilingual WhatsApp messages with single and multiple items", () => {
    const enMsg = buildWhatsAppOrderMessage({
      brandName: "Demo Mill",
      language: "en",
      items: [
        { productName: "Wheat Atta", packSize: "5 kg", quantity: 1, lineTotalPaise: 22500 },
        { productName: "Besan", packSize: "1 kg", quantity: 2, lineTotalPaise: 21000 },
      ],
      subtotalPaise: 43500,
      deliveryFeePaise: 3000,
      totalPaise: 46500,
      villageOrTown: "Baramati Town",
      pincode: "413102",
      paymentMethod: "cod",
    });
    assert.ok(enMsg.includes("Hello Demo Mill"));
    assert.ok(enMsg.includes("Wheat Atta (5 kg) x 1"));
    assert.ok(enMsg.includes("Besan (1 kg) x 2"));
    assert.ok(enMsg.includes("PIN Code: 413102"));

    const hiMsg = buildWhatsAppOrderMessage({
      brandName: "डेमो मिल",
      language: "hi",
      items: [
        { productName: "गेहूँ आटा", packSize: "5 किग्रा", quantity: 1, lineTotalPaise: 22500 },
      ],
      subtotalPaise: 22500,
      deliveryFeePaise: 0,
      totalPaise: 22500,
      villageOrTown: "बारामती",
      pincode: "413102",
      paymentMethod: "pickup",
    });
    assert.ok(hiMsg.includes("नमस्ते डेमो मिल"));
    assert.ok(hiMsg.includes("पिन कोड: 413102"));
  });
});
