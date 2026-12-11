"use client";

import { use, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Calculator,
  CheckCircle2,
  FileCheck2,
  FileText,
  Fuel,
  MapPin,
  Plus,
  Save,
  Send,
  Trash2,
  Truck,
  Wrench,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { SupplierFinderPanel } from "@/components/SupplierFinderPanel";
import {
  calculateBidFinancials,
  calculateCubicYards,
  calculateRockTons,
  formatCurrency,
  formatCurrencyWhole,
  getScopeItemManHours,
  getScopeItemMaterialCost,
} from "@/lib/pricing";
import {
  Bid,
  BidScopeItem,
  CompanySettings,
  ContractType,
  PropertyType,
  SupplierYard,
} from "@/types";

type TabId = "details" | "scope" | "logistics" | "pricing";

export default function BidBuilderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [bid, setBid] = useState<Bid | null>(null);
  const [settings, setSettings] = useState<CompanySettings | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>("scope");
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");
  const [geocoding, setGeocoding] = useState(false);
  const [selectedProdRateId, setSelectedProdRateId] = useState("");

  // Quick Bulk Material Calculator state
  const [calcType, setCalcType] = useState<"mulch" | "rock" | "soil">("mulch");
  const [calcSqFt, setCalcSqFt] = useState(2500);
  const [calcDepth, setCalcDepth] = useState(3);
  const [calcWaste, setCalcWaste] = useState(10);

  useEffect(() => {
    fetch(`/api/bids/${id}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.bid) setBid(d.bid);
        if (d.settings) {
          setSettings(d.settings);
          setCalcWaste(d.settings.defaultWasteFactorPercent || 10);
          if (d.settings.productionRates?.[0]) {
            setSelectedProdRateId(d.settings.productionRates[0].id);
          }
        }
      });
  }, [id]);

  const fin = useMemo(() => {
    if (!bid || !settings) return null;
    return calculateBidFinancials(bid, settings);
  }, [bid, settings]);

  async function saveBid(override?: Partial<Bid>, message = "Saved!") {
    if (!bid) return;
    setSaving(true);
    try {
      const payload = override ? { ...bid, ...override } : bid;
      const res = await fetch(`/api/bids/${bid.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data.bid) setBid(data.bid);
      setSavedMsg(message);
      setTimeout(() => setSavedMsg(""), 2500);
    } finally {
      setSaving(false);
    }
  }

  async function handleGeocodeJob() {
    if (!bid || !settings || !bid.jobAddress.trim()) return;
    setGeocoding(true);
    try {
      const res = await fetch("/api/geocode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          address: bid.jobAddress,
          fromLat: settings.shopLat,
          fromLng: settings.shopLng,
        }),
      });
      if (res.ok) {
        const geo = await res.json();
        setBid({
          ...bid,
          logistics: {
            ...bid.logistics,
            jobLat: geo.lat,
            jobLng: geo.lng,
            shopToJobMiles: geo.milesFromShop,
            shopToJobMins: geo.minutesFromShop,
          },
        });
      }
    } finally {
      setGeocoding(false);
    }
  }

  function addScopeFromLibrary() {
    if (!bid || !settings) return;
    const pr = settings.productionRates.find((p) => p.id === selectedProdRateId);
    if (!pr) return;

    const newItem: BidScopeItem = {
      id: `sc-${Date.now()}`,
      productionRateId: pr.id,
      name: pr.name,
      category: pr.category,
      quantity: pr.isBulkMaterial ? 10 : 25,
      unit: pr.unit,
      bulkMaterialType: pr.isBulkMaterial || null,
      standardUnitsPerManHour: pr.unitsPerManHour,
      visitsPerYear: bid.contractType === "Commercial Maintenance" ? 32 : 1,
      materialCostPerUnit: pr.defaultMaterialCostPerUnit,
    };
    setBid({ ...bid, scopeItems: [...bid.scopeItems, newItem] });
  }

  function addBulkCalculatedItem() {
    if (!bid || !settings) return;
    const qty =
      calcType === "rock"
        ? calculateRockTons(calcSqFt, calcDepth, calcWaste)
        : calculateCubicYards(calcSqFt, calcDepth, calcWaste);

    const matchingRate = settings.productionRates.find(
      (p) => p.isBulkMaterial === calcType
    );
    const sup = bid.logistics.selectedSupplier;
    const matCost =
      calcType === "mulch"
        ? sup?.mulchPricePerCY ?? matchingRate?.defaultMaterialCostPerUnit ?? 38
        : calcType === "rock"
        ? sup?.rockPricePerTon ?? matchingRate?.defaultMaterialCostPerUnit ?? 78
        : sup?.soilPricePerCY ?? matchingRate?.defaultMaterialCostPerUnit ?? 44;

    const newItem: BidScopeItem = {
      id: `sc-${Date.now()}`,
      productionRateId: matchingRate?.id,
      name:
        calcType === "mulch"
          ? `Hardwood Mulch Install (${calcSqFt.toLocaleString()} sq ft @ ${calcDepth}")`
          : calcType === "rock"
          ? `Commercial River Rock / Gravel (${calcSqFt.toLocaleString()} sq ft @ ${calcDepth}")`
          : `Screened Topsoil / Bed Mix (${calcSqFt.toLocaleString()} sq ft @ ${calcDepth}")`,
      category: calcType === "rock" ? "Rock & Hardscape" : "Beds & Mulch",
      quantity: qty,
      unit: calcType === "rock" ? "Ton" : "CY",
      areaSqFt: calcSqFt,
      depthInches: calcDepth,
      wasteFactorPercent: calcWaste,
      bulkMaterialType: calcType,
      standardUnitsPerManHour: matchingRate?.unitsPerManHour ?? 1.1,
      visitsPerYear: 1,
      materialCostPerUnit: matCost,
    };
    setBid({ ...bid, scopeItems: [...bid.scopeItems, newItem] });
  }

  function handleSelectSupplier(yard: SupplierYard) {
    if (!bid) return;
    // Also update bulk material unit costs if supplier has preferred pricing
    const updatedScope = bid.scopeItems.map((item) => {
      if (item.bulkMaterialType === "mulch" && yard.mulchPricePerCY) {
        return { ...item, materialCostPerUnit: yard.mulchPricePerCY };
      }
      if (item.bulkMaterialType === "rock" && yard.rockPricePerTon) {
        return { ...item, materialCostPerUnit: yard.rockPricePerTon };
      }
      if (item.bulkMaterialType === "soil" && yard.soilPricePerCY) {
        return { ...item, materialCostPerUnit: yard.soilPricePerCY };
      }
      return item;
    });

    setBid({
      ...bid,
      scopeItems: updatedScope,
      logistics: {
        ...bid.logistics,
        selectedSupplier: yard,
      },
    });
  }

  if (!bid || !settings || !fin) {
    return (
      <AppShell>
        <div className="max-w-7xl mx-auto p-8 text-slate-500">
          Loading commercial bid workspace...
        </div>
      </AppShell>
    );
  }

  const tabs: { id: TabId; label: string; badge?: string }[] = [
    { id: "details", label: "1. Property & Contract" },
    { id: "scope", label: "2. Scope & Calculators", badge: `${bid.scopeItems.length}` },
    {
      id: "logistics",
      label: "3. Rock/Mulch Yards & Fuel",
      badge: fin.estimatedHaulTrips > 0 ? `${fin.estimatedHaulTrips} trips` : undefined,
    },
    {
      id: "pricing",
      label: "4. Equipment, Overhead & Pricing",
      badge: `${fin.grossMarginPercent.toFixed(0)}% GM`,
    },
  ];

  return (
    <AppShell>
      {/* Sticky Financial Summary Bar */}
      <div className="bg-white border-b border-slate-200 sticky top-16 z-30 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/"
              className="p-2 rounded-lg hover:bg-slate-100 text-slate-600 shrink-0"
              title="Back to Pipeline"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded font-semibold text-slate-700">
                  {bid.bidNumber}
                </span>
                <h1 className="font-bold text-slate-900 truncate text-base">
                  {bid.title}
                </h1>
              </div>
              <div className="text-xs text-slate-500 truncate">
                {bid.propertyName || bid.clientName || "Commercial Property"} ·{" "}
                {bid.contractType}
              </div>
            </div>
          </div>

          {/* Live Numbers */}
          <div className="flex flex-wrap items-center gap-3 sm:gap-5 tabular-nums">
            <div>
              <div className="text-[10px] uppercase font-semibold text-slate-500">
                Direct Cost
              </div>
              <div className="text-sm font-bold text-slate-800">
                {formatCurrencyWhole(fin.totalDirectCost)}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase font-semibold text-slate-500">
                Bid Price
              </div>
              <div className="text-base font-extrabold text-brand-800">
                {formatCurrencyWhole(fin.finalBidPrice)}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase font-semibold text-slate-500">
                Gross Margin
              </div>
              <div
                className={`text-sm font-bold ${
                  fin.marginHealth === "healthy"
                    ? "text-emerald-700"
                    : fin.marginHealth === "caution"
                    ? "text-amber-700"
                    : "text-rose-700"
                }`}
              >
                {fin.grossMarginPercent.toFixed(1)}%
              </div>
            </div>

            <div className="flex items-center gap-1.5 ml-auto lg:ml-2">
              <button
                onClick={() => saveBid()}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
              >
                {savedMsg ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    {savedMsg}
                  </>
                ) : (
                  <>
                    <Save className="w-3.5 h-3.5" />
                    {saving ? "Saving..." : "Save"}
                  </>
                )}
              </button>

              <Link
                href={`/bids/${bid.id}/boss-report`}
                onClick={() => saveBid(undefined, "Saved")}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-brand-700 hover:bg-brand-800 text-white text-xs font-semibold"
              >
                <FileCheck2 className="w-3.5 h-3.5" />
                1-Page Boss Report
              </Link>

              <Link
                href={`/bids/${bid.id}/proposal`}
                className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold"
              >
                <FileText className="w-3.5 h-3.5" />
                Client PDF
              </Link>
            </div>
          </div>
        </div>

        {/* Section Tabs */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex gap-1 overflow-x-auto border-t border-slate-100">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`px-4 py-2.5 text-xs sm:text-sm font-semibold border-b-2 whitespace-nowrap flex items-center gap-2 transition-colors ${
                activeTab === t.id
                  ? "border-brand-700 text-brand-800"
                  : "border-transparent text-slate-600 hover:text-slate-900"
              }`}
            >
              <span>{t.label}</span>
              {t.badge && (
                <span className="px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px]">
                  {t.badge}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Guardrail Banner if Alerts */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-5">
        {fin.alerts.length > 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-900">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              Pricing Guide Guardrail Alerts ({fin.alerts.length})
            </div>
            <ul className="text-xs text-amber-900 list-disc pl-5 space-y-0.5">
              {fin.alerts.map((a, idx) => (
                <li key={idx}>{a.message}</li>
              ))}
            </ul>
          </div>
        )}

        {/* TAB 1: PROPERTY & CONTRACT DETAILS */}
        {activeTab === "details" && (
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-5">
            <h2 className="font-bold text-lg text-slate-900">
              Commercial Property &amp; Contract Details
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
              <div className="lg:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Bid / Project Title
                </label>
                <input
                  value={bid.title}
                  onChange={(e) => setBid({ ...bid, title: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Estimator Name
                </label>
                <input
                  value={bid.estimatorName}
                  onChange={(e) =>
                    setBid({ ...bid, estimatorName: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Client / Management Company
                </label>
                <input
                  value={bid.clientName}
                  onChange={(e) =>
                    setBid({ ...bid, clientName: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Commercial Property Name
                </label>
                <input
                  value={bid.propertyName}
                  onChange={(e) =>
                    setBid({ ...bid, propertyName: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Property Type
                </label>
                <select
                  value={bid.propertyType}
                  onChange={(e) =>
                    setBid({
                      ...bid,
                      propertyType: e.target.value as PropertyType,
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                >
                  {[
                    "HOA / Multifamily",
                    "Office Park",
                    "Retail / Shopping Center",
                    "Industrial / Warehouse",
                    "Medical / Campus",
                    "Municipal / Public",
                  ].map((pt) => (
                    <option key={pt} value={pt}>
                      {pt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Contract Type
                </label>
                <select
                  value={bid.contractType}
                  onChange={(e) => {
                    const ct = e.target.value as ContractType;
                    setBid({
                      ...bid,
                      contractType: ct,
                      contractMonths: ct === "Commercial Maintenance" ? 12 : 1,
                    });
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                >
                  {[
                    "Commercial Maintenance",
                    "Enhancement / Install",
                    "Seasonal Cleanup",
                    "Snow & Ice",
                  ].map((ct) => (
                    <option key={ct} value={ct}>
                      {ct}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Billing Term (Months)
                </label>
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={bid.contractMonths}
                  onChange={(e) =>
                    setBid({
                      ...bid,
                      contractMonths: Math.max(1, parseInt(e.target.value) || 1),
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Client Contact &amp; Phone
                </label>
                <input
                  value={bid.clientContact}
                  placeholder="Property Manager Name"
                  onChange={(e) =>
                    setBid({ ...bid, clientContact: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div className="lg:col-span-3">
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Commercial Job Site Address (auto-calculates road miles &amp; drive
                  time from Shop)
                </label>
                <div className="flex gap-2">
                  <input
                    value={bid.jobAddress}
                    onChange={(e) =>
                      setBid({ ...bid, jobAddress: e.target.value })
                    }
                    className="flex-1 px-3 py-2 border border-slate-300 rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={handleGeocodeJob}
                    disabled={geocoding}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand-700 hover:bg-brand-800 text-white text-xs font-semibold"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    {geocoding ? "Calculating..." : "Calculate Distance from Shop"}
                  </button>
                </div>
                <div className="text-xs text-slate-500 mt-1.5 flex flex-wrap gap-4">
                  <span>
                    Shop → Site:{" "}
                    <strong>
                      {bid.logistics.shopToJobMiles} mi (~{bid.logistics.shopToJobMins}{" "}
                      min)
                    </strong>
                  </span>
                  <span className="font-mono text-[11px]">
                    GPS: {bid.logistics.jobLat.toFixed(4)},{" "}
                    {bid.logistics.jobLng.toFixed(4)}
                  </span>
                </div>
              </div>

              <div className="lg:col-span-3 grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Internal Job Notes (shown on Boss 1-Pager)
                  </label>
                  <textarea
                    rows={3}
                    value={bid.notes}
                    onChange={(e) => setBid({ ...bid, notes: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Contract Exclusions (shown on Client Proposal)
                  </label>
                  <textarea
                    rows={3}
                    value={bid.exclusions}
                    onChange={(e) =>
                      setBid({ ...bid, exclusions: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: SCOPE & MATERIAL CALCULATORS */}
        {activeTab === "scope" && (
          <div className="space-y-5">
            {/* Instant Mulch / Rock / Soil Volume Calculator */}
            <div className="bg-brand-950 text-white rounded-xl p-5 shadow-sm">
              <div className="flex items-center gap-2 font-bold text-sm mb-3">
                <Calculator className="w-4 h-4 text-brand-200" />
                Bulk Mulch, River Rock &amp; Soil Calculator (Auto-Adds to Scope &amp;
                Haul Trips)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 items-end text-sm">
                <div>
                  <label className="block text-[11px] text-brand-200 mb-1">
                    Material
                  </label>
                  <select
                    value={calcType}
                    onChange={(e) =>
                      setCalcType(e.target.value as "mulch" | "rock" | "soil")
                    }
                    className="w-full px-2.5 py-2 rounded-lg bg-brand-900 border border-brand-700 text-white text-xs"
                  >
                    <option value="mulch">Mulch (CY)</option>
                    <option value="rock">Rock / Gravel (Tons)</option>
                    <option value="soil">Topsoil (CY)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-brand-200 mb-1">
                    Bed Area (Sq Ft)
                  </label>
                  <input
                    type="number"
                    value={calcSqFt}
                    onChange={(e) => setCalcSqFt(parseFloat(e.target.value) || 0)}
                    className="w-full px-2.5 py-2 rounded-lg bg-brand-900 border border-brand-700 text-white tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-brand-200 mb-1">
                    Depth (Inches)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={calcDepth}
                    onChange={(e) => setCalcDepth(parseFloat(e.target.value) || 0)}
                    className="w-full px-2.5 py-2 rounded-lg bg-brand-900 border border-brand-700 text-white tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-brand-200 mb-1">
                    Waste/Compact %
                  </label>
                  <input
                    type="number"
                    value={calcWaste}
                    onChange={(e) => setCalcWaste(parseFloat(e.target.value) || 0)}
                    className="w-full px-2.5 py-2 rounded-lg bg-brand-900 border border-brand-700 text-white tabular-nums"
                  />
                </div>
                <div className="bg-brand-900/80 border border-brand-700 rounded-lg px-3 py-2">
                  <div className="text-[10px] uppercase text-brand-200">
                    Calculated Qty
                  </div>
                  <div className="font-bold text-base tabular-nums">
                    {calcType === "rock"
                      ? `${calculateRockTons(calcSqFt, calcDepth, calcWaste)} Tons`
                      : `${calculateCubicYards(calcSqFt, calcDepth, calcWaste)} CY`}
                  </div>
                </div>
                <div>
                  <button
                    type="button"
                    onClick={addBulkCalculatedItem}
                    className="w-full bg-brand-500 hover:bg-brand-600 text-white font-semibold py-2.5 px-3 rounded-lg text-xs inline-flex items-center justify-center gap-1"
                  >
                    <Plus className="w-4 h-4" /> Add to Bid
                  </button>
                </div>
              </div>
            </div>

            {/* Add from Standardized Production Rate Library */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2 className="font-bold text-slate-900">
                  Scope of Work Line Items (Standardized Production Rates)
                </h2>
                <div className="flex gap-2">
                  <select
                    value={selectedProdRateId}
                    onChange={(e) => setSelectedProdRateId(e.target.value)}
                    className="px-3 py-2 border border-slate-300 rounded-lg text-xs font-medium bg-white max-w-xs"
                  >
                    {settings.productionRates.map((pr) => (
                      <option key={pr.id} value={pr.id}>
                        {pr.name} ({pr.unitsPerManHour} {pr.unit}/hr)
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={addScopeFromLibrary}
                    className="inline-flex items-center gap-1 px-3.5 py-2 bg-brand-700 hover:bg-brand-800 text-white rounded-lg text-xs font-semibold shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Service
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left border-collapse">
                  <thead>
                    <tr className="text-[11px] uppercase text-slate-500 border-b border-slate-200 bg-slate-50">
                      <th className="py-2.5 px-3">Service / Task</th>
                      <th className="py-2.5 px-2">Qty</th>
                      <th className="py-2.5 px-2">Unit</th>
                      <th className="py-2.5 px-2">Visits/Yr</th>
                      <th className="py-2.5 px-2">Prod. Rate (U/Hr)</th>
                      <th className="py-2.5 px-2">Mat. $/Unit</th>
                      <th className="py-2.5 px-2 text-right">Man-Hrs</th>
                      <th className="py-2.5 px-2 text-right">Mat. Cost</th>
                      <th className="py-2.5 px-2"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {bid.scopeItems.map((item, idx) => {
                      const hrs = getScopeItemManHours(item);
                      const matCost = getScopeItemMaterialCost(item);
                      const isOverridden =
                        item.overrideUnitsPerManHour &&
                        item.overrideUnitsPerManHour !==
                          item.standardUnitsPerManHour;
                      return (
                        <tr key={item.id}>
                          <td className="py-2.5 px-3">
                            <input
                              value={item.name}
                              onChange={(e) => {
                                const next = [...bid.scopeItems];
                                next[idx] = { ...item, name: e.target.value };
                                setBid({ ...bid, scopeItems: next });
                              }}
                              className="w-full min-w-[200px] px-2 py-1 border border-slate-200 rounded text-xs font-medium"
                            />
                          </td>
                          <td className="py-2.5 px-2">
                            <input
                              type="number"
                              step="0.5"
                              value={item.quantity}
                              onChange={(e) => {
                                const next = [...bid.scopeItems];
                                next[idx] = {
                                  ...item,
                                  quantity: parseFloat(e.target.value) || 0,
                                };
                                setBid({ ...bid, scopeItems: next });
                              }}
                              className="w-20 px-2 py-1 border border-slate-200 rounded text-xs tabular-nums"
                            />
                          </td>
                          <td className="py-2.5 px-2 text-xs text-slate-600">
                            {item.unit}
                          </td>
                          <td className="py-2.5 px-2">
                            <input
                              type="number"
                              min={1}
                              value={item.visitsPerYear}
                              onChange={(e) => {
                                const next = [...bid.scopeItems];
                                next[idx] = {
                                  ...item,
                                  visitsPerYear: Math.max(
                                    1,
                                    parseInt(e.target.value) || 1
                                  ),
                                };
                                setBid({ ...bid, scopeItems: next });
                              }}
                              className="w-16 px-2 py-1 border border-slate-200 rounded text-xs tabular-nums"
                            />
                          </td>
                          <td className="py-2.5 px-2">
                            <input
                              type="number"
                              step="0.1"
                              value={
                                item.overrideUnitsPerManHour ??
                                item.standardUnitsPerManHour
                              }
                              onChange={(e) => {
                                const val = parseFloat(e.target.value) || 0.1;
                                const next = [...bid.scopeItems];
                                next[idx] = {
                                  ...item,
                                  overrideUnitsPerManHour:
                                    val === item.standardUnitsPerManHour
                                      ? null
                                      : val,
                                };
                                setBid({ ...bid, scopeItems: next });
                              }}
                              className={`w-20 px-2 py-1 border rounded text-xs tabular-nums ${
                                isOverridden
                                  ? "border-amber-400 bg-amber-50 font-semibold"
                                  : "border-slate-200"
                              }`}
                            />
                          </td>
                          <td className="py-2.5 px-2">
                            <input
                              type="number"
                              step="1"
                              value={item.materialCostPerUnit}
                              onChange={(e) => {
                                const next = [...bid.scopeItems];
                                next[idx] = {
                                  ...item,
                                  materialCostPerUnit:
                                    parseFloat(e.target.value) || 0,
                                };
                                setBid({ ...bid, scopeItems: next });
                              }}
                              className="w-20 px-2 py-1 border border-slate-200 rounded text-xs tabular-nums"
                            />
                          </td>
                          <td className="py-2.5 px-2 text-right text-xs font-semibold tabular-nums">
                            {hrs.toFixed(1)}h
                          </td>
                          <td className="py-2.5 px-2 text-right text-xs font-semibold tabular-nums">
                            {formatCurrencyWhole(matCost)}
                          </td>
                          <td className="py-2.5 px-2 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                setBid({
                                  ...bid,
                                  scopeItems: bid.scopeItems.filter(
                                    (s) => s.id !== item.id
                                  ),
                                })
                              }
                              className="text-slate-400 hover:text-rose-600 p-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap justify-between items-center pt-2 border-t border-slate-100 text-xs text-slate-600">
                <div>
                  Bulk Volumes Detected:{" "}
                  <strong>
                    {fin.totalMulchCY} CY Mulch · {fin.totalRockTons} Tons Rock ·{" "}
                    {fin.totalSoilCY} CY Soil
                  </strong>{" "}
                  ({fin.estimatedHaulTrips} truck loads)
                </div>
                <div className="font-bold text-slate-900 tabular-nums">
                  On-Site Labor: {fin.totalOnSiteManHours} man-hrs (
                  {fin.estimatedCrewDays} crew days) · Material Subtotal:{" "}
                  {formatCurrency(fin.materialSubtotal)}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: LIVE ROCK & MULCH YARD FINDER + LOGISTICS & FUEL */}
        {activeTab === "logistics" && (
          <div className="space-y-6">
            {/* Fleet, Crew & Self-Haul vs Delivery Controls */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
                <div className="flex items-center gap-2 font-bold text-slate-900">
                  <Truck className="w-4 h-4 text-brand-600" />
                  Crew, Fleet Truck &amp; Travel Expense Settings
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Crew Labor Role
                    </label>
                    <select
                      value={bid.logistics.primaryLaborRoleId}
                      onChange={(e) =>
                        setBid({
                          ...bid,
                          logistics: {
                            ...bid.logistics,
                            primaryLaborRoleId: e.target.value,
                          },
                        })
                      }
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs"
                    >
                      {settings.laborRoles.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name} ($
                          {(r.baseHourlyWage * (1 + r.burdenPercent / 100)).toFixed(
                            2
                          )}
                          /hr)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Crew Size (Men)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={bid.logistics.crewSize}
                      onChange={(e) =>
                        setBid({
                          ...bid,
                          logistics: {
                            ...bid.logistics,
                            crewSize: Math.max(1, parseInt(e.target.value) || 1),
                          },
                        })
                      }
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Assigned Truck / Trailer
                    </label>
                    <select
                      value={bid.logistics.selectedVehicleId}
                      onChange={(e) =>
                        setBid({
                          ...bid,
                          logistics: {
                            ...bid.logistics,
                            selectedVehicleId: e.target.value,
                          },
                        })
                      }
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs"
                    >
                      {settings.fleetVehicles.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Shop → Site Miles (1-way)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      value={bid.logistics.shopToJobMiles}
                      onChange={(e) =>
                        setBid({
                          ...bid,
                          logistics: {
                            ...bid.logistics,
                            shopToJobMiles: parseFloat(e.target.value) || 0,
                          },
                        })
                      }
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Shop → Site Drive (Mins)
                    </label>
                    <input
                      type="number"
                      value={bid.logistics.shopToJobMins}
                      onChange={(e) =>
                        setBid({
                          ...bid,
                          logistics: {
                            ...bid.logistics,
                            shopToJobMins: parseInt(e.target.value) || 0,
                          },
                        })
                      }
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Tolls per Round Trip ($)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      value={bid.logistics.tollsPerTrip}
                      onChange={(e) =>
                        setBid({
                          ...bid,
                          logistics: {
                            ...bid.logistics,
                            tollsPerTrip: parseFloat(e.target.value) || 0,
                          },
                        })
                      }
                      className="w-full px-2.5 py-2 border border-slate-300 rounded-lg tabular-nums"
                    />
                  </div>
                </div>

                {/* Self-Haul vs Supplier Delivery Comparison */}
                <div className="pt-2 border-t border-slate-100">
                  <div className="text-xs font-bold text-slate-700 mb-2">
                    Bulk Material Transport Mode ({fin.estimatedHaulTrips} estimated
                    loads)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        setBid({
                          ...bid,
                          logistics: { ...bid.logistics, haulMode: "self-haul" },
                        })
                      }
                      className={`p-3 rounded-lg border text-left transition-all ${
                        bid.logistics.haulMode === "self-haul"
                          ? "border-brand-700 bg-brand-50/70 ring-1 ring-brand-600"
                          : "border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex justify-between items-center">
                        <span className="font-bold text-xs text-slate-900">
                          Self-Haul w/ Company Truck
                        </span>
                        {fin.cheaperHaulOption === "self-haul" &&
                          fin.estimatedHaulTrips > 0 && (
                            <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded">
                              Cheaper
                            </span>
                          )}
                      </div>
                      <div className="text-base font-bold text-slate-900 mt-1 tabular-nums">
                        {formatCurrency(fin.selfHaulTotalCost)}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Includes driver labor, fuel &amp; truck wear-and-tear
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setBid({
                          ...bid,
                          logistics: {
                            ...bid.logistics,
                            haulMode: "supplier-delivery",
                          },
                        })
                      }
                      className={`p-3 rounded-lg border text-left transition-all ${
                        bid.logistics.haulMode === "supplier-delivery"
                          ? "border-brand-700 bg-brand-50/70 ring-1 ring-brand-600"
                          : "border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex justify-between items-center">
                        <span className="font-bold text-xs text-slate-900">
                          Supplier Yard Delivery
                        </span>
                        {fin.cheaperHaulOption === "supplier-delivery" &&
                          fin.estimatedHaulTrips > 0 && (
                            <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded">
                              Cheaper
                            </span>
                          )}
                      </div>
                      <div className="text-base font-bold text-slate-900 mt-1 tabular-nums">
                        {formatCurrency(fin.supplierDeliveryTotalCost)}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Flat delivery fee — keeps crew on-site producing
                      </div>
                    </button>
                  </div>
                </div>
              </div>

              {/* Live Fuel & Drive Summary Card */}
              <div className="bg-slate-900 text-white rounded-xl p-5 shadow-sm space-y-3">
                <div className="flex items-center gap-2 font-bold text-sm">
                  <Fuel className="w-4 h-4 text-amber-400" />
                  Live Fuel, Fleet &amp; Drive Math
                </div>
                <div className="space-y-2 text-xs tabular-nums">
                  <div className="flex justify-between py-1 border-b border-slate-800">
                    <span className="text-slate-400">Total Miles Driven</span>
                    <span className="font-bold">{fin.totalMilesDriven} mi</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-800">
                    <span className="text-slate-400">
                      Fuel (@ ${settings.fuelPricePerGallon}/gal)
                    </span>
                    <span className="font-bold">{formatCurrency(fin.fuelCost)}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-800">
                    <span className="text-slate-400">Vehicle Wear &amp; Tear</span>
                    <span className="font-bold">
                      {formatCurrency(fin.fleetWearTearCost)}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-800">
                    <span className="text-slate-400">Tolls</span>
                    <span className="font-bold">{formatCurrency(fin.tollsCost)}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-800">
                    <span className="text-slate-400">
                      Drive-Time Labor ({fin.totalDriveManHours} hrs)
                    </span>
                    <span className="font-bold text-amber-300">
                      {formatCurrency(fin.driveTravelLaborCost)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-2 text-sm">
                    <span className="font-semibold text-slate-200">
                      Total Travel &amp; Haul Cost
                    </span>
                    <span className="font-extrabold text-emerald-400">
                      {formatCurrency(
                        fin.totalFuelAndFleetCost +
                          fin.driveTravelLaborCost +
                          fin.materialDeliveryCost
                      )}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Embedded Live Rock & Mulch Yard Finder */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
              <div>
                <h2 className="font-bold text-slate-900">
                  Find Nearest Rock &amp; Mulch Yard for This Job Site
                </h2>
                <p className="text-xs text-slate-500">
                  Click <strong>Use Yard for Bid</strong> to pull its phone number,
                  store hours, exact road mileage, and contractor pricing directly
                  into this bid and the 1-Page Boss Report.
                </p>
              </div>
              <SupplierFinderPanel
                shopLat={settings.shopLat}
                shopLng={settings.shopLng}
                shopAddress={settings.shopAddress}
                jobLat={bid.logistics.jobLat}
                jobLng={bid.logistics.jobLng}
                jobAddress={bid.jobAddress}
                selectedSupplier={bid.logistics.selectedSupplier}
                onSelectSupplier={handleSelectSupplier}
              />
            </div>
          </div>
        )}

        {/* TAB 4: EQUIPMENT, DISPOSAL, OVERHEAD & PRICING */}
        {activeTab === "pricing" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left: Equipment & Other Expenses */}
            <div className="lg:col-span-7 space-y-5">
              {/* Equipment */}
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-bold text-slate-900 text-sm">
                    <Wrench className="w-4 h-4 text-brand-600" />
                    Equipment Recovery &amp; Rentals
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setBid({
                        ...bid,
                        equipmentItems: [
                          ...bid.equipmentItems,
                          {
                            id: `eq-${Date.now()}`,
                            name: "Mini Skid Steer / Trencher",
                            type: "Rental",
                            hoursOrDays: 1,
                            unit: "Days",
                            rate: 285,
                          },
                        ],
                      })
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Equipment
                  </button>
                </div>

                {bid.equipmentItems.length === 0 ? (
                  <div className="text-xs text-slate-500 py-2">
                    No special equipment or rentals added.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {bid.equipmentItems.map((eq, idx) => (
                      <div
                        key={eq.id}
                        className="grid grid-cols-12 gap-2 items-center text-xs"
                      >
                        <input
                          value={eq.name}
                          onChange={(e) => {
                            const next = [...bid.equipmentItems];
                            next[idx] = { ...eq, name: e.target.value };
                            setBid({ ...bid, equipmentItems: next });
                          }}
                          className="col-span-5 px-2.5 py-1.5 border border-slate-200 rounded"
                        />
                        <select
                          value={eq.type}
                          onChange={(e) => {
                            const next = [...bid.equipmentItems];
                            next[idx] = {
                              ...eq,
                              type: e.target.value as "Owned" | "Rental",
                            };
                            setBid({ ...bid, equipmentItems: next });
                          }}
                          className="col-span-2 px-2 py-1.5 border border-slate-200 rounded"
                        >
                          <option value="Owned">Owned</option>
                          <option value="Rental">Rental</option>
                        </select>
                        <input
                          type="number"
                          value={eq.hoursOrDays}
                          onChange={(e) => {
                            const next = [...bid.equipmentItems];
                            next[idx] = {
                              ...eq,
                              hoursOrDays: parseFloat(e.target.value) || 0,
                            };
                            setBid({ ...bid, equipmentItems: next });
                          }}
                          className="col-span-2 px-2 py-1.5 border border-slate-200 rounded tabular-nums"
                          placeholder="Qty"
                        />
                        <input
                          type="number"
                          value={eq.rate}
                          onChange={(e) => {
                            const next = [...bid.equipmentItems];
                            next[idx] = {
                              ...eq,
                              rate: parseFloat(e.target.value) || 0,
                            };
                            setBid({ ...bid, equipmentItems: next });
                          }}
                          className="col-span-2 px-2 py-1.5 border border-slate-200 rounded tabular-nums"
                          placeholder="$/unit"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setBid({
                              ...bid,
                              equipmentItems: bid.equipmentItems.filter(
                                (x) => x.id !== eq.id
                              ),
                            })
                          }
                          className="col-span-1 text-slate-400 hover:text-rose-600 flex justify-end"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Disposal, Dump Fees & Subcontractors */}
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <div className="font-bold text-slate-900 text-sm">
                    Dump / Disposal Fees, Subcontractors &amp; Permits
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setBid({
                        ...bid,
                        otherExpenses: [
                          ...bid.otherExpenses,
                          {
                            id: `exp-${Date.now()}`,
                            name: "Green Waste Dump Fee",
                            category: "Disposal / Dump",
                            cost: 120,
                          },
                        ],
                      })
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Expense
                  </button>
                </div>

                {bid.otherExpenses.length === 0 ? (
                  <div className="text-xs text-slate-500 py-2">
                    No dump fees or subcontractor expenses added.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {bid.otherExpenses.map((exp, idx) => (
                      <div
                        key={exp.id}
                        className="grid grid-cols-12 gap-2 items-center text-xs"
                      >
                        <input
                          value={exp.name}
                          onChange={(e) => {
                            const next = [...bid.otherExpenses];
                            next[idx] = { ...exp, name: e.target.value };
                            setBid({ ...bid, otherExpenses: next });
                          }}
                          className="col-span-6 px-2.5 py-1.5 border border-slate-200 rounded"
                        />
                        <select
                          value={exp.category}
                          onChange={(e) => {
                            const next = [...bid.otherExpenses];
                            next[idx] = {
                              ...exp,
                              category: e.target.value as
                                | "Disposal / Dump"
                                | "Subcontractor"
                                | "Permit / Tolls"
                                | "Other",
                            };
                            setBid({ ...bid, otherExpenses: next });
                          }}
                          className="col-span-3 px-2 py-1.5 border border-slate-200 rounded"
                        >
                          <option value="Disposal / Dump">Disposal / Dump</option>
                          <option value="Subcontractor">Subcontractor</option>
                          <option value="Permit / Tolls">Permit / Tolls</option>
                          <option value="Other">Other</option>
                        </select>
                        <input
                          type="number"
                          value={exp.cost}
                          onChange={(e) => {
                            const next = [...bid.otherExpenses];
                            next[idx] = {
                              ...exp,
                              cost: parseFloat(e.target.value) || 0,
                            };
                            setBid({ ...bid, otherExpenses: next });
                          }}
                          className="col-span-2 px-2 py-1.5 border border-slate-200 rounded tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setBid({
                              ...bid,
                              otherExpenses: bid.otherExpenses.filter(
                                (x) => x.id !== exp.id
                              ),
                            })
                          }
                          className="col-span-1 text-slate-400 hover:text-rose-600 flex justify-end"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Right: Pricing & Margin Decision Box */}
            <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4 h-fit">
              <h2 className="font-bold text-slate-900">
                Pricing Tiers &amp; Margin Guardrail Check
              </h2>

              <div className="space-y-2 text-xs tabular-nums">
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-600">Total Direct Cost</span>
                  <span className="font-bold">
                    {formatCurrency(fin.totalDirectCost)}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-600">
                    Overhead ({settings.overheadPercent}%) + Contingency (
                    {settings.contingencyPercent}%)
                  </span>
                  <span className="font-semibold">
                    {formatCurrency(fin.overheadCost + fin.contingencyCost)}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-600 font-semibold">
                    Break-Even Cost
                  </span>
                  <span className="font-bold text-slate-900">
                    {formatCurrency(fin.breakEvenPrice)}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-rose-700 font-semibold">
                    Company Floor ({settings.minGrossMarginPercent}% GM)
                  </span>
                  <span className="font-bold text-rose-700">
                    {formatCurrency(fin.floorPrice)}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-emerald-700 font-semibold">
                    Recommended Target ({settings.targetGrossMarginPercent}% GM)
                  </span>
                  <span className="font-bold text-emerald-700">
                    {formatCurrency(fin.recommendedTargetPrice)}
                  </span>
                </div>
              </div>

              <div className="pt-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Custom Bid Price Override (leave blank to use Recommended Target)
                </label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    placeholder={fin.recommendedTargetPrice.toFixed(0)}
                    value={bid.customTargetPrice ?? ""}
                    onChange={(e) =>
                      setBid({
                        ...bid,
                        customTargetPrice: e.target.value
                          ? parseFloat(e.target.value)
                          : null,
                      })
                    }
                    className="flex-1 px-3 py-2 border border-slate-300 rounded-lg font-bold tabular-nums"
                  />
                  {bid.customTargetPrice && (
                    <button
                      type="button"
                      onClick={() => setBid({ ...bid, customTargetPrice: null })}
                      className="px-3 py-2 text-xs font-semibold bg-slate-100 rounded-lg text-slate-700"
                    >
                      Reset
                    </button>
                  )}
                </div>
              </div>

              <div className="bg-slate-50 rounded-lg p-3.5 border border-slate-200 grid grid-cols-3 gap-2 text-center tabular-nums">
                <div>
                  <div className="text-[10px] uppercase text-slate-500 font-semibold">
                    Net Profit
                  </div>
                  <div className="font-bold text-sm text-emerald-700">
                    {formatCurrencyWhole(fin.netProfit)}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {fin.netMarginPercent.toFixed(1)}%
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-slate-500 font-semibold">
                    Rev / Man-Hr
                  </div>
                  <div className="font-bold text-sm text-slate-900">
                    ${fin.revenuePerManHour.toFixed(0)}/hr
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {fin.totalManHours} hrs
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-slate-500 font-semibold">
                    {bid.contractMonths > 1 ? "Monthly" : "Total"}
                  </div>
                  <div className="font-bold text-sm text-brand-800">
                    {formatCurrencyWhole(
                      bid.contractMonths > 1 ? fin.monthlyPrice : fin.finalBidPrice
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {bid.contractMonths > 1 ? `${bid.contractMonths} mos` : "1-time"}
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    saveBid(
                      { status: "Pending Boss Review" },
                      "Sent to Boss Review!"
                    )
                  }
                  className="w-full inline-flex items-center justify-center gap-2 bg-amber-600 hover:bg-amber-700 text-white font-semibold py-2.5 rounded-lg text-sm"
                >
                  <Send className="w-4 h-4" />
                  Submit for Boss 1-Page Review
                </button>
                <Link
                  href={`/bids/${bid.id}/boss-report`}
                  className="w-full inline-flex items-center justify-center gap-2 bg-brand-700 hover:bg-brand-800 text-white font-semibold py-2.5 rounded-lg text-sm"
                >
                  <FileCheck2 className="w-4 h-4" />
                  Open 1-Page Boss Report
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
