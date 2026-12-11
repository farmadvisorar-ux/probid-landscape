import {
  Bid,
  BidFinancialSummary,
  BidScopeItem,
  CompanySettings,
  GuardrailAlert,
} from "@/types";

/**
 * Calculate cubic yards of mulch/soil from area (sq ft) and depth (inches),
 * applying a waste/compaction percentage.
 * 1 cubic yard = 27 cubic feet = 324 sq ft at 1 inch depth.
 */
export function calculateCubicYards(
  areaSqFt: number,
  depthInches: number,
  wasteFactorPercent = 10
): number {
  if (areaSqFt <= 0 || depthInches <= 0) return 0;
  const rawCY = (areaSqFt * (depthInches / 12)) / 27;
  const withWaste = rawCY * (1 + Math.max(0, wasteFactorPercent) / 100);
  return Math.round(withWaste * 100) / 100;
}

/**
 * Calculate tons of decorative rock/gravel from area (sq ft) and depth (inches).
 * Standard river rock / crushed gravel weighs ~1.4 tons per cubic yard.
 */
export function calculateRockTons(
  areaSqFt: number,
  depthInches: number,
  wasteFactorPercent = 10,
  tonsPerCY = 1.4
): number {
  const cy = calculateCubicYards(areaSqFt, depthInches, wasteFactorPercent);
  return Math.round(cy * tonsPerCY * 100) / 100;
}

/**
 * Haversine straight-line distance in miles, multiplied by a 1.28 road-winding factor
 * as a reliable fallback when live routing API is unavailable.
 */
export function estimateRoadDistanceMiles(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 3958.8; // Earth radius in miles
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const straightMiles = R * c;
  return Math.round(straightMiles * 1.28 * 10) / 10;
}

export function estimateDriveMinutes(miles: number, avgMph = 32): number {
  if (miles <= 0) return 0;
  return Math.max(4, Math.round((miles / avgMph) * 60));
}

export function getScopeItemManHours(item: BidScopeItem): number {
  const rate =
    item.overrideUnitsPerManHour && item.overrideUnitsPerManHour > 0
      ? item.overrideUnitsPerManHour
      : item.standardUnitsPerManHour;
  if (!rate || rate <= 0 || item.quantity <= 0) return 0;
  const visits = Math.max(1, item.visitsPerYear || 1);
  return (item.quantity / rate) * visits;
}

export function getScopeItemMaterialCost(item: BidScopeItem): number {
  const qty =
    item.materialQuantity !== undefined && item.materialQuantity !== null
      ? item.materialQuantity
      : item.quantity;
  const visits = Math.max(1, item.visitsPerYear || 1);
  return Math.max(0, qty * (item.materialCostPerUnit || 0) * visits);
}

/**
 * Core commercial landscaping financial engine.
 * Calculates labor, burden, haul trips, fuel, fleet wear-and-tear, drive-time labor,
 * equipment, disposal, overhead, contingency, gross/net margins, RPMH, and guardrail alerts.
 */
export function calculateBidFinancials(
  bid: Bid,
  settings: CompanySettings
): BidFinancialSummary {
  const alerts: GuardrailAlert[] = [];

  // 1. Resolve Crew Labor Role & Burdened Rate
  const laborRole =
    settings.laborRoles.find((r) => r.id === bid.logistics.primaryLaborRoleId) ||
    settings.laborRoles[0] || {
      id: "default",
      name: "Crew Member",
      baseHourlyWage: 22,
      burdenPercent: 28,
      billableRate: 62,
    };

  const burdenedHourlyRate =
    laborRole.baseHourlyWage * (1 + laborRole.burdenPercent / 100);

  // 2. Resolve Fleet Vehicle
  const vehicle =
    settings.fleetVehicles.find((v) => v.id === bid.logistics.selectedVehicleId) ||
    settings.fleetVehicles[0] || {
      id: "default-truck",
      name: "Dump Truck",
      mpg: 10,
      wearTearPerMile: 0.65,
      mulchCapacityCY: 4,
      rockCapacityTons: 3,
      hourlyRecoveryRate: 35,
    };

  // 3. Scope Man-Hours, Bulk Material Volumes, and Material Subtotal
  let totalOnSiteManHours = 0;
  let materialSubtotal = 0;
  let totalMulchCY = 0;
  let totalRockTons = 0;
  let totalSoilCY = 0;
  let maxVisitsPerYear = 1;

  for (const item of bid.scopeItems) {
    const hrs = getScopeItemManHours(item);
    totalOnSiteManHours += hrs;
    materialSubtotal += getScopeItemMaterialCost(item);

    const visits = Math.max(1, item.visitsPerYear || 1);
    if (visits > maxVisitsPerYear) maxVisitsPerYear = visits;

    const totalItemQty = (item.materialQuantity ?? item.quantity) * visits;
    if (item.bulkMaterialType === "mulch") totalMulchCY += totalItemQty;
    if (item.bulkMaterialType === "rock") totalRockTons += totalItemQty;
    if (item.bulkMaterialType === "soil") totalSoilCY += totalItemQty;

    if (
      item.overrideUnitsPerManHour &&
      item.overrideUnitsPerManHour > 0 &&
      Math.abs(item.overrideUnitsPerManHour - item.standardUnitsPerManHour) > 0.01
    ) {
      const pctDiff = Math.round(
        ((item.overrideUnitsPerManHour - item.standardUnitsPerManHour) /
          item.standardUnitsPerManHour) *
          100
      );
      alerts.push({
        severity: pctDiff > 15 ? "danger" : "warning",
        code: "PROD_RATE_OVERRIDE",
        message: `"${item.name}" production rate overridden (${item.overrideUnitsPerManHour} vs standard ${item.standardUnitsPerManHour} ${item.unit}/hr, ${pctDiff > 0 ? "+" : ""}${pctDiff}%).`,
      });
    }
  }

  const crewSize = Math.max(1, bid.logistics.crewSize || 2);
  const estimatedCrewDays =
    totalOnSiteManHours > 0 ? Math.max(0.25, totalOnSiteManHours / (crewSize * 8)) : 0;

  // 4. Haul Trips & Logistics Calculation
  const mulchTrips =
    totalMulchCY > 0
      ? Math.ceil(totalMulchCY / Math.max(0.5, vehicle.mulchCapacityCY))
      : 0;
  const soilTrips =
    totalSoilCY > 0
      ? Math.ceil(totalSoilCY / Math.max(0.5, vehicle.mulchCapacityCY))
      : 0;
  const rockTrips =
    totalRockTons > 0
      ? Math.ceil(totalRockTons / Math.max(0.5, vehicle.rockCapacityTons))
      : 0;

  const estimatedHaulTrips = mulchTrips + soilTrips + rockTrips;

  // Crew mobilization round trips (shop <-> job site)
  const baseCrewTrips =
    bid.contractType === "Commercial Maintenance"
      ? maxVisitsPerYear
      : Math.max(1, Math.ceil(estimatedCrewDays));
  const crewRoundTrips =
    baseCrewTrips + Math.max(0, bid.logistics.additionalMobilizationTrips || 0);

  const shopToJobMiles = Math.max(0, bid.logistics.shopToJobMiles || 0);
  const shopToJobMins = Math.max(0, bid.logistics.shopToJobMins || 0);

  // Supplier haul loop distances
  const supplier = bid.logistics.selectedSupplier;
  const yardToJobMiles = supplier?.distanceFromJobMiles ?? shopToJobMiles;
  const yardToJobMins = supplier?.driveTimeFromJobMins ?? shopToJobMins;

  // Crew mobilization miles & drive-time (whole crew rides to/from site)
  const crewMobilizationMiles = crewRoundTrips * (shopToJobMiles * 2);
  const crewMobilizationManHours =
    ((crewRoundTrips * (shopToJobMins * 2)) / 60) * crewSize;

  // Material self-haul extra miles & driver man-hours (1 driver doing yard <-> job round trips)
  const selfHaulMiles = estimatedHaulTrips * (yardToJobMiles * 2);
  const selfHaulDriverHours =
    estimatedHaulTrips > 0
      ? (estimatedHaulTrips * (yardToJobMins * 2 + 20)) / 60 // +20 mins loading/unloading per trip
      : 0;

  const fuelPrice = Math.max(0, settings.fuelPricePerGallon || 3.85);
  const mpg = Math.max(1, vehicle.mpg || 10);

  // Compare Self-Haul vs Supplier Delivery for bulk materials
  const selfHaulFuelCost = (selfHaulMiles / mpg) * fuelPrice;
  const selfHaulWearCost = selfHaulMiles * vehicle.wearTearPerMile;
  const selfHaulLaborCost = selfHaulDriverHours * burdenedHourlyRate;
  const selfHaulTotalCost = selfHaulFuelCost + selfHaulWearCost + selfHaulLaborCost;

  const flatDeliveryFee =
    bid.logistics.deliveryFeeOverride !== undefined &&
    bid.logistics.deliveryFeeOverride !== null
      ? bid.logistics.deliveryFeeOverride
      : supplier?.deliveryFeeFlat ?? 135;
  const supplierDeliveryTotalCost =
    estimatedHaulTrips > 0 ? Math.max(0, flatDeliveryFee) : 0;

  const cheaperHaulOption: "self-haul" | "supplier-delivery" =
    supplierDeliveryTotalCost > 0 && supplierDeliveryTotalCost < selfHaulTotalCost
      ? "supplier-delivery"
      : "self-haul";

  // Active haul mode totals
  const activeHaulMiles =
    bid.logistics.haulMode === "self-haul" ? selfHaulMiles : 0;
  const activeHaulDriverHours =
    bid.logistics.haulMode === "self-haul" ? selfHaulDriverHours : 0;
  const materialDeliveryCost =
    bid.logistics.haulMode === "supplier-delivery"
      ? supplierDeliveryTotalCost
      : 0;

  const totalMilesDriven = crewMobilizationMiles + activeHaulMiles;
  const totalDriveManHours = crewMobilizationManHours + activeHaulDriverHours;
  const totalManHours = totalOnSiteManHours + totalDriveManHours;

  // 5. Direct Costs
  const materialSalesTax = materialSubtotal * ((settings.salesTaxPercent || 0) / 100);
  const totalMaterialCost = materialSubtotal + materialSalesTax + materialDeliveryCost;

  const onSiteLaborCost = totalOnSiteManHours * burdenedHourlyRate;
  const driveTravelLaborCost = totalDriveManHours * burdenedHourlyRate;
  const totalLaborCost = onSiteLaborCost + driveTravelLaborCost;

  const fuelCost = (totalMilesDriven / mpg) * fuelPrice;
  const fleetWearTearCost = totalMilesDriven * vehicle.wearTearPerMile;
  const tollsCost =
    (crewRoundTrips + (bid.logistics.haulMode === "self-haul" ? estimatedHaulTrips : 0)) *
    Math.max(0, bid.logistics.tollsPerTrip || 0);
  const totalFuelAndFleetCost = fuelCost + fleetWearTearCost + tollsCost;

  let ownedEquipmentCost = 0;
  let rentalEquipmentCost = 0;
  for (const eq of bid.equipmentItems) {
    const cost = Math.max(0, eq.hoursOrDays * eq.rate);
    if (eq.type === "Owned") ownedEquipmentCost += cost;
    else rentalEquipmentCost += cost;
  }
  const totalEquipmentCost = ownedEquipmentCost + rentalEquipmentCost;

  const disposalAndSubsCost = bid.otherExpenses.reduce(
    (sum, exp) => sum + Math.max(0, exp.cost || 0),
    0
  );

  const totalDirectCost =
    totalMaterialCost +
    totalLaborCost +
    totalFuelAndFleetCost +
    totalEquipmentCost +
    disposalAndSubsCost;

  // 6. Overhead, Contingency & Pricing Tiers
  const overheadPct =
    bid.overheadOverridePercent !== undefined &&
    bid.overheadOverridePercent !== null
      ? bid.overheadOverridePercent
      : settings.overheadPercent;

  if (
    bid.overheadOverridePercent !== undefined &&
    bid.overheadOverridePercent !== null &&
    bid.overheadOverridePercent < settings.overheadPercent
  ) {
    alerts.push({
      severity: "warning",
      code: "OVERHEAD_OVERRIDE",
      message: `Overhead lowered to ${bid.overheadOverridePercent}% (company standard is ${settings.overheadPercent}%).`,
    });
  }

  const overheadCost = totalDirectCost * (overheadPct / 100);
  const contingencyCost = totalDirectCost * ((settings.contingencyPercent || 0) / 100);
  const breakEvenPrice = totalDirectCost + overheadCost + contingencyCost;

  // Gross Margin based pricing: Price = DirectCost / (1 - GrossMargin%)
  // Ensure price is at least BreakEven / (1 - TargetNetProfit%)
  const minGM = Math.min(0.85, Math.max(0.05, settings.minGrossMarginPercent / 100));
  const targetGM = Math.min(
    0.85,
    Math.max(minGM, settings.targetGrossMarginPercent / 100)
  );
  const targetNet = Math.min(0.6, Math.max(0.02, settings.targetNetProfitPercent / 100));

  const floorByGM = totalDirectCost > 0 ? totalDirectCost / (1 - minGM) : 0;
  const floorPrice = Math.max(breakEvenPrice * 1.05, floorByGM);

  const targetByGM = totalDirectCost > 0 ? totalDirectCost / (1 - targetGM) : 0;
  const targetByNet = breakEvenPrice > 0 ? breakEvenPrice / (1 - targetNet) : 0;
  const recommendedTargetPrice = Math.max(targetByGM, targetByNet);

  const finalBidPrice =
    bid.customTargetPrice && bid.customTargetPrice > 0
      ? bid.customTargetPrice
      : recommendedTargetPrice;

  const contractMonths = Math.max(1, bid.contractMonths || 1);
  const monthlyPrice = finalBidPrice / contractMonths;

  // 7. Profitability & Health KPIs
  const grossProfit = finalBidPrice - totalDirectCost;
  const grossMarginPercent =
    finalBidPrice > 0 ? (grossProfit / finalBidPrice) * 100 : 0;

  const netProfit = finalBidPrice - breakEvenPrice;
  const netMarginPercent =
    finalBidPrice > 0 ? (netProfit / finalBidPrice) * 100 : 0;

  const revenuePerManHour =
    totalManHours > 0 ? finalBidPrice / totalManHours : 0;

  let marginHealth: "healthy" | "caution" | "below-floor" = "healthy";
  if (grossMarginPercent < settings.minGrossMarginPercent || netProfit < 0) {
    marginHealth = "below-floor";
    alerts.push({
      severity: "danger",
      code: "BELOW_FLOOR_MARGIN",
      message: `Gross margin (${grossMarginPercent.toFixed(1)}%) is below company floor (${settings.minGrossMarginPercent}%). Boss approval required.`,
    });
  } else if (grossMarginPercent < settings.targetGrossMarginPercent - 2) {
    marginHealth = "caution";
    alerts.push({
      severity: "warning",
      code: "BELOW_TARGET_MARGIN",
      message: `Gross margin (${grossMarginPercent.toFixed(1)}%) is below company target (${settings.targetGrossMarginPercent}%).`,
    });
  }

  if (estimatedHaulTrips > 0 && !bid.logistics.selectedSupplier) {
    alerts.push({
      severity: "warning",
      code: "NO_SUPPLIER_SELECTED",
      message: `Bid includes bulk rock/mulch (${estimatedHaulTrips} haul trips) but no supply yard is selected yet.`,
    });
  }

  return {
    totalOnSiteManHours: round2(totalOnSiteManHours),
    totalDriveManHours: round2(totalDriveManHours),
    totalManHours: round2(totalManHours),
    estimatedCrewDays: round2(estimatedCrewDays),
    burdenedHourlyRate: round2(burdenedHourlyRate),

    totalMulchCY: round2(totalMulchCY),
    totalRockTons: round2(totalRockTons),
    totalSoilCY: round2(totalSoilCY),
    estimatedHaulTrips,
    crewRoundTrips,
    totalMilesDriven: round2(totalMilesDriven),

    materialSubtotal: round2(materialSubtotal),
    materialSalesTax: round2(materialSalesTax),
    materialDeliveryCost: round2(materialDeliveryCost),
    totalMaterialCost: round2(totalMaterialCost),
    onSiteLaborCost: round2(onSiteLaborCost),
    driveTravelLaborCost: round2(driveTravelLaborCost),
    totalLaborCost: round2(totalLaborCost),
    fuelCost: round2(fuelCost),
    fleetWearTearCost: round2(fleetWearTearCost),
    tollsCost: round2(tollsCost),
    totalFuelAndFleetCost: round2(totalFuelAndFleetCost),
    ownedEquipmentCost: round2(ownedEquipmentCost),
    rentalEquipmentCost: round2(rentalEquipmentCost),
    totalEquipmentCost: round2(totalEquipmentCost),
    disposalAndSubsCost: round2(disposalAndSubsCost),

    totalDirectCost: round2(totalDirectCost),
    overheadCost: round2(overheadCost),
    contingencyCost: round2(contingencyCost),
    breakEvenPrice: round2(breakEvenPrice),
    floorPrice: round2(floorPrice),
    recommendedTargetPrice: round2(recommendedTargetPrice),
    finalBidPrice: round2(finalBidPrice),
    monthlyPrice: round2(monthlyPrice),

    grossProfit: round2(grossProfit),
    grossMarginPercent: round1(grossMarginPercent),
    netProfit: round2(netProfit),
    netMarginPercent: round1(netMarginPercent),
    revenuePerManHour: round2(revenuePerManHour),
    marginHealth,

    selfHaulTotalCost: round2(selfHaulTotalCost),
    supplierDeliveryTotalCost: round2(supplierDeliveryTotalCost),
    cheaperHaulOption,
    alerts,
  };
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function round1(n: number): number {
  return Math.round((n + Number.EPSILON) * 10) / 10;
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount || 0);
}

export function formatCurrencyWhole(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount || 0);
}
