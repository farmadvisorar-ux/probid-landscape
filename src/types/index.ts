export type BidStatus =
  | "Draft"
  | "Pending Boss Review"
  | "Approved"
  | "Revision Requested"
  | "Sent to Client"
  | "Won"
  | "Lost";

export type ContractType =
  | "Annual Commercial Maintenance"
  | "Multi-Year Commercial Contract"
  | "Commercial Enhancement / Install"
  | "Seasonal Cleanup / Snow";

export type PropertyType =
  | "Car Wash"
  | "Hotel / Hospitality"
  | "HOA / Multifamily"
  | "Retail / Shopping Center"
  | "Office Park"
  | "Industrial / Warehouse"
  | "Medical / Campus"
  | "Municipal / Public";

export type SupplierCategory =
  | "Rock & Aggregate"
  | "Mulch & Soil"
  | "Landscape Supply"
  | "Nursery & Plants"
  | "Green Waste Dump";

/**
 * Standardized Set-Price Book item:
 * Ensures every estimator quotes the exact same client rate across the board
 * and targets a consistent subcontractor payout rate.
 */
export interface PriceBookItem {
  id: string;
  name: string;
  category:
    | "Turf Maintenance"
    | "Beds & Mulch"
    | "Rock & Hardscape"
    | "Pruning & Trees"
    | "Irrigation & Seasonal"
    | "Cleanup & Snow";
  unit: string; // e.g. "1,000 sq ft", "Acre", "CY", "Ton", "Shrub", "Flat", "Zone"
  setClientRate: number; // Locked across-the-board client sell price per unit per visit
  targetSubRate: number; // Target subcontractor payout per unit per visit (labor + sub equip)
  defaultMaterialCostPerUnit: number; // Direct material cost if company direct-buys from yard
  isBulkMaterial?: "mulch" | "rock" | "soil" | null;
  defaultVisitsPerYear: number;
  notes?: string;
}

export interface SupplierYard {
  id: string;
  name: string;
  category: SupplierCategory;
  address: string;
  lat: number;
  lng: number;
  phone: string;
  website?: string;
  hours: string;
  weeklyHours?: string[];
  openNow?: boolean | null;
  rating?: number | null;
  source: "google" | "osm" | "preferred";
  isPreferred?: boolean;
  mulchPricePerCY?: number;
  rockPricePerTon?: number;
  soilPricePerCY?: number;
  deliveryFeeFlat?: number;
  // Distances strictly relative to the Commercial Job Site
  distanceFromJobMiles?: number;
  driveTimeFromJobMins?: number;
}

export interface CompanySettings {
  companyName: string;
  companyPhone: string;
  companyEmail: string;
  // Standard Across-the-Board Contract Guardrails
  salesTaxPercent: number;
  overheadAdminPercent: number; // PM, accounting, software, COI/insurance admin % of revenue or cost
  contingencyPercent: number; // % of total direct sub+material cost
  minGrossMarginPercent: number; // floor margin before boss red-flag
  targetGrossMarginPercent: number; // standard target margin across the board
  defaultWasteFactorPercent: number;
  // Account Manager / Site Inspection Travel defaults (no company yard/fleet)
  fuelPricePerGallon: number;
  inspectionVehicleMpg: number;
  irsMileageRate: number; // e.g., $0.70/mi for estimator/PM site visits
  defaultSiteVisitsPerYear: number; // QA inspections by account manager
  priceBook: PriceBookItem[];
}

export interface BidScopeItem {
  id: string;
  priceBookId?: string;
  name: string;
  category: string;
  quantity: number;
  unit: string;
  visitsPerYear: number;
  // Set Price Book vs Override
  standardClientRate: number;
  overrideClientRate?: number | null;
  // Subcontractor Payout (Target vs Actual Sub Bid)
  targetSubRate: number;
  actualSubRate?: number | null;
  // Bulk Material Details
  areaSqFt?: number;
  depthInches?: number;
  wasteFactorPercent?: number;
  bulkMaterialType?: "mulch" | "rock" | "soil" | null;
  directMaterialCostPerUnit: number; // Used when materialSupplyMode === "company-direct"
  notes?: string;
}

export interface BidOtherExpense {
  id: string;
  name: string;
  category:
    | "Disposal / Dump Fee"
    | "Bond / COI / Insurance"
    | "Permits & Fees"
    | "Equipment Rental"
    | "Travel / Lodging / Per Diem"
    | "Other";
  cost: number;
}

export interface BidSubcontractor {
  companyName: string;
  contactName: string;
  phone: string;
  email: string;
  lumpSumQuoteOverride?: number | null; // Optional: if sub gave one flat price for the whole contract
  coiVerified: boolean;
  notes: string;
}

export interface BidSiteLogistics {
  jobLat: number;
  jobLng: number;
  // Material Supply Strategy (no company yard!)
  materialSupplyMode: "sub-supplied" | "company-direct";
  selectedSupplier: SupplierYard | null;
  deliveryFeeFlat: number;
  estimatedDeliveryLoads: number;
  // Site Inspection / Estimator Travel & Gas (Account Manager visits, no crew dispatch)
  siteInspectionVisits: number;
  roundTripInspectionMiles: number;
  tollsAndParkingPerVisit: number;
  gasAllowanceOverride?: number | null;
}

export interface Bid {
  id: string;
  bidNumber: string;
  title: string;
  clientName: string;
  clientContact: string;
  clientEmail: string;
  clientPhone: string;
  propertyName: string;
  propertyType: PropertyType;
  jobAddress: string;
  contractType: ContractType;
  estimatorName: string;
  status: BidStatus;
  createdAt: string;
  updatedAt: string;
  startDate: string;
  endDate: string;
  contractMonths: number; // 12 for annual, 24/36 for multi-year, 1 for one-time
  scopeItems: BidScopeItem[];
  otherExpenses: BidOtherExpense[];
  subcontractor: BidSubcontractor;
  logistics: BidSiteLogistics;
  // Optional contract-level price override (flagged if below set price book!)
  customContractPrice?: number | null;
  notes: string;
  exclusions: string;
  bossNotes?: string;
  bossReviewedAt?: string;
  bossReviewedBy?: string;
}

export interface GuardrailAlert {
  severity: "warning" | "danger";
  code: string;
  message: string;
}

export interface ScopeLineComputed {
  id: string;
  activeClientRate: number;
  activeSubRate: number;
  lineClientTotal: number;
  lineSubCost: number;
  lineDirectMaterialCost: number;
  lineTotalCost: number;
  lineSpreadDollars: number;
  lineMarginPercent: number;
  isClientRateDiscounted: boolean;
  isSubRateOverTarget: boolean;
}

export interface BidFinancialSummary {
  lines: ScopeLineComputed[];

  // Set Price Book Totals (Annual / Contract)
  setPriceBookTotal: number; // What the bid MUST be under across-the-board set pricing
  finalContractPrice: number; // Actual quoted client price (setPriceBookTotal or custom override)
  monthlyBilling: number; // finalContractPrice / contractMonths
  priceVarianceFromBook: number; // finalContractPrice - setPriceBookTotal

  // Bulk Material Summary
  totalMulchCY: number;
  totalRockTons: number;
  totalSoilCY: number;
  totalVisitsPerYear: number;

  // All Direct Expenses (100% Subcontracted Model)
  subcontractorLineTotal: number;
  subcontractorFinalCost: number; // Uses lumpSumQuoteOverride if provided
  directMaterialSubtotal: number;
  directMaterialTax: number;
  materialDeliveryCost: number;
  totalDirectMaterialCost: number;
  inspectionMilesTotal: number;
  inspectionFuelAndMileageCost: number;
  inspectionTollsCost: number;
  totalTravelAndGasCost: number;
  otherExpensesCost: number;

  totalDirectCost: number; // Sub + Direct Materials + Travel/Gas + Other Direct
  overheadAdminCost: number;
  contingencyCost: number;
  totalAllInCost: number; // Break-even

  // Profitability & Spread
  grossProfit: number; // finalContractPrice - totalDirectCost
  grossMarginPercent: number;
  netProfit: number; // finalContractPrice - totalAllInCost
  netMarginPercent: number;
  subPayoutRatioPercent: number; // % of client revenue paid to subcontractors
  marginHealth: "healthy" | "caution" | "below-floor";

  alerts: GuardrailAlert[];
}

export interface DatabaseSchema {
  settings: CompanySettings;
  preferredSuppliers: SupplierYard[];
  bids: Bid[];
}
