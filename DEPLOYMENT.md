# Deployment Guide, Commercial Hosting Restrictions & Monthly Cost Estimate (INR)

## 1. Commercial-Use Verification (Critical Before Launch)

Do **not** assume free hosting tiers allow commercial e-commerce:

| Platform / Tier | Commercial Use Permitted? | Key Technical Limits & Catch | Suitable for Production? |
| :--- | :--- | :--- | :--- |
| **Vercel Hobby ($0/mo)** | **No — Strictly Non-Commercial** | Terms prohibit revenue-generating, client, or commercial business websites. | Development / private staging preview only. |
| **Vercel Pro ($20/seat/mo)** | **Yes** | 1 TB Fast Data Transfer, $20 included compute credits, 300s default function timeout, commercial SLA & spend caps. | **Yes — Recommended for effortless Next.js 16 hosting.** |
| **Cloudflare Workers Free ($0/mo)** | Yes (via OpenNext) | 100k requests/day, **10 ms CPU limit per invocation** (heavy Next.js SSR pages can exceed 10 ms CPU and error). | Low-traffic static testing only. |
| **Cloudflare Workers Paid ($5/mo)** | **Yes** | 10M requests/mo, 30s CPU limit, **$0 bandwidth/egress fees**. Requires `@opennextjs/cloudflare` adapter. | **Yes — Lowest-cost commercial production option.** |
| **Supabase Free ($0/mo)** | Evaluation / MVP | 500 MB DB, 1 GB storage, 5 GB egress, **auto-pauses after 7 days of zero traffic**, no automatic backups. | Staging only (auto-pause risks downtime). |
| **Supabase Pro ($25/mo)** | **Yes** | 8 GB DB, 100 GB storage, 250 GB egress, daily backups (7-day retention), zero auto-pausing. | **Yes — Recommended for commercial production.** |

---

## 2. Monthly Operating Cost Estimate (INR)

*Calculated at approximate exchange rate `1 USD ≈ ₹95 INR` (excluding ~1–3% Indian card forex markup and applicable GST).*

### Option A: Recommended Zero-Friction Commercial Stack (Vercel Pro + Supabase Pro)
| Item | USD Estimate | INR Estimate / Month |
| :--- | :--- | :--- |
| Vercel Pro (1 seat) | $20.00 | ~₹1,900 |
| Supabase Pro (with Micro compute & daily backups) | $25.00 | ~₹2,375 |
| `.in` / `.co.in` Domain (annual ₹800 amortized) | ~$0.75 | ~₹70 |
| **Total Monthly Cost (Option A)** | **$45.75** | **~₹4,345 / month** |

### Option B: Ultra-Low-Cost Commercial Stack (Cloudflare Workers Paid via OpenNext + Supabase Pro)
| Item | USD Estimate | INR Estimate / Month |
| :--- | :--- | :--- |
| Cloudflare Workers Paid | $5.00 | ~₹475 |
| Supabase Pro (production reliability & daily backups) | $25.00 | ~₹2,375 |
| `.in` Domain amortized | ~$0.75 | ~₹70 |
| **Total Monthly Cost (Option B)** | **$30.75** | **~₹2,920 / month** |

### Option C: Staging / Owner Preview Only (Non-Commercial)
- Vercel Hobby ($0) + Supabase Free ($0) = **₹0 / month** while testing privately prior to public launch. Upgrade before taking live customer orders.

---

## 3. GitHub Setup Instructions

1. Initialize Git locally inside `f:\hitesh project`:
   ```bash
   git init -b main
   git add .
   git status   # Confirm .env.local and .demo-data/ are ignored!
   git commit -m "Initial Stage 1 Indian atta e-commerce storefront & admin"
   ```
2. Create a private GitHub repository (`your-org/atta-storefront`) and push:
   ```bash
   git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO.git
   git push -u origin main
   ```

---

## 4. Supabase Database & Auth Setup

1. Open your Supabase project SQL Editor (or run via Supabase CLI).
2. Execute the three migration files in exact order:
   - `supabase/migrations/0001_stage1_schema.sql`
   - `supabase/migrations/0002_rls_and_storage.sql`
   - `supabase/migrations/0003_order_rpc_and_seed.sql`
3. Optionally run `supabase/seed-demo.sql` to populate clearly labelled `[DEMO]` starting categories, delivery areas, and compliance items (and replace them via `/admin`).
4. Create your Administrator user in **Supabase Auth -> Users -> Add user**, copy their UUID, and run:
   ```sql
   insert into public.admin_profiles (user_id, full_name, email, role, is_active)
   values ('PASTE-AUTH-USER-UUID', 'Business Owner', 'owner@yourdomain.in', 'owner', true);
   ```

---

## 5. Vercel Deployment Instructions

1. Connect your private GitHub repository in Vercel (**Upgrade team to Vercel Pro before commercial launch**).
2. Set Runtime Node.js version to `26.x` (or `24.x` LTS).
3. Add Environment Variables in Vercel Project Settings -> Environment Variables:
   - `NEXT_PUBLIC_SITE_URL` = `https://yourdomain.in`
   - `NEXT_PUBLIC_DEMO_MODE` = `false`
   - `NEXT_PUBLIC_SUPABASE_URL` = `https://YOUR_REF.supabase.co`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` = `sb_publishable_...`
   - `SUPABASE_SERVICE_ROLE_KEY` = `...` *(Server-only secret)*
4. Deploy `main`. Verify `/api/health` returns `{"ok":true,"mode":"live"}`.
5. Configure your custom `.in` domain in Vercel Domains and submit `/sitemap.xml` to Google Search Console.
