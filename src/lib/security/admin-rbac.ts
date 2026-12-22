export type StaffRole =
  | "SUPER_ADMIN"
  | "MANAGER"
  | "WAREHOUSE_STAFF"
  | "ACCOUNTANT"
  | "CONTENT_MANAGER";

export type AdminPermission =
  | "dashboard:view"
  | "products:manage"
  | "orders:manage"
  | "inventory:manage"
  | "customers:view"
  | "customers:export"
  | "payments:manage"
  | "coupons:manage"
  | "analytics:view"
  | "expenses:manage"
  | "reviews:manage"
  | "content:manage"
  | "staff:manage"
  | "settings:manage"
  | "audit:view";

const ROLE_PERMISSIONS: Record<StaffRole, AdminPermission[]> = {
  SUPER_ADMIN: [
    "dashboard:view",
    "products:manage",
    "orders:manage",
    "inventory:manage",
    "customers:view",
    "customers:export",
    "payments:manage",
    "coupons:manage",
    "analytics:view",
    "expenses:manage",
    "reviews:manage",
    "content:manage",
    "staff:manage",
    "settings:manage",
    "audit:view",
  ],
  MANAGER: [
    "dashboard:view",
    "products:manage",
    "orders:manage",
    "inventory:manage",
    "customers:view",
    "customers:export",
    "coupons:manage",
    "reviews:manage",
    "analytics:view",
  ],
  WAREHOUSE_STAFF: ["dashboard:view", "inventory:manage", "orders:manage"],
  ACCOUNTANT: [
    "dashboard:view",
    "payments:manage",
    "analytics:view",
    "expenses:manage",
    "orders:manage",
  ],
  CONTENT_MANAGER: [
    "dashboard:view",
    "content:manage",
    "products:manage",
    "reviews:manage",
  ],
};

export function mapLegacyRoleToStaffRole(
  legacyRole: "owner" | "manager" | "editor" | string,
  explicitPortalRole?: string
): StaffRole {
  if (
    explicitPortalRole === "SUPER_ADMIN" ||
    explicitPortalRole === "MANAGER" ||
    explicitPortalRole === "WAREHOUSE_STAFF" ||
    explicitPortalRole === "ACCOUNTANT" ||
    explicitPortalRole === "CONTENT_MANAGER"
  ) {
    return explicitPortalRole;
  }
  if (legacyRole === "owner") return "SUPER_ADMIN";
  if (legacyRole === "manager") return "MANAGER";
  if (legacyRole === "editor") return "CONTENT_MANAGER";
  return "MANAGER";
}

export function hasAdminPermission(role: StaffRole, perm: AdminPermission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(perm) ?? false;
}

export const STAFF_ROLE_LABELS: Record<StaffRole, { label: string; summary: string }> = {
  SUPER_ADMIN: {
    label: "Super Admin",
    summary: "Full business management, staff roles, settings & billing access",
  },
  MANAGER: {
    label: "Manager",
    summary: "Products, inventory, orders, coupons, reviews & customers",
  },
  WAREHOUSE_STAFF: {
    label: "Warehouse Staff",
    summary: "Inventory batches, packing slips & order fulfillment",
  },
  ACCOUNTANT: {
    label: "Accountant",
    summary: "Razorpay payments, refunds, expenses & financial reports",
  },
  CONTENT_MANAGER: {
    label: "Content Manager",
    summary: "Banners, website content drafts/publishing & product descriptions",
  },
};
