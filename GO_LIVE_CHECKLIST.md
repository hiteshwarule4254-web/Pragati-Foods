# VIRAT AATA — Pre-Launch Go-Live & Compliance Checklist

Complete every item below before disabling `NEXT_PUBLIC_DEMO_MODE=true` or switching `RAZORPAY_MODE=live`.

---

## 1. Missing Business & Legal Information (Owner Input Required)

- [ ] **Legal Entity & Registered Business Address** (`BUSINESS_ADDRESS` / Admin Settings)
- [ ] **14-Digit FSSAI Registration Number & Activity Scope** (`BUSINESS_FSSAI_NUMBER`; confirm scope explicitly permits retail online sales of flour and grain products)
- [ ] **Official Customer Care Phone & WhatsApp Number** (`BUSINESS_PHONE`, `BUSINESS_WHATSAPP`)
- [ ] **Official Business Email & Notification Address** (`BUSINESS_EMAIL`, `ADMIN_NOTIFICATION_EMAIL`)
- [ ] **GST Registration Verification** (`BUSINESS_GSTIN` — keep blank and keep GST Tax Invoices disabled unless confirmed with chartered accountant)
- [ ] **Mandatory Packaged Food & Legal Metrology Label Details per Product SKU:**
  - Verified Best-Before / Shelf Life period on every SKU
  - Verified Manufacturer / Packer Name and Full Address on actual pouches
  - Exact Net Weight declaration per pack
- [ ] **Policy Pages Verification (`/policies/delivery`, `/policies/privacy`, `/policies/terms`, `/policies/refund`):**
  - Replace all remaining demonstration placeholders in **Settings -> Policies**

---

## 2. Organic Certification Guardrails

- Organic certification is currently **Pending**.
- Keep `NEXT_PUBLIC_FEATURE_ORGANIC_CERTIFIED=false`.
- Do **not** publish `"Certified Organic"`, `"100% Organic"`, `"Chemical Free"`, `"Pesticide Free"`, `"Lab Tested"`, `"Government Approved"`, `"Preservative Free"`, or unverified certification logos until official certificates are uploaded and verified.

---

## 3. Technical Credentials & Cloud Setup

- [ ] Supabase PostgreSQL migrations (`supabase/migrations/0001` through `0004`) executed on live project
- [ ] Active administrator user added to `auth.users` + `admin_profiles` (`is_active = true`)
- [ ] Verified `NEXT_PUBLIC_DEMO_MODE=false` in production Vercel environment
- [ ] Internal delivery areas configured in **Admin -> Delivery** with genuine PIN codes, village names, delivery fees, and daily capacities
- [ ] Internal riders/staff added in **Admin -> Self-Delivery** and `DELIVERY_STAFF_PASSCODE` updated to a strong private passcode
- [ ] Resend domain verified (DKIM/SPF) with `EMAIL_API_KEY` & `EMAIL_FROM` configured
- [ ] Razorpay KYC completed, Test Mode transactions end-to-end verified, Live keys + Live Webhook secret entered in Vercel, and `RAZORPAY_MODE=live` enabled **only after owner sign-off**

---

## 4. Hosting & Payment Legal/Pricing Verification

- [ ] Confirm commercial hosting plan (e.g., Vercel Pro rather than Hobby for commercial sales)
- [ ] Review Razorpay MDR / UPI settlement cycle and bank account details in Razorpay Dashboard
- [ ] Perform one low-value (₹10–₹50) real verification purchase + partial/full refund + PDF receipt inspection in Live Mode immediately after launch

> **Disclaimer:** This checklist highlights technical and regulatory readiness checkpoints. It does **not** automatically guarantee statutory legal, FSSAI, Legal Metrology, or GST compliance—have your food safety / tax advisor review all declarations prior to public commercial launch.
