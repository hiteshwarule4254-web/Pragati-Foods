# VIRAT AATA — Self-Managed Local Delivery Operating Guide

**VIRAT AATA** handles Stage 1 deliveries across Maharashtra villages, towns, talukas, and districts using internal personnel and vehicles — with **zero** third-party courier aggregators, commissions, or external delivery APIs.

---

## 1. Managing Serviceable Delivery Locations

Administrators configure serviceable locations from `/admin` (**Delivery** tab -> `/api/admin/delivery`):

- State, District, Taluka, Village/Town, Specific Locality, 6-Digit PIN Code
- Service status:
  - `available` (online Razorpay checkout permitted)
  - `contact_to_confirm` (online checkout blocked until owner manually confirms delivery availability via phone/WhatsApp)
  - `unavailable` (checkout blocked cleanly with customer support links)
- Delivery fee (INR), minimum order amount, free delivery threshold, estimated delivery duration (`mr`/`en`/`hi`), available delivery days, daily order capacity, store pickup flag, and temporary service suspension toggle.

---

## 2. Internal Delivery Team Setup (`/admin/delivery`)

1. Open **Admin -> Self-Delivery** (`/admin/delivery`).
2. Under **Internal Delivery Personnel**, add staff members with:
   - Full Name
   - 10-digit Mobile Number
   - Unique Staff Code (e.g., `VA-DEL-01`, `VA-DEL-02`)
   - Vehicle Label (e.g., `Pickup Van MH-42`)
3. From **Order Details** (`/admin/orders/<id>`) or `/admin/delivery`, assign any confirmed/packed order to an internal delivery person and set the **Scheduled Delivery Date**.

---

## 3. Daily Dispatch, Grouping & Google Maps

- `/admin/delivery` automatically groups open orders by **Village / Town (with PIN & Taluka)** for daily route manifests.
- Click **Print Manifest** on `/admin/delivery` (or **Print Packing Slip** / **Print Delivery Slip** on `/admin/orders/<id>`) for paper dispatch sheets.
- Every order card provides direct **Call Customer** (`tel:`) and **Open in Google Maps** links built from the structured Maharashtra address and PIN code.

---

## 4. Rider Mobile View (`/delivery-staff`)

- URL: `/delivery-staff` (mobile-first responsive layout designed for 360px–390px smartphones).
- Riders sign in using their assigned **Staff Code** (e.g. `VA-DEL-01`) and `DELIVERY_STAFF_PASSCODE` (never exposed to customers; admins logged into `/admin` also have direct access).
- Riders only see orders assigned to their own Staff Code and can update:
  - **Out Now** (`Out for Delivery`)
  - **Delivered** (records confirmation timestamp and completion note)
  - **Failed** (`Delivery Failed`, increments `attempt_count`, records failure reason for owner rescheduling)
- Status changes sync directly to the customer-facing `/track-order` progress timeline.

---

## 5. Self-Delivery Fuel & Cost Calculator

In `/admin/delivery`, record daily route runs (`delivery_expenses`):

- **Fuel Cost** = `(Distance travelled km ÷ Vehicle mileage km/L) × Fuel price per L`
- **Total Delivery Cost** = `Fuel cost + Labour cost + Other expenses`
- **Average Cost per Delivery** = `Total delivery cost ÷ Completed deliveries count` (safely displays `₹0.00 (0 deliveries)` when completed count is `0`).
