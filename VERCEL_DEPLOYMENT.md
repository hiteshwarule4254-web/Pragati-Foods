# VIRAT AATA — Vercel Production Deployment Guide

This guide covers deploying **VIRAT AATA** safely to GitHub + Vercel while keeping secrets confidential and avoiding unexpected paid add-ons.

---

## 1. GitHub Source Control Checklist

1. Verify `.gitignore` excludes `.env`, `.env.local`, `.demo-data/`, `.next/`, `test-results/`, and `playwright-report/`.
2. Never commit `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`, or `EMAIL_API_KEY`.
3. Push the repository to a private GitHub repository connected to your Vercel team/account.

---

## 2. Vercel Commercial Plan Note

- Before commercial sales begin, verify **current** Vercel plan terms (`https://vercel.com/pricing`): **Vercel Hobby** is intended strictly for personal/non-commercial projects, whereas a live **commercial e-commerce storefront** requires **Vercel Pro** (or another commercial hosting tier permitted by your terms of service).
- Similarly review current commercial terms and quotas for **Supabase**, **Razorpay** (per-transaction MDR fees + GST), and **Resend** before going live.

---

## 3. Environment Variables in Vercel Project Settings

Add every variable from [`.env.example`](file:///.env.example) under **Vercel Project -> Settings -> Environment Variables**:

### Server-Only (Encrypted, never prefix with `NEXT_PUBLIC_`)
- `RAZORPAY_KEY_ID` (`rzp_test_...` first, `rzp_live_...` only after Live sign-off)
- `RAZORPAY_KEY_SECRET`
- `RAZORPAY_WEBHOOK_SECRET`
- `RAZORPAY_MODE` (`test` initially)
- `SUPABASE_URL` & `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `EMAIL_API_KEY`, `EMAIL_FROM`, `ADMIN_NOTIFICATION_EMAIL`
- `BUSINESS_NAME=VIRAT AATA`, `BUSINESS_EMAIL`, `BUSINESS_PHONE`, `BUSINESS_ADDRESS`, `BUSINESS_FSSAI_NUMBER`, `BUSINESS_GSTIN` (optional if verified), `BUSINESS_WHATSAPP`
- `ADMIN_SESSION_SECRET`, `DELIVERY_STAFF_PASSCODE`

### Client-Safe (`NEXT_PUBLIC_*`)
- `NEXT_PUBLIC_SITE_URL` (your production HTTPS domain)
- `NEXT_PUBLIC_DEMO_MODE=false`
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `NEXT_PUBLIC_FEATURE_ORGANIC_CERTIFIED=false`
- `NEXT_PUBLIC_FEATURE_ONLINE_PAYMENTS=true`
- `NEXT_PUBLIC_FEATURE_CUSTOMER_ACCOUNTS=false`

---

## 4. Serverless Font Bundling for PDF Receipts

[`next.config.ts`](file:///next.config.ts) already configures:

```ts
outputFileTracingIncludes: {
  "/api/receipts/download": ["./src/lib/pdf/fonts/**/*"],
  "/api/payments/razorpay/verify": ["./src/lib/pdf/fonts/**/*"],
}
```

Do not remove this block—it ensures `NotoSans-Regular.ttf` and `NotoSans-Bold.ttf` are included in the Vercel serverless function bundle for `/api/receipts/download` and `/api/payments/razorpay/verify`.
