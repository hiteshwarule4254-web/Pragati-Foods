# Business Owner & Administrator User Manual

## 1. Signing In to `/admin`

- **Live Supabase Mode**: Visit `/admin/login` and sign in using the Email and Password created for your account in Supabase Auth (and linked in `admin_profiles`).
- **Demonstration Mode** (when Supabase keys are not yet configured): Visit `/admin/login` and enter your `DEMO_ADMIN_PASSCODE` from `.env.local` (default local demo fallback: `demo-admin-2026` — change before sharing any staging URL).

---

## 2. Dashboard Tabs Explained

### A. Overview
- Displays **Confirmed Orders**, **Pending Confirmations**, **Delivered Orders**, **Confirmed Revenue (INR)**, **Pending Payments**, **Low-Stock Variants**, **Popular Products** (calculated strictly from confirmed orders), and **Sales by Location** (District/Taluka).
- Flags any missing mandatory business info (Brand Name, Phone, Address, FSSAI No.) at the top.

### B. Orders & Payments
- New WhatsApp or web order submissions start in **`pending_confirmation`**.
- After speaking with the customer on WhatsApp and confirming delivery availability:
  1. Change status from `Pending Confirmation` -> **`Confirmed`** and click **Update Order**. This automatically deducts physical stock and releases the reservation.
  2. Progress the order through `Processing` -> `Packed` -> `Out for Delivery` -> `Delivered`.
  3. If an order is cancelled or returned, set `Cancelled` or `Returned` to restore stock automatically.
  4. For UPI orders, verify the funds in your bank app first, enter the UTR reference in Admin Notes, and mark Payment Status **`Paid (UPI Verified)`**.
- Click **Export Orders CSV** to download an Excel-safe spreadsheet of all orders.

### C. Products & Inventory
- View all products and pack sizes with live available vs. reserved stock.
- Update stock counts or selling prices inline per variant (e.g., 1 kg, 2 kg, 5 kg, 10 kg).
- Click **Published / Archived** to toggle product visibility without losing order history.
- Add new products using the form at the bottom (note: the built-in compliance guard blocks unverified organic/chemical-free wording until Stage 2 certification is verified).
- Click **Export Inventory CSV** for stock audits.

### D. Delivery Areas
- Add Maharashtra **District**, **Taluka**, **Village/Town**, and **6-digit PIN Code**.
- Set `service_status` (`available`, `contact_to_confirm`, or `unavailable`), delivery fee, minimum order, and delivery schedule.
- Use **Active / Pause** to temporarily suspend deliveries to a route without deleting it.

### E. Customers, Enquiries & Reviews
- View customer directory with order counts and total order values.
- Track kirana/hotel bulk enquiries and unserviceable-area requests (`New` -> `In Progress` -> `Resolved`).
- Moderate newly submitted customer reviews (`Approve` or `Reject`). Unapproved reviews never appear on the storefront.

### F. Settings & Compliance
- Update Brand Name, WhatsApp Number, Phone, Email, Address, 14-digit FSSAI number, Verified UPI ID, COD/Pickup toggles, `owns_mill` setting, and localized Announcement Bar / Origin Story.
- Review and update the 9-item **Internal Pre-Launch Compliance Checklist** prior to public launch.
