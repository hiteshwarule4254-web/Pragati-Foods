import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  classifyZoneFromMetres,
  evaluateDeliveryEligibility,
  screenPinCode,
} from "@/lib/delivery/delivery";

describe("Pragati Foods Strict 15 km Road-Distance Delivery Rules", () => {
  it("allows 4,999 m (Zone A), 10,000 m (Zone B), 14,999 m (Zone C), and exact 15,000 m (Zone C)", () => {
    assert.equal(classifyZoneFromMetres(4999), "ZONE_A");
    assert.equal(classifyZoneFromMetres(5000), "ZONE_A");
    assert.equal(classifyZoneFromMetres(10000), "ZONE_B");
    assert.equal(classifyZoneFromMetres(14999), "ZONE_C");
    assert.equal(classifyZoneFromMetres(15000), "ZONE_C");

    const exact = evaluateDeliveryEligibility({
      pinCode: "425409",
      district: "Nandurbar",
      state: "Maharashtra",
      roadDistanceMetres: 15000,
    });
    assert.equal(exact.eligible, true);
    assert.equal(exact.zone, "ZONE_C");
  });

  it("rejects 15,001 m and 20,000 m without pre-rounding", () => {
    const over1 = evaluateDeliveryEligibility({
      pinCode: "425409",
      district: "Nandurbar",
      state: "Maharashtra",
      roadDistanceMetres: 15001,
    });
    assert.equal(over1.eligible, false);
    assert.equal(over1.status, "outside_radius");

    const over20k = evaluateDeliveryEligibility({
      pinCode: "424001",
      district: "Dhule",
      state: "Maharashtra",
      roadDistanceMetres: 20000,
    });
    assert.equal(over20k.eligible, false);
    assert.equal(over20k.status, "outside_radius");
  });

  it("handles overlapping PIN 425408 in both Nandurbar and Dhule districts", () => {
    const screen = screenPinCode("425408");
    assert.equal(screen.isSupportedDistrictPin, true);
    assert.equal(screen.requiresDistrictSelection, true);
    assert.deepEqual(screen.possibleDistricts, ["Nandurbar", "Dhule"]);

    const asNandurbar = evaluateDeliveryEligibility({
      pinCode: "425408",
      district: "Nandurbar",
      roadDistanceMetres: 12000,
    });
    assert.equal(asNandurbar.eligible, true);

    const asDhule = evaluateDeliveryEligibility({
      pinCode: "425408",
      district: "Dhule",
      roadDistanceMetres: 12000,
    });
    assert.equal(asDhule.eligible, true);
  });

  it("rejects unsupported districts and holds checkout when road distance is unverified", () => {
    const wrongDistrict = evaluateDeliveryEligibility({
      pinCode: "411001",
      district: "Pune",
      roadDistanceMetres: 5000,
    });
    assert.equal(wrongDistrict.eligible, false);

    const unverified = evaluateDeliveryEligibility({
      pinCode: "425409",
      district: "Nandurbar",
      roadDistanceMetres: null,
    });
    assert.equal(unverified.eligible, false);
    assert.equal(unverified.status, "verification_required");
  });
});
