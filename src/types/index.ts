export type BidStatus =
  | "Draft"
  | "Pending Boss Review"
  | "Approved"
  | "Revision Requested"
  | "Sent to Client"
  | "Won"
  | "Lost";

export type ContractType =
  | "Commercial Maintenance"
  | "Enhancement / Install"
  | "Seasonal Cleanup"
  | "Snow & Ice";

export type PropertyType =
  | "HOA / Multifamily"
  | "Office Park"
  | "Retail / Shopping Center"
  | "Industrial / Warehouse"
  | "Medical / Campus"
  | "Municipal / Public";

export type SupplierCategory =
  | "Rock & Aggregate"
  | "Mulch & Soil"
  | "Landscape Supply"
  | "Nursery & Plants"
  | "Green Waste Dump";

export interface LaborRole {
  id: string;
  name: string;
  baseHourlyWage: number;
  burdenPercent: number; // payroll tax, workers comp, insurance
  billableRate: number;
}

export interface FleetVehicle {
  id: string;
  name: string;
  mpg: number;
  wearTearPerMile: number; // maintenance, tires, depreciation per mile
  mulchCapacityCY: number; // cubic yards per load
  rockCapacityTons: number; // tons per load
  hourlyRecoveryRate: number;
}

export interface ProductionRateItem {
  id: string;
  name: string;
  category:
    | "Turf Maintenance"
    | "Beds & Mulch"
    | "Rock & Hardscape"
    | "Pruning & Trees"
    | "Irrigation & Seasonal"
    | "Cleanup & Disposal";
  unit: string; // e.g., "1,000 sq ft", "CY", "Ton", "Linear Ft", "Shrub", "Each"
  unitsPerManHour: number; // standardized production rate
  defaultMaterialCostPerUnit: number;
  defaultMaterialUnit: string;
  isBulkMaterial?: "mulch" | "rock" | "soil" | null;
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
  hours: string; // human-readable store hours
  weeklyHours?: string[];
  openNow?: boolean | null;
  rating?: number | null;
  source: "google" | "osm" | "preferred";
  isPreferred?: boolean;
  // Negotiated contractor pricing
  mulchPricePerCY?: number;
  rockPricePerTon?: number;
  soilPricePerCY?: number;
  deliveryFeeFlat?: number;
  // Calculated distances for current bid context
  distanceFromJobMiles?: number;
  driveTimeFromJobMins?: number;
  distanceFromShopMiles?: number;
  driveTimeFromShopMins?: number;
  shopToYardToJobMiles?: number;
  shopToYardToJobMins?: number;
}

export interface CompanySettings {
  companyName: string;
  companyPhone: string;
  companyEmail: string;
  shopAddress: string;
  shopLat: number;
  shopLng: number;
  fuelPricePerGallon: number;
  salesTaxPercent: number;
  overheadPercent: number; // % of direct cost
  contingencyPercent: number; // % of direct cost
  materialMarkupPercent: number;
  rentalMarkupPercent: number;
  subcontractorMarkupPercent: number;
  minGrossMarginPercent: number; // guardrail floor
  targetGrossMarginPercent: number; // target healthy margin
  targetNetProfitPercent: number;
  defaultWasteFactorPercent: number; // material compaction/waste
  billingMonthsPerYear: number; // usually 12 for commercial equal billing
  laborRoles: LaborRole[];
  fleetVehicles: FleetVehicle[];
  productionRates: ProductionRateItem[];
}

export interface BidScopeItem {
  id: string;
  productionRateId?: string;
  name: string;
  category: string;
  quantity: number;
  unit: string;
  // For area/depth material calculators
  areaSqFt?: number;
  depthInches?: number;
  wasteFactorPercent?: number;
  bulkMaterialType?: "mulch" | "rock" | "soil" | null;
  // Production rate & labor
  standardUnitsPerManHour: number;
  overrideUnitsPerManHour?: number | null;
  visitsPerYear: number; // 1 for one-time enhancement, e.g. 32 for weekly mowing
  // Materials
  materialCostPerUnit: number;
  materialQuantity?: number; // defaults to quantity if omitted
  notes?: string;
}

export interface BidEquipmentItem {
  id: string;
  name: string;
  type: "Owned" | "Rental";
  hoursOrDays: number;
  unit: "Hours" | "Days";
  rate: number;
}

export interface BidOtherExpense {
  id: string;
  name: string;
  category: "Disposal / Dump" | "Subcontractor" | "Permit / Tolls" | "Other";
  cost: number;
}

export interface BidLogistics {
  jobLat: number;
  jobLng: number;
  shopToJobMiles: number;
  shopToJobMins: number;
  selectedVehicleId: string;
  crewSize: number;
  primaryLaborRoleId: string;
  haulMode: "self-haul" | "supplier-delivery";
  selectedSupplier: SupplierYard | null;
  deliveryFeeOverride?: number | null;
  tollsPerTrip: number;
  additionalMobilizationTrips: number; // extra crew trips (e.g. multi-day job or recurring visits)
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
  contractMonths: number; // 1 for one-time, 12 for annual
  scopeItems: BidScopeItem[];
  equipmentItems: BidEquipmentItem[];
  otherExpenses: BidOtherExpense[];
  logistics: BidLogistics;
  // Pricing overrides
  customTargetPrice?: number | null;
  overheadOverridePercent?: number | null;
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

export interface BidFinancialSummary {
  // Hours & Crew
  totalOnSiteManHours: number;
  totalDriveManHours: number;
  totalManHours: number;
  estimatedCrewDays: number;
  burdenedHourlyRate: number;

  // Bulk Material & Haul Math
  totalMulchCY: number;
  totalRockTons: number;
  totalSoilCY: number;
  estimatedHaulTrips: number;
  crewRoundTrips: number;
  totalMilesDriven: number;

  // Direct Costs
  materialSubtotal: number;
  materialSalesTax: number;
  materialDeliveryCost: number;
  totalMaterialCost: number;
  onSiteLaborCost: number;
  driveTravelLaborCost: number;
  totalLaborCost: number;
  fuelCost: number;
  fleetWearTearCost: number;
  tollsCost: number;
  totalFuelAndFleetCost: number;
  ownedEquipmentCost: number;
  rentalEquipmentCost: number;
  totalEquipmentCost: number;
  disposalAndSubsCost: number;

  // Totals
  totalDirectCost: number;
  overheadCost: number;
  contingencyCost: number;
  breakEvenPrice: number;
  floorPrice: number;
  recommendedTargetPrice: number;
  finalBidPrice: number;
  monthlyPrice: number; // finalBidPrice / contractMonths

  // Profitability & KPIs
  grossProfit: number;
  grossMarginPercent: number;
  netProfit: number;
  netMarginPercent: number;
  revenuePerManHour: number;
  marginHealth: "healthy" | "caution" | "below-floor";

  // Self-Haul vs Delivery Comparison
  selfHaulTotalCost: number;
  supplierDeliveryTotalCost: number;
  cheaperHaulOption: "self-haul" | "supplier-delivery";

  // Guardrails
  alerts: GuardrailAlert[];
}

export interface DatabaseSchema {
  settings: CompanySettings;
  preferredSuppliers: SupplierYard[];
  bids: Bid[];
}
