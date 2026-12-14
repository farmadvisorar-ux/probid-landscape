import assert from "node:assert/strict";
import {
  decodeShareSnapshot,
  encodeShareSnapshot,
} from "../clientStore";
import {
  calculateBidFinancials,
  calculateCubicYards,
  calculateRockTons,
} from "../pricing";
import { createSeedDatabase } from "../seed";

function runTests() {
  // 1. Mulch CY & Rock Tonnage accuracy
  assert.equal(calculateCubicYards(3240, 3, 10), 33);
  const tons = calculateRockTons(1000, 3, 10, 1.4);
  assert.ok(tons > 14 && tons < 14.5);

  const db = createSeedDatabase();

  // 2. Verify Car Wash, Hotel, and HOA seeded estimates all compute cleanly & profitably
  for (const id of ["bid-carwash-annual", "bid-hotel-annual", "bid-hoa-annual"]) {
    const bid = db.bids.find((b) => b.id === id);
    assert.ok(bid, `Seed bid ${id} must exist`);
    const fin = calculateBidFinancials(bid, db.settings);
    assert.equal(fin.finalContractPrice, fin.setPriceBookTotal);
    assert.ok(fin.monthlyBilling > 0);
    assert.ok(fin.subcontractorFinalCost > 0);
    assert.ok(fin.totalTravelAndGasCost > 0);
    assert.ok(fin.netProfit > 0, `${id} should have positive net profit`);
    assert.equal(fin.marginHealth, "healthy");
  }

  // 3. Verify Flat Subcontractor Quote & Flat Gas/Travel Overrides
  const carWash = db.bids[0];
  const withFlatOverrides = {
    ...carWash,
    subcontractor: {
      ...carWash.subcontractor,
      lumpSumQuoteOverride: 4200,
    },
    logistics: {
      ...carWash.logistics,
      gasAllowanceOverride: 250,
      tollsAndParkingPerVisit: 0,
    },
  };
  const flatFin = calculateBidFinancials(withFlatOverrides, db.settings);
  assert.equal(flatFin.subcontractorFinalCost, 4200);
  assert.equal(flatFin.totalTravelAndGasCost, 250);

  // 4. Verify Self-Contained URL Snapshot round-trip (including Unicode dashes/accents)
  const token = encodeShareSnapshot({ bid: carWash, settings: db.settings });
  assert.ok(token.length > 20, "Snapshot token should be non-empty");
  const decoded = decodeShareSnapshot<{
    bid: typeof carWash;
    settings: typeof db.settings;
  }>(token);
  assert.ok(decoded, "Snapshot should decode cleanly");
  assert.equal(decoded.bid.id, carWash.id);
  assert.equal(decoded.bid.title, carWash.title);
  assert.equal(decoded.settings.companyName, "Harrison Landscape Pro");

  // 5. Discounting below Set-Price Book triggers guardrail alert
  const baseFin = calculateBidFinancials(carWash, db.settings);
  const discountedBid = {
    ...carWash,
    customContractPrice: baseFin.setPriceBookTotal * 0.65,
  };
  const discFin = calculateBidFinancials(discountedBid, db.settings);
  assert.ok(
    discFin.alerts.some((a) => a.code === "CONTRACT_BELOW_PRICE_BOOK")
  );
  assert.equal(discFin.marginHealth, "below-floor");

  console.log("All Harrison Landscape Pro user-flow, share-link & financial tests passed!");
}

runTests();
