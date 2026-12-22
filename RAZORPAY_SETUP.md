# VIRAT AATA — Razorpay Payment Gateway Setup Guide

This guide explains how to configure the official Razorpay Standard Checkout integration in **Test Mode** and later graduate to **Live Mode** after verification and owner sign-off.

---

## 1. Safety & Mode Defaults

- The application defaults to **Test Mode** (`RAZORPAY_MODE=test` in [`.env.example`](file:///.env.example)).
- Server safeguards in [`src/lib/payments/razorpay-server.ts`](file:///src/lib/payments/razorpay-server.ts) block cross-mode mistakes:
  - Running `RAZORPAY_MODE=test` with a live `rzp_live_...` key throws an error.
  - Running `RAZORPAY_MODE=live` with a test `rzp_test_...` key throws an error.
- **Test Simulation Mode** automatically activates **only** when `RAZORPAY_MODE=test` and `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` are unset, allowing local testing of full HMAC verification, webhooks, refunds, and PDF receipts before merchant KYC approval.
- Live Mode is never enabled automatically. Enable it only after completing the checks in [`GO_LIVE_CHECKLIST.md`](file:///GO_LIVE_CHECKLIST.md).

---

## 2. Step-by-Step Razorpay Merchant Setup (Owner Actions)

1. Sign in to your **Razorpay Merchant Dashboard** (`https://dashboard.razorpay.com`).
2. Keep the top toggle switched to **Test Mode** during initial setup.
3. Navigate to **Account & Settings -> API Keys**:
   - Click **Generate Test Key**.
   - Copy **Key ID** (`rzp_test_...`) and **Key Secret**.
4. Navigate to **Account & Settings -> Webhooks**:
   - Add webhook URL: `https://<your-domain>/api/webhooks/razorpay` (see [`WEBHOOK_SETUP.md`](file:///WEBHOOK_SETUP.md)).
   - Generate and copy your **Webhook Secret**.
5. Verify payment capture settings:
   - Use Razorpay's **Auto-Capture** payment settings so authorized payments capture automatically when eligible, while still supporting delayed capture via the webhook and `/order/pending` polling.

---

## 3. Environment Variables Configuration

Enter credentials directly in `.env.local` (for local testing) or in your hosting dashboard's encrypted environment settings (**never** commit secrets to Git):

```env
RAZORPAY_KEY_ID=rzp_test_your_key_id
RAZORPAY_KEY_SECRET=your_secret_here
RAZORPAY_WEBHOOK_SECRET=your_webhook_secret_here
RAZORPAY_MODE=test
```

### Secret Exposure Rules

- `RAZORPAY_KEY_ID` is public-safe and returned by the server only when initializing checkout.
- `RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET` stay strictly on the server (never prefixed with `NEXT_PUBLIC_`, never logged, never returned in API error messages).

---

## 4. Supported Payment Methods

Razorpay Standard Checkout displays all payment instruments approved and enabled on the **VIRAT AATA** merchant account:

- **UPI**: Google Pay, PhonePe, Paytm, BHIM, UPI ID / QR
- **Cards**: Visa, Mastercard, RuPay Debit & Credit Cards
- **Net Banking**: Major Indian banks supported on merchant account
- **Wallets**: Enabled wallets for your merchant account

> **Security Note:** Card numbers, CVV, UPI PINs, OTPs, and banking credentials are handled exclusively inside Razorpay's hosted checkout iframe/redirect and never touch VIRAT AATA's forms or servers.

---

## 5. Switching to Live Mode (Only After Explicit Owner Approval)

1. Complete Razorpay KYC and activate **Live Mode** on your merchant account.
2. Ensure **Payment Methods**, **Bank Settlement Account**, and **Live Webhook** are active in Live Mode.
3. Generate **Live API Keys** (`rzp_live_...` and Live Key Secret) and a dedicated **Live Webhook Secret**.
4. Update environment variables on Vercel Production:
   - `RAZORPAY_KEY_ID=rzp_live_...`
   - `RAZORPAY_KEY_SECRET=...`
   - `RAZORPAY_WEBHOOK_SECRET=...`
   - `RAZORPAY_MODE=live`
   - `NEXT_PUBLIC_DEMO_MODE=false`
5. Redeploy and perform a controlled ₹10–₹50 live verification order + refund check.
