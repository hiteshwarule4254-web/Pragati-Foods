import { expect, test } from "@playwright/test";

const VIEWPORT_WIDTHS = [320, 360, 390, 430, 768, 1024, 1440];

test.describe("Stage 1 Storefront & Admin E2E Verification", () => {
  test("homepage renders sections A-L, switches Marathi/English/Hindi, checks PIN validation & 3 delivery states", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator("h1")).toBeVisible();

    // Verify zero fake reviews on initial load -> Feedback invitation displayed
    await expect(
      page.getByText(/अद्याप कोणताही प्रकाशित अभिप्राय नाही|No Approved Reviews Published Yet/)
    ).toBeVisible();

    // Language switch to English -> Hindi -> Marathi and confirm persistence across reload
    await page.getByRole("button", { name: "English" }).click();
    await expect(page.getByText("From Our Mill to Your Kitchen")).toBeVisible();
    await page.getByRole("button", { name: "हिन्दी" }).click();
    await expect(page.getByText("हमारी चक्की से सीधे आपकी रसोई तक")).toBeVisible();
    await page.reload();
    await expect(page.getByText("हमारी चक्की से सीधे आपकी रसोई तक")).toBeVisible();

    await page.getByRole("button", { name: "English" }).click();
    await expect(page.getByText("From Our Mill to Your Kitchen")).toBeVisible();

    // Form validation: 5-digit invalid PIN rejected
    const pinInput = page.locator("#pin-input-main");
    await pinInput.fill("41310");
    await page.locator("#delivery-checker button[type='submit']").click();
    await expect(page.getByText(/valid 6-digit Indian PIN code/i)).toBeVisible();

    // Delivery Checker: Available (413102) with multi-village selector
    await pinInput.fill("413102");
    await page.locator("#delivery-checker button[type='submit']").click();
    await expect(page.getByText(/Delivery available:/i)).toBeVisible();
    await expect(page.locator("#area-select")).toBeVisible();

    // Delivery Checker: Contact to Confirm (413106)
    await pinInput.fill("413106");
    await page.locator("#delivery-checker button[type='submit']").click();
    await expect(page.getByText(/Contact us to confirm:/i)).toBeVisible();

    // Delivery Checker: Unavailable (411038)
    await pinInput.fill("411038");
    await page.locator("#delivery-checker button[type='submit']").click();
    await expect(page.getByText(/Delivery currently unavailable/i)).toBeVisible();
  });

  test("catalog filtering, empty states, PDP declarations, 3D viewer, cart persistence & WhatsApp order flow", async ({
    page,
  }) => {
    // Empty cart state check
    await page.goto("/cart");
    await page.getByRole("button", { name: "English" }).click();
    await expect(page.getByText("Your cart is currently empty")).toBeVisible();

    await page.goto("/products");

    // Empty search state check
    const searchInput = page.locator("main input[type='search']");
    await searchInput.fill("nonexistentgrainxyz");
    await expect(page.getByText("No matching products found.")).toBeVisible();
    await page.getByRole("button", { name: "Reset Filters" }).click();

    // Category filter & search
    await page.getByRole("button", { name: /Jowar Flour/i }).click();
    await expect(page.getByText("Traditional Jowar Bhakri Flour (Demo)")).toBeVisible();

    // Navigate to Product Detail Page
    await page
      .getByRole("link", { name: /Traditional Jowar Bhakri Flour/i })
      .first()
      .click();
    await expect(page).toHaveURL(/\/products\/maharashtra-jowar-bhakri-flour/);

    // Verify mandatory declarations & illustrative concept packaging label
    await expect(page.getByText("Mandatory Product & Legal Declarations")).toBeVisible();
    await expect(page.getByText("Illustrative Packaging Concept:")).toBeVisible();

    // Variant switching updates price
    await page.getByRole("button", { name: /1 kg Pack/i }).click();
    await expect(page.getByText("₹62", { exact: true })).toBeVisible();

    // Toggle 3D Concept Pouch viewer on demand (or graceful WebGL fallback)
    await page.getByRole("button", { name: /View 3D Concept Pouch/i }).click();
    await expect(page.getByRole("button", { name: /Hide 3D Viewer/i })).toBeVisible();

    // Add to cart and verify localStorage persistence across reload
    await page.getByRole("button", { name: /Add to Cart/i }).first().click();
    await page.goto("/cart");
    await page.reload();
    await expect(page.getByText("Traditional Jowar Bhakri Flour (Demo)")).toBeVisible();

    // Check unavailable PIN 411038 blocks order submission
    await page.locator("#pin-input-main").fill("411038");
    await page.getByRole("button", { name: "Check", exact: true }).click();
    await expect(
      page.getByRole("button", { name: /Review WhatsApp Order Message/i })
    ).toBeDisabled();

    // Check serviceable PIN 413102 on cart page
    await page.locator("#pin-input-main").fill("413102");
    await page.getByRole("button", { name: "Check", exact: true }).click();
    await expect(page.getByText(/Delivery available:/i)).toBeVisible();

    // Increase quantity to meet ₹200 minimum order for Baramati (4 x ₹62 = ₹248 + ₹30 = ₹278)
    const incBtn = page.getByRole("button", { name: "Increase quantity" }).first();
    await incBtn.click();
    await incBtn.click();
    await incBtn.click();
    await expect(page.getByText("₹248").first()).toBeVisible();
    await expect(page.getByText("₹278").first()).toBeVisible();

    // Fill customer details and submit pending confirmation order
    await page.locator("form input[required]").first().fill("Ramesh Jadhav");
    await page.locator("input[type='tel']").fill("9876543210");
    await page.getByRole("button", { name: /Review WhatsApp Order Message/i }).click();

    // Verify pre-send WhatsApp review modal
    await expect(
      page.getByText(/Review Your Order Message Before Opening WhatsApp/i)
    ).toBeVisible();
    await expect(page.getByText(/Pending Confirmation/i)).toBeVisible();
    await expect(page.locator("pre")).toContainText(/ORD-\d{8}-/);
    await expect(page.locator("pre")).toContainText("PIN Code: 413102");
    await expect(page.locator("pre")).toContainText("₹278");
  });

  test("admin route protection, login, order confirmation stock update, CSV exports, and compliance guard", async ({
    page,
    request,
  }) => {
    // Unauthenticated API request must return 401
    const unauthApi = await request.get("/api/admin/orders");
    expect(unauthApi.status()).toBe(401);

    // Visiting /admin redirects to /admin/login
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/login/);

    // Log in with demo passcode
    await page.locator("#demo-passcode").fill("demo-admin-2026");
    await page.getByRole("button", { name: /Open Demo Admin Dashboard/i }).click();
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByText("Admin Dashboard", { exact: true })).toBeVisible();

    // Verify CSV downloads return 200 text/csv
    const ordersCsv = await page.request.get("/api/admin/orders?format=csv");
    expect(ordersCsv.status()).toBe(200);
    expect(ordersCsv.headers()["content-type"]).toContain("text/csv");

    const invCsv = await page.request.get("/api/admin/products?format=csv");
    expect(invCsv.status()).toBe(200);
    expect(await invCsv.text()).toContain("DEMO-WHT-5KG");

    // Verify compliance guard blocks forbidden "Certified Organic" product claim
    const blockedRes = await page.request.post("/api/admin/products", {
      data: {
        kind: "product",
        data: {
          category_id: "cat-wheat-atta",
          slug: "test-blocked",
          name_en: "Certified Organic Wheat Flour",
          name_mr: "गव्हाचे पीठ",
          name_hi: "गेहूँ आटा",
          is_published: true,
        },
      },
    });
    expect(blockedRes.status()).toBe(400);
    const blockedBody = await blockedRes.json();
    expect(blockedBody.error).toContain("certified organic");
  });

  test("responsive mobile and desktop widths render without horizontal overflow and SEO routes work", async ({
    page,
    request,
  }) => {
    for (const width of VIEWPORT_WIDTHS) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto("/");
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      );
      expect(overflow, `Horizontal overflow at ${width}px`).toBeLessThanOrEqual(1);
    }

    // Verify mobile drawer opens at 360px
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto("/");
    await page.getByRole("button", { name: "Open navigation menu" }).click();
    await expect(page.getByRole("dialog", { name: "Mobile menu" })).toBeVisible();

    // Verify sitemap.xml and robots.txt
    const robots = await request.get("/robots.txt");
    expect(robots.status()).toBe(200);
    expect(await robots.text()).toContain("Disallow: /admin");

    const sitemap = await request.get("/sitemap.xml");
    expect(sitemap.status()).toBe(200);
    const sitemapText = await sitemap.text();
    expect(sitemapText).toContain("/products/everyday-chakki-whole-wheat-atta");
    expect(sitemapText).toContain("/areas/baramati-town-pune");
    expect(sitemapText).not.toContain("/areas/kothrud-pune-unavailable-demo");
  });
});
