import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  hasAdminPermission,
  mapLegacyRoleToStaffRole,
} from "@/lib/security/admin-rbac";

describe("Pragati Foods 5-Role Granular Admin RBAC", () => {
  it("grants full permissions exclusively to SUPER_ADMIN", () => {
    assert.equal(hasAdminPermission("SUPER_ADMIN", "staff:manage"), true);
    assert.equal(hasAdminPermission("SUPER_ADMIN", "settings:manage"), true);
    assert.equal(hasAdminPermission("SUPER_ADMIN", "payments:manage"), true);
    assert.equal(hasAdminPermission("SUPER_ADMIN", "audit:view"), true);
  });

  it("restricts MANAGER, WAREHOUSE_STAFF, ACCOUNTANT, and CONTENT_MANAGER appropriately", () => {
    assert.equal(hasAdminPermission("MANAGER", "products:manage"), true);
    assert.equal(hasAdminPermission("MANAGER", "staff:manage"), false);
    assert.equal(hasAdminPermission("MANAGER", "settings:manage"), false);

    assert.equal(hasAdminPermission("WAREHOUSE_STAFF", "inventory:manage"), true);
    assert.equal(hasAdminPermission("WAREHOUSE_STAFF", "orders:manage"), true);
    assert.equal(hasAdminPermission("WAREHOUSE_STAFF", "payments:manage"), false);
    assert.equal(hasAdminPermission("WAREHOUSE_STAFF", "staff:manage"), false);

    assert.equal(hasAdminPermission("ACCOUNTANT", "payments:manage"), true);
    assert.equal(hasAdminPermission("ACCOUNTANT", "expenses:manage"), true);
    assert.equal(hasAdminPermission("ACCOUNTANT", "analytics:view"), true);
    assert.equal(hasAdminPermission("ACCOUNTANT", "products:manage"), false);

    assert.equal(hasAdminPermission("CONTENT_MANAGER", "content:manage"), true);
    assert.equal(hasAdminPermission("CONTENT_MANAGER", "reviews:manage"), true);
    assert.equal(hasAdminPermission("CONTENT_MANAGER", "payments:manage"), false);
  });

  it("maps legacy Supabase profile roles cleanly", () => {
    assert.equal(mapLegacyRoleToStaffRole("owner"), "SUPER_ADMIN");
    assert.equal(mapLegacyRoleToStaffRole("manager"), "MANAGER");
    assert.equal(mapLegacyRoleToStaffRole("editor"), "CONTENT_MANAGER");
    assert.equal(mapLegacyRoleToStaffRole("manager", "ACCOUNTANT"), "ACCOUNTANT");
  });
});
