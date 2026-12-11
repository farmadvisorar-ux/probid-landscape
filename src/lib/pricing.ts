import {
  Bid,
  BidFinancialSummary,
  CompanySettings,
  GuardrailAlert,
  ScopeLineComputed,
} from "@/types";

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

export function calculateRockTons(
  areaSqFt: number,
  depthInches: number,
  wasteFactorPercent = 10,
  tonsPerCY = 1.4
): number {
  const cy = calculateCubicYards(areaSqFt, depthInches, wasteFactorPercent);
  return Math.round(cy * tonsPerCY * 100) / 100;
}

export function estimateRoadDistanceMiles(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 3958.8;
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
  return Math.round(R * c * 1.28 * 10) / 10;
}

export function estimateDriveMinutes(miles: number, avgMph = 32): number {
  if (miles <= 0) return 0;
  return Math.max(4, Math.round((miles / avgMph) * 60));
}

/**
 * Subcontracted Commercial Contract Financial Engine (No Company Yard).
 *
 * - Client Price is driven by the standardized Set-Price Book across the board.
 * - Field work is 100% subcontracted (Target Sub Rate or Actual Sub Quote).
 * - Materials can be Sub-Supplied (bundled in sub rate) OR Company Direct-Buy from
 *   the nearest Rock/Mulch Yard (with yard pricing, sales tax, and delivery fee).
 * - Travel/Gas covers Account Manager / QA site inspections, tolls, and per-diem.
 */
export function calculateBidFinancials(
  bid: Bid,
  settings: CompanySettings
): BidFinancialSummary {
  const alerts: GuardrailAlert[] = [];
  const isDirectBuy = bid.logistics.materialSupplyMode === "company-direct";

  let setPriceBookTotal = 0;
  let clientLineTotal = 0;
  let subcontractorLineTotal = 0;
  let directMaterialSubtotal = 0;
  let totalMulchCY = 0;
  let totalRockTons = 0;
  let totalSoilCY = 0;
  let maxVisitsPerYear = 1;

  const lines: ScopeLineComputed[] = [];

  for (const item of bid.scopeItems) {
    const visits = Math.max(1, item.visitsPerYear || 1);
    if (visits > maxVisitsPerYear) maxVisitsPerYear = visits;
    const qty = Math.max(0, item.quantity || 0);

    const standardClientTotal = qty * (item.standardClientRate || 0) * visits;
    setPriceBookTotal += standardClientTotal;

    const activeClientRate =
      item.overrideClientRate !== undefined &&
      item.overrideClientRate !== null &&
      item.overrideClientRate >= 0
        ? item.overrideClientRate
        : item.standardClientRate;

    const activeSubRate =
      item.actualSubRate !== undefined &&
      item.actualSubRate !== null &&
      item.actualSubRate >= 0
        ? item.actualSubRate
        : item.targetSubRate;

    const lineClientTotal = qty * activeClientRate * visits;
    const lineSubCost = qty * activeSubRate * visits;
    const lineDirectMaterialCost = isDirectBuy
      ? qty * Math.max(0, item.directMaterialCostPerUnit || 0) * visits
      : 0;
    const lineTotalCost = lineSubCost + lineDirectMaterialCost;
    const lineSpreadDollars = lineClientTotal - lineTotalCost;
    const lineMarginPercent =
      lineClientTotal > 0 ? (lineSpreadDollars / lineClientTotal) * 100 : 0;

    clientLineTotal += lineClientTotal;
    subcontractorLineTotal += lineSubCost;
    directMaterialSubtotal += lineDirectMaterialCost;

    const totalVolume = qty * visits;
    if (item.bulkMaterialType === "mulch") totalMulchCY += totalVolume;
    if (item.bulkMaterialType === "rock") totalRockTons += totalVolume;
    if (item.bulkMaterialType === "soil") totalSoilCY += totalVolume;

    const isClientRateDiscounted =
      activeClientRate < item.standardClientRate - 0.005;
    const isSubRateOverTarget = activeSubRate > item.targetSubRate + 0.005;

    if (isClientRateDiscounted) {
      alerts.push({
        severity: "warning",
        code: "SET_PRICE_DISCOUNTED",
        message: `"${item.name}" client rate ($${activeClientRate}/${item.unit}) is discounted below the company Set-Price Book ($${item.standardClientRate}/${item.unit}).`,
      });
    }

    if (isSubRateOverTarget) {
      alerts.push({
        severity: "warning",
        code: "SUB_OVER_TARGET",
        message: `"${item.name}" subcontractor payout ($${activeSubRate}/${item.unit}) exceeds target sub rate ($${item.targetSubRate}/${item.unit}).`,
      });
    }

    lines.push({
      id: item.id,
      activeClientRate: round2(activeClientRate),
      activeSubRate: round2(activeSubRate),
      lineClientTotal: round2(lineClientTotal),
      lineSubCost: round2(lineSubCost),
      lineDirectMaterialCost: round2(lineDirectMaterialCost),
      lineTotalCost: round2(lineTotalCost),
      lineSpreadDollars: round2(lineSpreadDollars),
      lineMarginPercent: round1(lineMarginPercent),
      isClientRateDiscounted,
      isSubRateOverTarget,
    });
  }

  // Final Contract Price (Set-Price Book line total unless custom override)
  const finalContractPrice =
    bid.customContractPrice !== undefined &&
    bid.customContractPrice !== null &&
    bid.customContractPrice > 0
      ? bid.customContractPrice
      : clientLineTotal;

  const priceVarianceFromBook = finalContractPrice - setPriceBookTotal;
  if (priceVarianceFromBook < -1) {
    alerts.push({
      severity: "danger",
      code: "CONTRACT_BELOW_PRICE_BOOK",
      message: `Quoted price (${formatCurrencyWhole(
        finalContractPrice
      )}) is ${formatCurrencyWhole(
        Math.abs(priceVarianceFromBook)
      )} below the across-the-board Set-Price Book (${formatCurrencyWhole(
        setPriceBookTotal
      )}).`,
    });
  }

  const contractMonths = Math.max(1, bid.contractMonths || 1);
  const monthlyBilling = finalContractPrice / contractMonths;

  // Subcontractor Final Cost (Lump-sum override or sum of sub line payouts)
  const subcontractorFinalCost =
    bid.subcontractor.lumpSumQuoteOverride !== undefined &&
    bid.subcontractor.lumpSumQuoteOverride !== null &&
    bid.subcontractor.lumpSumQuoteOverride > 0
      ? bid.subcontractor.lumpSumQuoteOverride
      : subcontractorLineTotal;

  if (
    bid.subcontractor.lumpSumQuoteOverride &&
    bid.subcontractor.lumpSumQuoteOverride > subcontractorLineTotal * 1.05
  ) {
    alerts.push({
      severity: "warning",
      code: "SUB_LUMP_SUM_HIGH",
      message: `Subcontractor lump-sum quote (${formatCurrencyWhole(
        bid.subcontractor.lumpSumQuoteOverride
      )}) is above target sub budget (${formatCurrencyWhole(
        subcontractorLineTotal
      )}).`,
    });
  }

  // Direct Material Tax & Delivery (when company direct-buys from local rock/mulch yard)
  const directMaterialTax = isDirectBuy
    ? directMaterialSubtotal * ((settings.salesTaxPercent || 0) / 100)
    : 0;

  const hasBulkMaterials =
    totalMulchCY > 0 || totalRockTons > 0 || totalSoilCY > 0;
  const loads = Math.max(1, bid.logistics.estimatedDeliveryLoads || 1);
  const materialDeliveryCost =
    isDirectBuy && hasBulkMaterials
      ? Math.max(0, bid.logistics.deliveryFeeFlat || 0) * loads
      : 0;

  const totalDirectMaterialCost =
    directMaterialSubtotal + directMaterialTax + materialDeliveryCost;

  if (hasBulkMaterials && !bid.logistics.selectedSupplier) {
    alerts.push({
      severity: "warning",
      code: "NO_SUPPLIER_SELECTED",
      message:
        "Contract includes bulk rock/mulch — select the closest supply yard to lock in phone, hours & pricing.",
    });
  }

  // Account Manager / QA Site Inspection Travel & Gas (No company shop/crew dispatch)
  const visits = Math.max(0, bid.logistics.siteInspectionVisits || 0);
  const rtMiles = Math.max(0, bid.logistics.roundTripInspectionMiles || 0);
  const inspectionMilesTotal = visits * rtMiles;
  const calculatedTravelCost =
    inspectionMilesTotal * (settings.irsMileageRate || 0.7);
  const inspectionFuelAndMileageCost =
    bid.logistics.gasAllowanceOverride !== undefined &&
    bid.logistics.gasAllowanceOverride !== null &&
    bid.logistics.gasAllowanceOverride >= 0
      ? bid.logistics.gasAllowanceOverride
      : calculatedTravelCost;
  const inspectionTollsCost =
    visits * Math.max(0, bid.logistics.tollsAndParkingPerVisit || 0);
  const totalTravelAndGasCost =
    inspectionFuelAndMileageCost + inspectionTollsCost;

  // Other Direct Contract Expenses (Dump fees, COI/Bond, Permits, Rentals)
  const otherExpensesCost = bid.otherExpenses.reduce(
    (sum, e) => sum + Math.max(0, e.cost || 0),
    0
  );

  // Totals
  const totalDirectCost =
    subcontractorFinalCost +
    totalDirectMaterialCost +
    totalTravelAndGasCost +
    otherExpensesCost;

  const overheadAdminCost =
    finalContractPrice * ((settings.overheadAdminPercent || 0) / 100);
  const contingencyCost =
    totalDirectCost * ((settings.contingencyPercent || 0) / 100);
  const totalAllInCost = totalDirectCost + overheadAdminCost + contingencyCost;

  const grossProfit = finalContractPrice - totalDirectCost;
  const grossMarginPercent =
    finalContractPrice > 0 ? (grossProfit / finalContractPrice) * 100 : 0;

  const netProfit = finalContractPrice - totalAllInCost;
  const netMarginPercent =
    finalContractPrice > 0 ? (netProfit / finalContractPrice) * 100 : 0;

  const subPayoutRatioPercent =
    finalContractPrice > 0
      ? (subcontractorFinalCost / finalContractPrice) * 100
      : 0;

  let marginHealth: "healthy" | "caution" | "below-floor" = "healthy";
  if (grossMarginPercent < settings.minGrossMarginPercent || netProfit < 0) {
    marginHealth = "below-floor";
    alerts.push({
      severity: "danger",
      code: "BELOW_FLOOR_MARGIN",
      message: `Contract gross margin (${grossMarginPercent.toFixed(
        1
      )}%) is below company floor (${settings.minGrossMarginPercent}%). Boss approval required.`,
    });
  } else if (grossMarginPercent < settings.targetGrossMarginPercent - 2) {
    marginHealth = "caution";
    alerts.push({
      severity: "warning",
      code: "BELOW_TARGET_MARGIN",
      message: `Contract gross margin (${grossMarginPercent.toFixed(
        1
      )}%) is slightly under company target (${settings.targetGrossMarginPercent}%).`,
    });
  }

  return {
    lines,
    setPriceBookTotal: round2(setPriceBookTotal),
    finalContractPrice: round2(finalContractPrice),
    monthlyBilling: round2(monthlyBilling),
    priceVarianceFromBook: round2(priceVarianceFromBook),

    totalMulchCY: round2(totalMulchCY),
    totalRockTons: round2(totalRockTons),
    totalSoilCY: round2(totalSoilCY),
    totalVisitsPerYear: maxVisitsPerYear,

    subcontractorLineTotal: round2(subcontractorLineTotal),
    subcontractorFinalCost: round2(subcontractorFinalCost),
    directMaterialSubtotal: round2(directMaterialSubtotal),
    directMaterialTax: round2(directMaterialTax),
    materialDeliveryCost: round2(materialDeliveryCost),
    totalDirectMaterialCost: round2(totalDirectMaterialCost),
    inspectionMilesTotal: round2(inspectionMilesTotal),
    inspectionFuelAndMileageCost: round2(inspectionFuelAndMileageCost),
    inspectionTollsCost: round2(inspectionTollsCost),
    totalTravelAndGasCost: round2(totalTravelAndGasCost),
    otherExpensesCost: round2(otherExpensesCost),

    totalDirectCost: round2(totalDirectCost),
    overheadAdminCost: round2(overheadAdminCost),
    contingencyCost: round2(contingencyCost),
    totalAllInCost: round2(totalAllInCost),

    grossProfit: round2(grossProfit),
    grossMarginPercent: round1(grossMarginPercent),
    netProfit: round2(netProfit),
    netMarginPercent: round1(netMarginPercent),
    subPayoutRatioPercent: round1(subPayoutRatioPercent),
    marginHealth,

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
