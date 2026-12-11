import assert from "node:assert/strict";
import {
  calculateBidFinancials,
  calculateCubicYards,
  calculateRockTons,
} from "../pricing";
import { createSeedDatabase } from "../seed";

function runTests() {
  // 1. Mulch CY calculation: 3,240 sq ft at 3 inches + 10% waste = 33 CY
  const cy = calculateCubicYards(3240, 3, 10);
  assert.equal(cy, 33, `Expected 33 CY, got ${cy}`);

  // 2. Rock tons calculation
  const tons = calculateRockTons(1000, 3, 10, 1.4);
  assert.ok(tons > 14 && tons < 14.5, `Expected ~14.26 tons, got ${tons}`);

  // 3. Full subcontracted commercial contract financial test
  const db = createSeedDatabase();
  const hoaBid = db.bids.find((b) => b.id === "bid-hoa-annual");
  assert.ok(hoaBid, "Seed HOA contract should exist");

  const fin = calculateBidFinancials(hoaBid, db.settings);
  assert.equal(
    fin.finalContractPrice,
    fin.setPriceBookTotal,
    "Default bid should match across-the-board Set-Price Book exactly"
  );
  assert.ok(fin.monthlyBilling > 0, "Should calculate equal monthly billing");
  assert.ok(fin.subcontractorFinalCost > 0, "Should calculate subcontractor payout");
  assert.ok(fin.totalDirectMaterialCost > 0, "Should include direct-buy mulch + delivery");
  assert.ok(fin.totalTravelAndGasCost > 0, "Should include site inspection travel/gas");
  assert.equal(fin.marginHealth, "healthy");

  // 4. Discounting below Set-Price Book triggers guardrail alert
  const discountedBid = {
    ...hoaBid,
    customContractPrice: fin.setPriceBookTotal * 0.72,
  };
  const discFin = calculateBidFinancials(discountedBid, db.settings);
  assert.ok(
    discFin.alerts.some((a) => a.code === "CONTRACT_BELOW_PRICE_BOOK"),
    "Should flag price discounted below across-the-board Set-Price Book"
  );
  assert.equal(discFin.marginHealth, "below-floor");

  console.log("All ProBid Landscape Set-Price Subcontracting tests passed!");
}

runTests();
