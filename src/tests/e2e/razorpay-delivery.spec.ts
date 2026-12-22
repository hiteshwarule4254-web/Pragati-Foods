import { expect, test, type Page } from "@playwright/test";

const MOBILE_AND_DESKTOP = [
  { name: "android-360", width: 360, height: 800 },
  { name: "iphone-390", width: 390, height: 844 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "desktop-1440", width: 1440, height: 900 },
];

async function seedCartAndGoToCheckout(page: Page) {
  await page.goto("/products");
  await page.getByRole("button", { name: "English" }).click();
  // Add first and second products to cart to cover multiple products in cart
  const addButtons = page.getByRole("button", { name: /Add to Cart/i });
  await addButtons.nth(0).click();
  await addButtons.nth(1).click();
  await page.goto("/checkout");
  await page.getByRole("button", { name: "English" }).click();
}

async function fillValidCheckoutForm(page: Page, pincode = "413102") {
  // Contact fields
  await page.locator("section").nth(0).locator("input").nth(0).fill("Prakash Mohite");
  await page.locator("section").nth(0).locator("input[type='tel']").nth(0).fill("9876543210");
  await page.locator("section").nth(0).locator("input[type='email']").fill("prakash@example.com");

  // PIN code lookup
  const pinInput = page.locator("section").nth(1).locator("input[inputmode='numeric']");
  await pinInput.fill(pincode);
  await page.getByRole("button", { name: /Check PIN/i }).click();
  await expect(page.getByText(/Delivery available:/i)).toBeVisible();

  // Structured required address inputs (House, Street, Area)
  await page.locator("div:has(> label:text-is('House / Flat / Shop No. *')) input").fill("24/B");
  await page.locator("div:has(> label:text-is('Street / Road *')) input").fill("Chhatrapati Road");
  await page.locator("div:has(> label:text-is('Area / Locality *')) input").fill("Market Yard");
}

test.describe("Stage 1 VIRAT AATA — Razorpay, PDF Receipt, Self-Delivery & Tracking E2E", () => {
  test("checkout enforces Maharashtra PIN availability, manual confirmation gating, multilingual toggle, and responsive viewports", async ({
    page,
  }) => {
    await seedCartAndGoToCheckout(page);

    // Unsupported PIN 411038 blocks payment and shows Contact & WhatsApp enquiry options
    const pinInput = page.locator("section").nth(1).locator("input[inputmode='numeric']");
    await pinInput.fill("411038");
    await page.getByRole("button", { name: /Check PIN/i }).click();
    await expect(
      page.getByText(/Delivery is currently unavailable in this location\. Payment is blocked\./i)
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /Pay Securely/i })).toBeDisabled();

    // Contact-to-confirm PIN 413106 also blocks instant online payment
    await pinInput.fill("413106");
    await page.getByRole("button", { name: /Check PIN/i }).click();
    await expect(
      page.getByText(/Delivery availability requires manual confirmation before online payment\./i)
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /Pay Securely/i })).toBeDisabled();

    // Valid PIN 413102 with multi-village select enables payment
    await pinInput.fill("413102");
    await page.getByRole("button", { name: /Check PIN/i }).click();
    await expect(page.getByText(/Delivery available:/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /Pay Securely/i })).toBeEnabled();

    // Verify Marathi and Hindi labels switch cleanly on checkout
    await page.getByRole("button", { name: "मराठी" }).click();
    await expect(page.getByRole("button", { name: /सुरक्षित पेमेंट करा/ })).toBeVisible();
    await page.getByRole("button", { name: "हिन्दी" }).click();
    await expect(page.getByRole("button", { name: /सुरक्षित भुगतान करें/ })).toBeVisible();
    await page.getByRole("button", { name: "English" }).click();

    // Responsive mobile/tablet/desktop check without horizontal overflow
    for (const vp of MOBILE_AND_DESKTOP) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await expect(page.getByRole("heading", { name: /Secure Checkout/i })).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      );
      expect(overflow, `Checkout overflow at ${vp.name}`).toBeLessThanOrEqual(1);
    }
  });

  test("handles Razorpay test simulation outcomes: cancel, pending authorization, failed, and captured + PDF download + secure tracking", async ({
    page,
    request,
  }) => {
    // 1. Seed cart & check cancel + pending flow
    await seedCartAndGoToCheckout(page);
    await fillValidCheckoutForm(page, "413102");

    await page.getByRole("button", { name: /Pay Securely/i }).click();
    await expect(page.getByRole("dialog", { name: "Razorpay Test Mode Simulation" })).toBeVisible();

    // Dismiss / Cancel checkout preserves cart & does not confirm order
    await page.getByRole("button", { name: "Cancel Checkout" }).click();
    await expect(
      page.getByRole("dialog", { name: "Razorpay Test Mode Simulation" })
    ).toBeHidden();

    // Re-click Pay Securely -> test Pending / Delayed confirmation
    await page.getByRole("button", { name: /Pay Securely/i }).click();
    await page.getByRole("button", { name: /Simulate Pending \/ Delayed Confirmation/i }).click();
    await expect(page).toHaveURL(/\/order\/pending\?order=VA-/);
    await expect(
      page.getByText(/We are confirming your payment\. Please do not pay again\./i)
    ).toBeVisible();

    // 2. Test Failed payment UI
    await seedCartAndGoToCheckout(page);
    await fillValidCheckoutForm(page, "413102");
    await page.getByRole("button", { name: /Pay Securely/i }).click();
    await page.getByRole("button", { name: /Simulate Failed Payment/i }).click();
    await expect(page).toHaveURL(/\/order\/failed\?order=VA-/);
    await expect(page.getByRole("heading", { name: "Payment Not Completed" })).toBeVisible();

    // 3. Test Captured / Verified payment -> Success page -> PDF Receipt -> Order Tracking
    await seedCartAndGoToCheckout(page);
    await fillValidCheckoutForm(page, "413102");
    await page.getByRole("button", { name: /Pay Securely/i }).click();
    await page.getByRole("button", { name: /Simulate Successful Payment \(Captured\)/i }).click();

    await expect(page).toHaveURL(/\/order\/success\?order=VA-/);
    await expect(page.getByText("Thank you for your order!")).toBeVisible();
    await expect(page.getByText("Your payment has been received successfully.")).toBeVisible();

    // Extract order number & download receipt link
    const receiptLink = page.getByRole("link", { name: /Download Receipt/i });
    await expect(receiptLink).toBeVisible();
    const href = await receiptLink.getAttribute("href");
    expect(href).toBeTruthy();

    const successUrl = new URL(page.url());
    const orderNumber = successUrl.searchParams.get("order") || "";
    expect(orderNumber).toMatch(/^VA-\d{4}-\d{6}$/);

    // Authorized receipt download returns real PDF bytes
    const pdfRes = await page.request.get(href!);
    expect(pdfRes.status()).toBe(200);
    expect(pdfRes.headers()["content-type"]).toContain("application/pdf");
    const pdfBuf = await pdfRes.body();
    expect(pdfBuf.subarray(0, 5).toString("ascii")).toBe("%PDF-");

    // Unauthorized receipt access without token returns 403/401
    const unauthPdf = await request.get(
      `/api/receipts/download?order=${encodeURIComponent(orderNumber)}`
    );
    expect(unauthPdf.status()).toBe(403);

    // Unauthorized tracking without token or matching phone is blocked
    const unauthTrack = await request.get(
      `/api/orders/secure-status?order=${encodeURIComponent(orderNumber)}`
    );
    expect(unauthTrack.status()).toBe(400);

    const wrongPhoneTrack = await request.get(
      `/api/orders/secure-status?order=${encodeURIComponent(orderNumber)}&phone=9999999999`
    );
    expect(wrongPhoneTrack.status()).toBe(404);

    // Customer Order Tracking via Order ID + matching Phone
    await page.getByRole("link", { name: /Track Order/i }).first().click();
    await expect(page).toHaveURL(/\/track-order/);
    await expect(page.getByText(orderNumber).first()).toBeVisible();
    await expect(page.getByText("Order Confirmed", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("Payment Received", { exact: true }).first()).toBeVisible();

    // Also test manual lookup with Order ID + Mobile Number
    await page.goto("/track-order");
    await page.getByPlaceholder("e.g. VA-2026-000001").fill(orderNumber);
    await page.getByPlaceholder("10-digit mobile").fill("9876543210");
    await page.locator("main form button[type='submit']").click();
    await expect(page.getByText(orderNumber).first()).toBeVisible();
    await expect(page.getByText(/Payment Received/i).first()).toBeVisible();
  });

  test("protects admin routes, executes order reconciliation, self-delivery rider flow, cost calculator, 6 CSV exports, and partial refund", async ({
    page,
    request,
  }) => {
    // 1. Unauthenticated access checks
    await page.goto("/admin/orders");
    await expect(page).toHaveURL(/\/admin\/login/);
    await page.goto("/admin/delivery");
    await expect(page).toHaveURL(/\/admin\/login/);
    await page.goto("/admin/payments");
    await expect(page).toHaveURL(/\/admin\/login/);

    const unauthStl = await request.get("/api/admin/settlements?export=payments");
    expect(unauthStl.status()).toBe(401);

    // 2. Create one real captured test order first so Admin dashboard has an actionable online order
    await seedCartAndGoToCheckout(page);
    await fillValidCheckoutForm(page, "413102");
    await page.getByRole("button", { name: /Pay Securely/i }).click();
    await page.getByRole("button", { name: /Simulate Successful Payment \(Captured\)/i }).click();
    await expect(page).toHaveURL(/\/order\/success\?order=VA-/);
    const createdOrderNo = new URL(page.url()).searchParams.get("order") || "";

    // 3. Log in to Admin Dashboard
    await page.goto("/admin/login");
    await page.locator("#demo-passcode").fill("demo-admin-2026");
    await page.getByRole("button", { name: /Open Demo Admin Dashboard/i }).click();
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByText("Owner Order & Payment Alerts")).toBeVisible();

    // 4. Open /admin/orders console & click into the new order detail page
    await page.goto("/admin/orders");
    const orderRow = page.locator(`tr:has-text("${createdOrderNo}")`);
    await expect(orderRow).toBeVisible();
    await expect(orderRow).toContainText("Chhatrapati Road");
    await expect(orderRow).toContainText(/pay_sim_/);
    await orderRow.locator('a:has-text("Manage")').click();
    await expect(page).toHaveURL(/\/admin\/orders\//);

    // Refresh payment status (reconciliation) & step statuses
    await page.getByRole("button", { name: /Refresh Status from Razorpay/i }).click();
    await page.getByRole("button", { name: "Mark Preparing" }).click();
    await expect(page.getByText(/PREPARING/i).first()).toBeVisible();

    // Assign internal delivery rider on Order Detail page
    await page.locator("select").first().selectOption({ index: 1 });
    await page.getByRole("button", { name: /Save Rider & Schedule/i }).click();
    await expect(page.getByText("Delivery assignment saved.")).toBeVisible();

    // 5. Verify /admin/delivery dashboard & self-delivery expense calculator
    await page.goto("/admin/delivery");
    await expect(page.getByText("Self-Managed Local Delivery System")).toBeVisible();
    await expect(page.getByText(createdOrderNo).first()).toBeVisible();

    // Log delivery trip expense (40 km / 20 km/L * ₹105 = ₹210 fuel)
    await page.locator("div:has(> label:text-is('Route / Area')) input").fill("Baramati Morning Loop");
    await page.locator("div:has(> label:text-is('Distance (km)')) input").fill("40");
    await page.locator("div:has(> label:text-is('Mileage (km/L)')) input").fill("20");
    await page.locator("div:has(> label:text-is('Fuel Price (₹/L)')) input").fill("105");
    await page.locator("div:has(> label:text-is('Labour (₹)')) input").fill("300");
    await page.locator("div:has(> label:text-is('Deliveries Done')) input").fill("5");
    await page.getByRole("button", { name: /Record Delivery Expense/i }).click();
    await expect(page.getByText(/Delivery expense logged\./i)).toBeVisible();

    // 6. Verify mobile rider view /delivery-staff loads assigned order & marks Delivered
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/delivery-staff");
    await page.getByPlaceholder("VA-DEL-01").fill("VA-DEL-01");
    await page.getByRole("button", { name: /Load My Assigned Orders/i }).click();
    await expect(page.getByText(createdOrderNo).first()).toBeVisible();
    await page
      .locator(`div.rounded-2xl:has-text("${createdOrderNo}") button:has-text("Delivered")`)
      .click();
    await expect(page.getByText("Delivered").first()).toBeVisible();

    // 7. Verify /admin/payments & all 6 CSV exports
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/admin/payments");
    await expect(page.getByText("Payments, Refunds & Bank Settlements")).toBeVisible();

    for (const exportUrl of [
      "/api/admin/orders?format=csv",
      "/api/admin/settlements?export=payments",
      "/api/admin/settlements?export=refunds",
      "/api/admin/settlements?export=delivery_expenses",
      "/api/admin/settlements?export=settlements",
      "/api/admin/settlements?export=monthly_sales",
    ]) {
      const csvRes = await page.request.get(exportUrl);
      expect(csvRes.status(), `Export failed for ${exportUrl}`).toBe(200);
      expect(csvRes.headers()["content-type"]).toContain("text/csv");
    }

    // 8. Partial refund via confirmed modal on /admin/orders/[id]
    await page.goto("/admin/orders");
    await page.locator(`tr:has-text("${createdOrderNo}") a:has-text("Manage")`).click();
    await page.getByRole("button", { name: /Initiate Refund/i }).click();
    const modal = page.getByRole("dialog", { name: "Confirm Razorpay Refund" });
    await expect(modal).toBeVisible();
    await modal.locator("input[type='number']").fill("50");
    await modal.locator("textarea").fill("Customer partial return accepted");
    await modal.locator("input[type='checkbox']").last().check();
    await modal.getByRole("button", { name: "Process Refund" }).click();
    await expect(modal).toBeHidden();
    await expect(page.getByText(/PARTIALLY_REFUNDED|partially refunded/i).first()).toBeVisible();
  });
});
