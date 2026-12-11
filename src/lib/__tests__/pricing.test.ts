import assert from "node:assert/strict";
import {
  calculateBidFinancials,
  calculateCubicYards,
  calculateRockTons,
  estimateRoadDistanceMiles,
} from "../pricing";
import { createSeedDatabase } from "../seed";

function runTests() {
  // 1. Mulch cubic yard calculation: 3,240 sq ft at 3 inches depth = 30 CY raw, +10% waste = 33 CY
  const cy = calculateCubicYards(3240, 3, 10);
  assert.equal(cy, 33, `Expected 33 CY, got ${cy}`);

  // 2. Rock tonnage calculation: 1,000 sq ft at 3 inches depth, 10% waste, 1.4 tons/CY
  const tons = calculateRockTons(1000, 3, 10, 1.4);
  assert.ok(tons > 14 && tons < 14.5, `Expected ~14.26 tons, got ${tons}`);

  // 3. Road distance estimation (Dallas to Fort Worth ~32 miles straight -> ~41 miles road)
  const dist = estimateRoadDistanceMiles(32.7767, -96.797, 32.7555, -97.3308);
  assert.ok(dist > 30 && dist < 50, `Expected ~39 miles, got ${dist}`);

  // 4. Full bid financial engine test on seeded commercial mulch/rock bid
  const db = createSeedDatabase();
  const mulchBid = db.bids.find((b) => b.id === "bid-office-park-mulch");
  assert.ok(mulchBid, "Seed mulch bid should exist");

  const fin = calculateBidFinancials(mulchBid, db.settings);
  assert.ok(fin.totalMulchCY > 0, "Should calculate total mulch CY");
  assert.ok(fin.totalRockTons > 0, "Should calculate total rock tons");
  assert.ok(fin.estimatedHaulTrips >= 5, "Should calculate multiple haul trips");
  assert.ok(fin.totalDirectCost > 0, "Direct cost should be positive");
  assert.ok(fin.finalBidPrice > fin.breakEvenPrice, "Bid price should beat break-even");
  assert.ok(fin.grossMarginPercent >= db.settings.minGrossMarginPercent, "Seed bid should be healthy");
  assert.equal(fin.marginHealth, "healthy");

  // 5. Guardrail alert when custom price drops below floor
  const lowBallBid = { ...mulchBid, customTargetPrice: fin.totalDirectCost * 1.1 };
  const lowFin = calculateBidFinancials(lowBallBid, db.settings);
  assert.equal(lowFin.marginHealth, "below-floor");
  assert.ok(
    lowFin.alerts.some((a) => a.code === "BELOW_FLOOR_MARGIN"),
    "Should trigger BELOW_FLOOR_MARGIN guardrail alert"
  );

  console.log("All ProBid Landscape pricing & haul tests passed!");
}

runTests();
