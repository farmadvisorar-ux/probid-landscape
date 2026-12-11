"use client";

import { use, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Calculator,
  Car,
  CheckCircle2,
  FileCheck2,
  FileText,
  Handshake,
  MapPin,
  Plus,
  Save,
  Send,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { SupplierFinderPanel } from "@/components/SupplierFinderPanel";
import {
  calculateBidFinancials,
  calculateCubicYards,
  calculateRockTons,
  formatCurrency,
  formatCurrencyWhole,
} from "@/lib/pricing";
import {
  Bid,
  BidScopeItem,
  CompanySettings,
  ContractType,
  PropertyType,
  SupplierYard,
} from "@/types";

type TabId = "details" | "scope" | "sub-yards" | "review";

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
  const [selectedBookId, setSelectedBookId] = useState("");

  // Quick Bulk Mulch / Rock / Soil Calculator
  const [calcType, setCalcType] = useState<"mulch" | "rock" | "soil">("mulch");
  const [calcSqFt, setCalcSqFt] = useState(3240);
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
          if (d.settings.priceBook?.[0]) {
            setSelectedBookId(d.settings.priceBook[0].id);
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
    if (!bid || !bid.jobAddress.trim()) return;
    setGeocoding(true);
    try {
      const res = await fetch("/api/geocode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ address: bid.jobAddress }),
      });
      if (res.ok) {
        const geo = await res.json();
        setBid({
          ...bid,
          logistics: {
            ...bid.logistics,
            jobLat: geo.lat,
            jobLng: geo.lng,
          },
        });
      }
    } finally {
      setGeocoding(false);
    }
  }

  function addScopeFromPriceBook() {
    if (!bid || !settings) return;
    const pb = settings.priceBook.find((p) => p.id === selectedBookId);
    if (!pb) return;

    const newItem: BidScopeItem = {
      id: `sc-${Date.now()}`,
      priceBookId: pb.id,
      name: pb.name,
      category: pb.category,
      quantity: pb.isBulkMaterial ? 15 : 50,
      unit: pb.unit,
      visitsPerYear:
        bid.contractType === "Commercial Enhancement / Install"
          ? 1
          : pb.defaultVisitsPerYear,
      standardClientRate: pb.setClientRate,
      targetSubRate: pb.targetSubRate,
      directMaterialCostPerUnit: pb.defaultMaterialCostPerUnit,
      bulkMaterialType: pb.isBulkMaterial || null,
    };
    setBid({ ...bid, scopeItems: [...bid.scopeItems, newItem] });
  }

  function addBulkCalculatedItem() {
    if (!bid || !settings) return;
    const qty =
      calcType === "rock"
        ? calculateRockTons(calcSqFt, calcDepth, calcWaste)
        : calculateCubicYards(calcSqFt, calcDepth, calcWaste);

    const pb = settings.priceBook.find((p) => p.isBulkMaterial === calcType);
    const sup = bid.logistics.selectedSupplier;
    const directMatCost =
      calcType === "mulch"
        ? sup?.mulchPricePerCY ?? pb?.defaultMaterialCostPerUnit ?? 36
        : calcType === "rock"
        ? sup?.rockPricePerTon ?? pb?.defaultMaterialCostPerUnit ?? 74
        : sup?.soilPricePerCY ?? pb?.defaultMaterialCostPerUnit ?? 40;

    const newItem: BidScopeItem = {
      id: `sc-${Date.now()}`,
      priceBookId: pb?.id,
      name:
        calcType === "mulch"
          ? `Hardwood Mulch Installed (${calcSqFt.toLocaleString()} sq ft @ ${calcDepth}")`
          : calcType === "rock"
          ? `Commercial River Rock Installed (${calcSqFt.toLocaleString()} sq ft @ ${calcDepth}")`
          : `Screened Topsoil Installed (${calcSqFt.toLocaleString()} sq ft @ ${calcDepth}")`,
      category: calcType === "rock" ? "Rock & Hardscape" : "Beds & Mulch",
      quantity: qty,
      unit: calcType === "rock" ? "Ton" : "CY",
      areaSqFt: calcSqFt,
      depthInches: calcDepth,
      wasteFactorPercent: calcWaste,
      visitsPerYear: 1,
      standardClientRate:
        pb?.setClientRate ?? (calcType === "rock" ? 245 : 115),
      targetSubRate: pb?.targetSubRate ?? (calcType === "rock" ? 85 : 42),
      directMaterialCostPerUnit: directMatCost,
      bulkMaterialType: calcType,
    };
    setBid({ ...bid, scopeItems: [...bid.scopeItems, newItem] });
  }

  function handleSelectSupplier(yard: SupplierYard) {
    if (!bid) return;
    const updatedScope = bid.scopeItems.map((item) => {
      if (item.bulkMaterialType === "mulch" && yard.mulchPricePerCY) {
        return { ...item, directMaterialCostPerUnit: yard.mulchPricePerCY };
      }
      if (item.bulkMaterialType === "rock" && yard.rockPricePerTon) {
        return { ...item, directMaterialCostPerUnit: yard.rockPricePerTon };
      }
      if (item.bulkMaterialType === "soil" && yard.soilPricePerCY) {
        return { ...item, directMaterialCostPerUnit: yard.soilPricePerCY };
      }
      return item;
    });

    setBid({
      ...bid,
      scopeItems: updatedScope,
      logistics: {
        ...bid.logistics,
        selectedSupplier: yard,
        deliveryFeeFlat:
          yard.deliveryFeeFlat ?? bid.logistics.deliveryFeeFlat ?? 135,
      },
    });
  }

  if (!bid || !settings || !fin) {
    return (
      <AppShell>
        <div className="max-w-7xl mx-auto p-8 text-slate-500">
          Loading commercial contract estimator...
        </div>
      </AppShell>
    );
  }

  const tabs: { id: TabId; label: string; badge?: string }[] = [
    { id: "details", label: "1. Property & Contract Terms" },
    {
      id: "scope",
      label: "2. Set-Price Scope & Calculators",
      badge: `${bid.scopeItems.length}`,
    },
    {
      id: "sub-yards",
      label: "3. Subcontractor, Travel & Rock/Mulch Yards",
      badge: bid.logistics.selectedSupplier ? "Yard Set" : undefined,
    },
    {
      id: "review",
      label: "4. Expenses, Margin & Boss Sign-Off",
      badge: `${fin.grossMarginPercent.toFixed(0)}% GM`,
    },
  ];

  return (
    <AppShell>
      {/* Sticky Contract Financial Summary Bar */}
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
                {bid.contractType} · 100% Subcontracted
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 sm:gap-5 tabular-nums">
            <div>
              <div className="text-[10px] uppercase font-semibold text-slate-500">
                Sub + Direct Cost
              </div>
              <div className="text-sm font-bold text-slate-800">
                {formatCurrencyWhole(fin.totalDirectCost)}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase font-semibold text-slate-500">
                Contract Price
              </div>
              <div className="text-base font-extrabold text-brand-800">
                {formatCurrencyWhole(fin.finalContractPrice)}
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

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-5">
        {fin.alerts.length > 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-900">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              Set-Price &amp; Margin Guardrail Alerts ({fin.alerts.length})
            </div>
            <ul className="text-xs text-amber-900 list-disc pl-5 space-y-0.5">
              {fin.alerts.map((a, idx) => (
                <li key={idx}>{a.message}</li>
              ))}
            </ul>
          </div>
        )}

        {/* TAB 1: PROPERTY & CONTRACT TERMS */}
        {activeTab === "details" && (
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-5">
            <h2 className="font-bold text-lg text-slate-900">
              Commercial Property &amp; Contract Terms
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
              <div className="lg:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Contract / Bid Title
                </label>
                <input
                  value={bid.title}
                  onChange={(e) => setBid({ ...bid, title: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Estimator / Account Manager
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
                  Client / Property Management Co.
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
                  Property Name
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
                      contractMonths:
                        ct === "Commercial Enhancement / Install"
                          ? 1
                          : ct === "Multi-Year Commercial Contract"
                          ? 24
                          : 12,
                    });
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                >
                  {[
                    "Annual Commercial Maintenance",
                    "Multi-Year Commercial Contract",
                    "Commercial Enhancement / Install",
                    "Seasonal Cleanup / Snow",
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
                  Client Contact Name
                </label>
                <input
                  value={bid.clientContact}
                  onChange={(e) =>
                    setBid({ ...bid, clientContact: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div className="lg:col-span-3">
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Commercial Job Site Address (pins the map &amp; finds closest rock /
                  mulch yards to this site)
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
                    {geocoding ? "Pinning..." : "Pin Job Site GPS"}
                  </button>
                </div>
                <div className="text-[11px] text-slate-500 mt-1 font-mono">
                  Job Site GPS: {bid.logistics.jobLat.toFixed(4)},{" "}
                  {bid.logistics.jobLng.toFixed(4)}
                </div>
              </div>

              <div className="lg:col-span-3 grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Internal Notes (shown on 1-Page Boss Report)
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

        {/* TAB 2: ACROSS-THE-BOARD SET-PRICE SCOPE & CALCULATORS */}
        {activeTab === "scope" && (
          <div className="space-y-5">
            {/* Bulk Mulch & Rock Calculator */}
            <div className="bg-brand-950 text-white rounded-xl p-5 shadow-sm">
              <div className="flex items-center gap-2 font-bold text-sm mb-3">
                <Calculator className="w-4 h-4 text-brand-200" />
                Bulk Mulch, River Rock &amp; Soil Calculator (Applies Across-the-Board
                Set Pricing)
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
                    Waste %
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
                    <Plus className="w-4 h-4" /> Add to Scope
                  </button>
                </div>
              </div>
            </div>

            {/* Set-Price Scope Table */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="font-bold text-slate-900">
                    Commercial Contract Scope (Across-the-Board Set Pricing vs. Sub
                    Payout)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Client rates are locked to your Company Set-Price Book. Any
                    discount or high sub quote is flagged automatically.
                  </p>
                </div>

                <div className="flex gap-2">
                  <select
                    value={selectedBookId}
                    onChange={(e) => setSelectedBookId(e.target.value)}
                    className="px-3 py-2 border border-slate-300 rounded-lg text-xs font-medium bg-white max-w-xs"
                  >
                    {settings.priceBook.map((pb) => (
                      <option key={pb.id} value={pb.id}>
                        {pb.name} (${pb.setClientRate}/{pb.unit})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={addScopeFromPriceBook}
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
                      <th className="py-2.5 px-3">Contract Service</th>
                      <th className="py-2.5 px-2">Qty</th>
                      <th className="py-2.5 px-2">Unit</th>
                      <th className="py-2.5 px-2">Visits/Yr</th>
                      <th className="py-2.5 px-2 text-brand-800">
                        Set Client $/U
                      </th>
                      <th className="py-2.5 px-2">Sub Pay $/U</th>
                      <th className="py-2.5 px-2 text-right">Client Total</th>
                      <th className="py-2.5 px-2 text-right">Sub Cost</th>
                      <th className="py-2.5 px-2 text-right">Margin</th>
                      <th className="py-2.5 px-2"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {bid.scopeItems.map((item, idx) => {
                      const comp = fin.lines[idx];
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
                              step="0.25"
                              value={
                                item.overrideClientRate ??
                                item.standardClientRate
                              }
                              onChange={(e) => {
                                const val = parseFloat(e.target.value) || 0;
                                const next = [...bid.scopeItems];
                                next[idx] = {
                                  ...item,
                                  overrideClientRate:
                                    val === item.standardClientRate ? null : val,
                                };
                                setBid({ ...bid, scopeItems: next });
                              }}
                              className={`w-20 px-2 py-1 border rounded text-xs font-bold tabular-nums ${
                                comp?.isClientRateDiscounted
                                  ? "border-amber-400 bg-amber-50 text-amber-900"
                                  : "border-brand-200 bg-brand-50/40 text-brand-900"
                              }`}
                            />
                          </td>
                          <td className="py-2.5 px-2">
                            <input
                              type="number"
                              step="0.25"
                              value={item.actualSubRate ?? item.targetSubRate}
                              onChange={(e) => {
                                const val = parseFloat(e.target.value) || 0;
                                const next = [...bid.scopeItems];
                                next[idx] = {
                                  ...item,
                                  actualSubRate:
                                    val === item.targetSubRate ? null : val,
                                };
                                setBid({ ...bid, scopeItems: next });
                              }}
                              className={`w-20 px-2 py-1 border rounded text-xs tabular-nums ${
                                comp?.isSubRateOverTarget
                                  ? "border-rose-300 bg-rose-50 font-semibold"
                                  : "border-slate-200"
                              }`}
                            />
                          </td>
                          <td className="py-2.5 px-2 text-right text-xs font-bold text-slate-900 tabular-nums">
                            {formatCurrencyWhole(comp?.lineClientTotal || 0)}
                          </td>
                          <td className="py-2.5 px-2 text-right text-xs text-slate-700 tabular-nums">
                            {formatCurrencyWhole(comp?.lineTotalCost || 0)}
                          </td>
                          <td className="py-2.5 px-2 text-right text-xs font-bold tabular-nums">
                            <span
                              className={
                                (comp?.lineMarginPercent || 0) >=
                                settings.minGrossMarginPercent
                                  ? "text-emerald-700"
                                  : "text-rose-700"
                              }
                            >
                              {(comp?.lineMarginPercent || 0).toFixed(0)}%
                            </span>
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

              <div className="flex flex-wrap justify-between items-center pt-2 border-t border-slate-100 text-xs text-slate-600 tabular-nums">
                <div>
                  Bulk Volumes:{" "}
                  <strong>
                    {fin.totalMulchCY} CY Mulch · {fin.totalRockTons} Tons Rock ·{" "}
                    {fin.totalSoilCY} CY Soil
                  </strong>
                </div>
                <div className="font-bold text-slate-900">
                  Set-Price Book Total: {formatCurrency(fin.setPriceBookTotal)} ·
                  Sub Line Payout: {formatCurrency(fin.subcontractorLineTotal)}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: SUBCONTRACTOR, SITE TRAVEL/GAS & NEAREST ROCK/MULCH YARDS */}
        {activeTab === "sub-yards" && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Assigned Subcontractor Card */}
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-bold text-slate-900">
                    <Handshake className="w-4 h-4 text-brand-600" />
                    Assigned Subcontractor (100% Field Execution)
                  </div>
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={bid.subcontractor.coiVerified}
                      onChange={(e) =>
                        setBid({
                          ...bid,
                          subcontractor: {
                            ...bid.subcontractor,
                            coiVerified: e.target.checked,
                          },
                        })
                      }
                      className="rounded border-slate-300 text-brand-600"
                    />
                    COI / Insured Verified
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Subcontractor Company Name
                    </label>
                    <input
                      value={bid.subcontractor.companyName}
                      placeholder="e.g., Regional Commercial Grounds LLC"
                      onChange={(e) =>
                        setBid({
                          ...bid,
                          subcontractor: {
                            ...bid.subcontractor,
                            companyName: e.target.value,
                          },
                        })
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Contact Name
                    </label>
                    <input
                      value={bid.subcontractor.contactName}
                      onChange={(e) =>
                        setBid({
                          ...bid,
                          subcontractor: {
                            ...bid.subcontractor,
                            contactName: e.target.value,
                          },
                        })
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Sub Phone
                    </label>
                    <input
                      value={bid.subcontractor.phone}
                      onChange={(e) =>
                        setBid({
                          ...bid,
                          subcontractor: {
                            ...bid.subcontractor,
                            phone: e.target.value,
                          },
                        })
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Optional Lump-Sum Sub Quote Override (leave blank to use
                      line-item sub total of{" "}
                      {formatCurrencyWhole(fin.subcontractorLineTotal)})
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="number"
                        placeholder={fin.subcontractorLineTotal.toFixed(0)}
                        value={bid.subcontractor.lumpSumQuoteOverride ?? ""}
                        onChange={(e) =>
                          setBid({
                            ...bid,
                            subcontractor: {
                              ...bid.subcontractor,
                              lumpSumQuoteOverride: e.target.value
                                ? parseFloat(e.target.value)
                                : null,
                            },
                          })
                        }
                        className="flex-1 px-3 py-2 border border-slate-300 rounded-lg tabular-nums font-bold"
                      />
                      {bid.subcontractor.lumpSumQuoteOverride ? (
                        <button
                          type="button"
                          onClick={() =>
                            setBid({
                              ...bid,
                              subcontractor: {
                                ...bid.subcontractor,
                                lumpSumQuoteOverride: null,
                              },
                            })
                          }
                          className="px-3 py-2 text-xs font-semibold bg-slate-100 rounded-lg"
                        >
                          Clear
                        </button>
                      ) : null}
                    </div>
                  </div>
                </div>
              </div>

              {/* Material Supply Strategy + Site Inspection Travel & Gas */}
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
                <div className="flex items-center gap-2 font-bold text-slate-900">
                  <Car className="w-4 h-4 text-brand-600" />
                  Material Supply Mode &amp; Site Inspection Travel / Gas
                </div>

                {/* Direct-Buy vs Sub-Supplied */}
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      setBid({
                        ...bid,
                        logistics: {
                          ...bid.logistics,
                          materialSupplyMode: "company-direct",
                        },
                      })
                    }
                    className={`p-3 rounded-lg border text-left ${
                      bid.logistics.materialSupplyMode === "company-direct"
                        ? "border-brand-700 bg-brand-50/70 ring-1 ring-brand-600"
                        : "border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <div className="font-bold text-slate-900">
                      Company Direct-Buys Materials
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      We buy mulch/rock from nearest yard &amp; drop-ship to job
                      site; sub installs only.
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setBid({
                        ...bid,
                        logistics: {
                          ...bid.logistics,
                          materialSupplyMode: "sub-supplied",
                        },
                      })
                    }
                    className={`p-3 rounded-lg border text-left ${
                      bid.logistics.materialSupplyMode === "sub-supplied"
                        ? "border-brand-700 bg-brand-50/70 ring-1 ring-brand-600"
                        : "border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <div className="font-bold text-slate-900">
                      Subcontractor Supplies All
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Materials bundled inside subcontractor&apos;s quote (no direct
                      material purchase).
                    </div>
                  </button>
                </div>

                {bid.logistics.materialSupplyMode === "company-direct" && (
                  <div className="grid grid-cols-2 gap-3 text-xs pt-1">
                    <div>
                      <label className="block font-semibold text-slate-600 mb-1">
                        Yard Delivery Fee ($/load)
                      </label>
                      <input
                        type="number"
                        value={bid.logistics.deliveryFeeFlat}
                        onChange={(e) =>
                          setBid({
                            ...bid,
                            logistics: {
                              ...bid.logistics,
                              deliveryFeeFlat: parseFloat(e.target.value) || 0,
                            },
                          })
                        }
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-600 mb-1">
                        Delivery Loads Needed
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={bid.logistics.estimatedDeliveryLoads}
                        onChange={(e) =>
                          setBid({
                            ...bid,
                            logistics: {
                              ...bid.logistics,
                              estimatedDeliveryLoads: Math.max(
                                1,
                                parseInt(e.target.value) || 1
                              ),
                            },
                          })
                        }
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg tabular-nums"
                      />
                    </div>
                  </div>
                )}

                <div className="pt-2 border-t border-slate-100">
                  <div className="text-xs font-bold text-slate-700 mb-2">
                    Account Manager QA Site Visits, Gas &amp; Mileage (No Company
                    Yard)
                  </div>
                  <div className="grid grid-cols-3 gap-2.5 text-xs">
                    <div>
                      <label className="block font-semibold text-slate-600 mb-1">
                        Site Visits
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={bid.logistics.siteInspectionVisits}
                        onChange={(e) =>
                          setBid({
                            ...bid,
                            logistics: {
                              ...bid.logistics,
                              siteInspectionVisits:
                                parseInt(e.target.value) || 0,
                            },
                          })
                        }
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-600 mb-1">
                        Round-Trip Mi/Visit
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={bid.logistics.roundTripInspectionMiles}
                        onChange={(e) =>
                          setBid({
                            ...bid,
                            logistics: {
                              ...bid.logistics,
                              roundTripInspectionMiles:
                                parseFloat(e.target.value) || 0,
                            },
                          })
                        }
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-600 mb-1">
                        Tolls/Visit ($)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={bid.logistics.tollsAndParkingPerVisit}
                        onChange={(e) =>
                          setBid({
                            ...bid,
                            logistics: {
                              ...bid.logistics,
                              tollsAndParkingPerVisit:
                                parseFloat(e.target.value) || 0,
                            },
                          })
                        }
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg tabular-nums"
                      />
                    </div>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1.5 tabular-nums">
                    Total QA Travel &amp; Gas:{" "}
                    <strong className="text-slate-800">
                      {formatCurrency(fin.totalTravelAndGasCost)}
                    </strong>{" "}
                    ({fin.inspectionMilesTotal} mi @ ${settings.irsMileageRate}/mi
                    + tolls)
                  </div>
                </div>
              </div>
            </div>

            {/* Job-Site Centered Live Rock & Mulch Yard Finder */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
              <div>
                <h2 className="font-bold text-slate-900">
                  Nearest Rock &amp; Mulch Yards to Job Site ({bid.jobAddress})
                </h2>
                <p className="text-xs text-slate-500">
                  Pull phone numbers, store hours, and driving distance directly
                  to the commercial job site so you or your subcontractor can
                  coordinate delivery.
                </p>
              </div>
              <SupplierFinderPanel
                jobLat={bid.logistics.jobLat}
                jobLng={bid.logistics.jobLng}
                jobAddress={bid.jobAddress}
                selectedSupplier={bid.logistics.selectedSupplier}
                onSelectSupplier={handleSelectSupplier}
              />
            </div>
          </div>
        )}

        {/* TAB 4: OTHER EXPENSES, MARGIN GUARDRAILS & BOSS SIGN-OFF */}
        {activeTab === "review" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4 h-fit">
              <div className="flex items-center justify-between">
                <div className="font-bold text-slate-900 text-sm">
                  Other Direct Contract Expenses (Dump Fees, COI/Bond, Permits,
                  Travel)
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
                          name: "COI / Additional Insured or Dump Fee",
                          category: "Bond / COI / Insurance",
                          cost: 250,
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
                <div className="text-xs text-slate-500 py-3">
                  No extra direct expenses added.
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
                        className="col-span-5 px-2.5 py-1.5 border border-slate-200 rounded"
                      />
                      <select
                        value={exp.category}
                        onChange={(e) => {
                          const next = [...bid.otherExpenses];
                          next[idx] = {
                            ...exp,
                            category: e.target.value as
                              | "Disposal / Dump Fee"
                              | "Bond / COI / Insurance"
                              | "Permits & Fees"
                              | "Equipment Rental"
                              | "Travel / Lodging / Per Diem"
                              | "Other",
                          };
                          setBid({ ...bid, otherExpenses: next });
                        }}
                        className="col-span-4 px-2 py-1.5 border border-slate-200 rounded"
                      >
                        <option value="Disposal / Dump Fee">
                          Disposal / Dump Fee
                        </option>
                        <option value="Bond / COI / Insurance">
                          Bond / COI / Insurance
                        </option>
                        <option value="Permits & Fees">Permits &amp; Fees</option>
                        <option value="Equipment Rental">
                          Equipment Rental
                        </option>
                        <option value="Travel / Lodging / Per Diem">
                          Travel / Lodging / Per Diem
                        </option>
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

            <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
              <div className="flex items-center gap-2 font-bold text-slate-900">
                <ShieldCheck className="w-4 h-4 text-brand-600" />
                Set-Price Contract Economics
              </div>

              <div className="space-y-2 text-xs tabular-nums">
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-600">
                    Across-the-Board Set-Price Total
                  </span>
                  <span className="font-bold text-brand-800">
                    {formatCurrency(fin.setPriceBookTotal)}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-600">Subcontractor Payout</span>
                  <span className="font-semibold">
                    {formatCurrency(fin.subcontractorFinalCost)} (
                    {fin.subPayoutRatioPercent.toFixed(0)}%)
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-600">
                    Direct Materials + Tax + Delivery
                  </span>
                  <span className="font-semibold">
                    {formatCurrency(fin.totalDirectMaterialCost)}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-600">
                    QA Site Travel / Gas + Other Direct
                  </span>
                  <span className="font-semibold">
                    {formatCurrency(
                      fin.totalTravelAndGasCost + fin.otherExpensesCost
                    )}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-600">
                    Admin Overhead ({settings.overheadAdminPercent}%) +
                    Contingency ({settings.contingencyPercent}%)
                  </span>
                  <span className="font-semibold">
                    {formatCurrency(fin.overheadAdminCost + fin.contingencyCost)}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Custom Contract Price Override (blank = exact Set-Price Book)
                </label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    placeholder={fin.setPriceBookTotal.toFixed(0)}
                    value={bid.customContractPrice ?? ""}
                    onChange={(e) =>
                      setBid({
                        ...bid,
                        customContractPrice: e.target.value
                          ? parseFloat(e.target.value)
                          : null,
                      })
                    }
                    className="flex-1 px-3 py-2 border border-slate-300 rounded-lg font-bold tabular-nums"
                  />
                  {bid.customContractPrice ? (
                    <button
                      type="button"
                      onClick={() =>
                        setBid({ ...bid, customContractPrice: null })
                      }
                      className="px-3 py-2 text-xs font-semibold bg-slate-100 rounded-lg"
                    >
                      Reset
                    </button>
                  ) : null}
                </div>
              </div>

              <div className="bg-slate-50 rounded-lg p-3.5 border border-slate-200 grid grid-cols-3 gap-2 text-center tabular-nums">
                <div>
                  <div className="text-[10px] uppercase text-slate-500 font-semibold">
                    Gross Profit
                  </div>
                  <div className="font-bold text-sm text-slate-900">
                    {formatCurrencyWhole(fin.grossProfit)}
                  </div>
                  <div className="text-[11px] font-bold text-emerald-700">
                    {fin.grossMarginPercent.toFixed(1)}%
                  </div>
                </div>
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
                    {bid.contractMonths > 1 ? "Monthly" : "Total"}
                  </div>
                  <div className="font-bold text-sm text-brand-800">
                    {formatCurrencyWhole(
                      bid.contractMonths > 1
                        ? fin.monthlyBilling
                        : fin.finalContractPrice
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {bid.contractMonths > 1
                      ? `${bid.contractMonths} mos`
                      : "1-time"}
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() =>
                    saveBid(
                      { status: "Pending Boss Review" },
                      "Submitted to Boss!"
                    )
                  }
                  className="w-full inline-flex items-center justify-center gap-2 bg-amber-600 hover:bg-amber-700 text-white font-semibold py-2.5 rounded-lg text-sm"
                >
                  <Send className="w-4 h-4" />
                  Submit for 1-Page Boss Review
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
