# Pragati Foods — Home of VIRAT AATA: Admin ERP User Manual

## 1. Access & Login URLs
- **Customer Website:** `http://localhost:3000` *(or `http://127.0.0.1:3000` locally)*
- **Admin Panel Login:** `http://localhost:3001/admin/login`
- **Delivery Worker Portal:** `http://localhost:3002`

> Customer navigation and footer never expose any Admin or Delivery Worker links.

---

## 2. Creating the First Super Admin Account (Supabase Auth)
Public admin signup is **disabled** for security. To create the owner's `SUPER_ADMIN` login in Supabase:
1. Open **Supabase Dashboard** → **Authentication → Users → Add User**.
2. Create the user with `pragatifoodspvt@gmail.com` (or the owner's email) and a strong password.
3. Run this SQL in **Supabase SQL Editor**:
```sql
insert into public.admin_profiles (user_id, full_name, email, role, portal_role, is_active)
select id, 'Pragati Foods Owner', email, 'owner', 'SUPER_ADMIN', true
from auth.users
where email = 'pragatifoodspvt@gmail.com'
on conflict (user_id) do update
  set role = 'owner', portal_role = 'SUPER_ADMIN', is_active = true;
```

---

## 3. Daily Operations by Role
- **Super Admin:** Full access including `/admin/staff`, `/admin/settings`, `/admin/activity-logs`, Integration Health, and Business Settings.
- **Manager:** Manage `/admin/products` (1 kg / 5 kg / 10 kg / 25 kg pack variants), `/admin/orders`, `/admin/inventory`, `/admin/customers`, `/admin/coupons`, `/admin/reviews`, and `/admin/analytics`.
- **Warehouse Staff:** Update `/admin/inventory` (raw grains, finished packs, pouches, damaged stock, expiry dates) and pack `/admin/orders`.
- **Accountant:** Track `/admin/payments`, settlements, refunds, `/admin/analytics` profit reports, and log operational expenses.
- **Content Manager:** Edit banners, announcement bar, story copy, FAQs, and policies in `/admin/content` using **Draft → Preview → Publish** (with **Rollback** safety).

---

## 4. Pushing Code to Your Existing GitHub Repo (`hiteshwarule4254-web/Pragati-Foods`)
`git` is not installed yet on this Windows environment. Once you install **Git for Windows** (`winget install Git.Git`):
```powershell
cd "f:\hitesh project"
git init
git remote add origin https://github.com/hiteshwarule4254-web/Pragati-Foods.git
git checkout -b dev
git add .
git status   # Confirm .env.local is NOT listed!
git commit -m "Pragati Foods ERP Admin, 15 km Delivery & Visual Upgrade"
git push -u origin dev
```
Vercel (`pragati-foods`) is already configured (`framework: nextjs`, `Node 24.x`, SSO protection enabled for previews) and will automatically build a protected Preview Deployment on push!
