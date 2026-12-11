"use client";

import { use, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileCheck2,
  FileText,
  Handshake,
  Home,
  MapPin,
  Phone,
  Plus,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { SupplierFinderPanel } from "@/components/SupplierFinderPanel";
import {
  calculateBidFinancials,
  formatCurrency,
  formatCurrencyWhole,
} from "@/lib/pricing";
import {
  Bid,
  BidScopeItem,
  CompanySettings,
  ContractType,
  PriceBookItem,
  PropertyType,
  SupplierYard,
} from "@/types";

export default function BidBuilderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [bid, setBid] = useState<Bid | null>(null);
  const [settings, setSettings] = useState<CompanySettings | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">(
    "idle"
  );
  const [geocoding, setGeocoding] = useState(false);
  const [showYardModal, setShowYardModal] = useState(false);
  const [showQuickTakeoff, setShowQuickTakeoff] = useState(false);

  // Quick Property Takeoff inputs (Attentive / LMN style instant contract builder)
  const [takeoffTurf1k, setTakeoffTurf1k] = useState(100);
  const [takeoffBeds1k, setTakeoffBeds1k] = useState(15);
  const [takeoffShrubs, setTakeoffShrubs] = useState(120);
  const [takeoffZones, setTakeoffZones] = useState(12);

  const loadedRef = useRef(false);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    fetch(`/api/bids/${id}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.bid) {
          setBid(d.bid);
          if ((d.bid.scopeItems || []).length === 0) {
            setShowQuickTakeoff(true);
          }
        }
        if (d.settings) setSettings(d.settings);
        setTimeout(() => {
          loadedRef.current = true;
        }, 150);
      });
  }, [id]);

  // Auto-save whenever user edits any field on the worksheet
  useEffect(() => {
    if (!loadedRef.current || !bid) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    setSaveState("saving");
    saveTimerRef.current = setTimeout(async () => {
      try {
        await fetch(`/api/bids/${bid.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(bid),
        });
        setSaveState("saved");
      } catch {
        setSaveState("idle");
      }
    }, 650);
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [bid]);

  const fin = useMemo(() => {
    if (!bid || !settings) return null;
    return calculateBidFinancials(bid, settings);
  }, [bid, settings]);

  async function saveImmediate(override?: Partial<Bid>) {
    if (!bid) return;
    const payload = override ? { ...bid, ...override } : bid;
    if (override) setBid(payload);
    setSaveState("saving");
    await fetch(`/api/bids/${bid.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    setSaveState("saved");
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

  function addServiceChip(pb: PriceBookItem) {
    if (!bid) return;
    const newItem: BidScopeItem = {
      id: `sc-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      priceBookId: pb.id,
      name: pb.name,
      category: pb.category,
      quantity: pb.isBulkMaterial ? 15 : 25,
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

  function applyQuickTakeoff() {
    if (!bid || !settings) return;
    const byId = (pid: string) => settings.priceBook.find((p) => p.id === pid);
    const lines: BidScopeItem[] = [];

    const pushLine = (pid: string, qty: number) => {
      if (qty <= 0) return;
      const pb = byId(pid);
      if (!pb) return;
      lines.push({
        id: `sc-${pid}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        priceBookId: pb.id,
        name: pb.name,
        category: pb.category,
        quantity: qty,
        unit: pb.unit,
        visitsPerYear: pb.defaultVisitsPerYear,
        standardClientRate: pb.setClientRate,
        targetSubRate: pb.targetSubRate,
        directMaterialCostPerUnit: pb.defaultMaterialCostPerUnit,
        bulkMaterialType: pb.isBulkMaterial || null,
      });
    };

    pushLine("pb-mow-1k", takeoffTurf1k);
    pushLine("pb-bed-detail", takeoffBeds1k);
    pushLine("pb-shrub-prune", takeoffShrubs);
    pushLine("pb-irrigation-zone", takeoffZones);

    setBid({ ...bid, scopeItems: [...bid.scopeItems, ...lines] });
    setShowQuickTakeoff(false);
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
    setShowYardModal(false);
  }

  if (!bid || !settings || !fin) {
    return (
      <AppShell>
        <div className="max-w-7xl mx-auto p-8 text-slate-500 text-sm">
          Loading contract worksheet...
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      {/* Clean Worksheet Sub-Header with Unmistakable Home Button */}
      <div className="bg-white border-b border-slate-200 sticky top-[57px] z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold shrink-0"
            >
              <Home className="w-3.5 h-3.5 text-emerald-700" />
              Home
            </Link>
            <span className="font-mono text-xs bg-slate-100 px-2 py-0.5 rounded font-semibold text-slate-600">
              {bid.bidNumber}
            </span>
            <span className="text-xs text-slate-500 hidden sm:inline">
              {saveState === "saving"
                ? "Auto-saving..."
                : saveState === "saved"
                ? "All changes saved"
                : "Ready"}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/calculators"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold"
            >
              <Calculator className="w-3.5 h-3.5 text-emerald-600" />
              Calculators
            </Link>
            <Link
              href={`/bids/${bid.id}/proposal`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-semibold"
            >
              <FileText className="w-3.5 h-3.5" />
              Client Proposal
            </Link>
            <Link
              href={`/bids/${bid.id}/boss-report`}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm"
            >
              <FileCheck2 className="w-3.5 h-3.5" />
              1-Page Boss Report
            </Link>
          </div>
        </div>
      </div>

      {/* Unified 2-Column Worksheet + Sticky Margin Analysis Sidebar (LMN / Aspire Layout) */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT 8 COLUMNS: SINGLE-SCREEN WORKSHEET */}
        <div className="lg:col-span-8 space-y-5">
          {/* 1. Property & Contract Header Card */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 text-sm">
              <div className="sm:col-span-7">
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                  Contract / Estimate Title
                </label>
                <input
                  value={bid.title}
                  onChange={(e) => setBid({ ...bid, title: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-semibold text-slate-900"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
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
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs font-medium"
                >
                  <option value="Annual Commercial Maintenance">
                    Annual Maintenance (12m)
                  </option>
                  <option value="Multi-Year Commercial Contract">
                    Multi-Year Contract (24m)
                  </option>
                  <option value="Commercial Enhancement / Install">
                    Enhancement / Install
                  </option>
                  <option value="Seasonal Cleanup / Snow">
                    Seasonal / Snow
                  </option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                  Months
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

              <div className="sm:col-span-4">
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                  Client / Mgmt Company
                </label>
                <input
                  value={bid.clientName}
                  placeholder="e.g., CBRE / HOA Board"
                  onChange={(e) =>
                    setBid({ ...bid, clientName: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div className="sm:col-span-4">
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                  Property Name
                </label>
                <input
                  value={bid.propertyName}
                  placeholder="e.g., Parkway Office Plaza"
                  onChange={(e) =>
                    setBid({ ...bid, propertyName: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div className="sm:col-span-4">
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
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
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs font-medium"
                >
                  {[
                    "Car Wash",
                    "Hotel / Hospitality",
                    "HOA / Multifamily",
                    "Retail / Shopping Center",
                    "Office Park",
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

              <div className="sm:col-span-9">
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                  Property Street Address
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
                    className="px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold shrink-0 inline-flex items-center gap-1"
                  >
                    <MapPin className="w-3.5 h-3.5 text-emerald-700" />
                    {geocoding ? "..." : "Locate"}
                  </button>
                </div>
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                  Estimator
                </label>
                <input
                  value={bid.estimatorName}
                  onChange={(e) =>
                    setBid({ ...bid, estimatorName: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
            </div>
          </div>

          {/* 2. Scope of Services Worksheet (Clean White LMN/Aspire Grid — No Green Mulch Box!) */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-bold text-base text-slate-900">
                  Scope of Work Worksheet
                </h2>
                <p className="text-xs text-slate-500">
                  Click any Set-Price service below to add it, or use{" "}
                  <strong>Quick Property Takeoff</strong> to fill all recurring
                  measurements at once.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowQuickTakeoff(!showQuickTakeoff)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold"
              >
                <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                Quick Property Takeoff
                {showQuickTakeoff ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            {/* Optional Collapsible Quick Takeoff (Attentive -> LMN style) */}
            {showQuickTakeoff && (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                <div className="text-xs font-bold text-slate-700">
                  Enter Property Measurements → Auto-Build Recurring Maintenance
                  Lines
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 items-end text-xs">
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">
                      Turf (1,000 sq ft)
                    </label>
                    <input
                      type="number"
                      value={takeoffTurf1k}
                      onChange={(e) =>
                        setTakeoffTurf1k(parseFloat(e.target.value) || 0)
                      }
                      className="w-full px-2.5 py-2 bg-white border border-slate-300 rounded-lg tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">
                      Beds (1,000 sq ft)
                    </label>
                    <input
                      type="number"
                      value={takeoffBeds1k}
                      onChange={(e) =>
                        setTakeoffBeds1k(parseFloat(e.target.value) || 0)
                      }
                      className="w-full px-2.5 py-2 bg-white border border-slate-300 rounded-lg tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">
                      Shrubs (Count)
                    </label>
                    <input
                      type="number"
                      value={takeoffShrubs}
                      onChange={(e) =>
                        setTakeoffShrubs(parseFloat(e.target.value) || 0)
                      }
                      className="w-full px-2.5 py-2 bg-white border border-slate-300 rounded-lg tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">
                      Irrig. Zones
                    </label>
                    <input
                      type="number"
                      value={takeoffZones}
                      onChange={(e) =>
                        setTakeoffZones(parseFloat(e.target.value) || 0)
                      }
                      className="w-full px-2.5 py-2 bg-white border border-slate-300 rounded-lg tabular-nums"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={applyQuickTakeoff}
                    className="w-full py-2 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold"
                  >
                    + Populate Lines
                  </button>
                </div>
              </div>
            )}

            {/* 1-Click Set-Price Service Chips */}
            <div className="flex flex-wrap gap-1.5 pt-1">
              {settings.priceBook.map((pb) => (
                <button
                  key={pb.id}
                  type="button"
                  onClick={() => addServiceChip(pb)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-emerald-50 hover:border-emerald-300 text-xs font-medium text-slate-800 transition-colors"
                >
                  <Plus className="w-3 h-3 text-emerald-600" />
                  <span>{pb.name.split("(")[0].trim()}</span>
                  <span className="text-[11px] text-slate-500">
                    (${pb.setClientRate}/{pb.unit})
                  </span>
                </button>
              ))}
            </div>

            {/* Line Items Table */}
            {bid.scopeItems.length === 0 ? (
              <div className="p-8 text-center border border-dashed border-slate-300 rounded-xl text-xs text-slate-500">
                No services in this estimate yet — click any service chip above
                or use <strong>Quick Property Takeoff</strong>.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="text-[11px] uppercase text-slate-500 border-b border-slate-200 bg-slate-50">
                      <th className="py-2 px-2.5">Service</th>
                      <th className="py-2 px-2">Qty</th>
                      <th className="py-2 px-2">Unit</th>
                      <th className="py-2 px-2">Visits</th>
                      <th className="py-2 px-2">Client $/U</th>
                      <th className="py-2 px-2">Sub $/U</th>
                      <th className="py-2 px-2 text-right">Total</th>
                      <th className="py-2 px-2 text-right">Margin</th>
                      <th className="py-2 px-1"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {bid.scopeItems.map((item, idx) => {
                      const comp = fin.lines[idx];
                      return (
                        <tr key={item.id}>
                          <td className="py-2 px-2.5">
                            <input
                              value={item.name}
                              onChange={(e) => {
                                const next = [...bid.scopeItems];
                                next[idx] = { ...item, name: e.target.value };
                                setBid({ ...bid, scopeItems: next });
                              }}
                              className="w-full min-w-[170px] px-2 py-1 border border-slate-200 rounded font-medium text-slate-900"
                            />
                          </td>
                          <td className="py-2 px-2">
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
                              className="w-16 px-2 py-1 border border-slate-200 rounded tabular-nums"
                            />
                          </td>
                          <td className="py-2 px-2 text-slate-500 whitespace-nowrap">
                            {item.unit}
                          </td>
                          <td className="py-2 px-2">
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
                              className="w-14 px-2 py-1 border border-slate-200 rounded tabular-nums"
                            />
                          </td>
                          <td className="py-2 px-2">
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
                              className={`w-16 px-2 py-1 border rounded font-bold tabular-nums ${
                                comp?.isClientRateDiscounted
                                  ? "border-amber-400 bg-amber-50 text-amber-900"
                                  : "border-slate-200 bg-slate-50"
                              }`}
                            />
                          </td>
                          <td className="py-2 px-2">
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
                              className={`w-16 px-2 py-1 border rounded tabular-nums ${
                                comp?.isSubRateOverTarget
                                  ? "border-rose-300 bg-rose-50 font-semibold"
                                  : "border-slate-200"
                              }`}
                            />
                          </td>
                          <td className="py-2 px-2 text-right font-bold text-slate-900 tabular-nums">
                            {formatCurrencyWhole(comp?.lineClientTotal || 0)}
                          </td>
                          <td className="py-2 px-2 text-right font-bold tabular-nums">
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
                          <td className="py-2 px-1 text-right">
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
            )}
          </div>

          {/* 3. Subcontractor, Supply Yard & Contract Expenses (All in One Clean Card) */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold text-base text-slate-900">
                <Handshake className="w-4 h-4 text-emerald-600" />
                Subcontractor, Supply Yard &amp; Job Expenses
              </div>
              <button
                type="button"
                onClick={() => setShowYardModal(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold"
              >
                <MapPin className="w-3.5 h-3.5 text-emerald-700" />
                {bid.logistics.selectedSupplier
                  ? "Change Supply Yard"
                  : "Find Nearest Supply Yard"}
              </button>
            </div>

            {/* Selected Supply Yard Pill (Only shown cleanly if selected) */}
            {bid.logistics.selectedSupplier && (
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-bold text-slate-900">
                    Supply Yard: {bid.logistics.selectedSupplier.name}
                  </span>{" "}
                  <span className="text-slate-500">
                    ({bid.logistics.selectedSupplier.distanceFromJobMiles ?? "?"}{" "}
                    mi to job · {bid.logistics.selectedSupplier.hours})
                  </span>
                  <div className="text-emerald-700 font-semibold flex items-center gap-1 mt-0.5">
                    <Phone className="w-3 h-3" />
                    {bid.logistics.selectedSupplier.phone}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={bid.logistics.materialSupplyMode}
                    onChange={(e) =>
                      setBid({
                        ...bid,
                        logistics: {
                          ...bid.logistics,
                          materialSupplyMode: e.target.value as
                            | "company-direct"
                            | "sub-supplied",
                        },
                      })
                    }
                    className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs bg-white font-medium"
                  >
                    <option value="company-direct">
                      We Direct-Buy Materials (+${bid.logistics.deliveryFeeFlat}{" "}
                      deliv)
                    </option>
                    <option value="sub-supplied">
                      Subcontractor Supplies All
                    </option>
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      setBid({
                        ...bid,
                        logistics: { ...bid.logistics, selectedSupplier: null },
                      })
                    }
                    className="p-1 text-slate-400 hover:text-rose-600"
                    title="Clear Yard"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Subcontractor + Travel Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-600 mb-1">
                  Subcontractor Company
                </label>
                <input
                  value={bid.subcontractor.companyName}
                  placeholder="Subcontractor Name"
                  onChange={(e) =>
                    setBid({
                      ...bid,
                      subcontractor: {
                        ...bid.subcontractor,
                        companyName: e.target.value,
                      },
                    })
                  }
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">
                  Sub Phone
                </label>
                <input
                  value={bid.subcontractor.phone}
                  placeholder="(555) 000-0000"
                  onChange={(e) =>
                    setBid({
                      ...bid,
                      subcontractor: {
                        ...bid.subcontractor,
                        phone: e.target.value,
                      },
                    })
                  }
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">
                  Flat Sub Quote Override ($)
                </label>
                <input
                  type="number"
                  placeholder={`Auto: ${fin.subcontractorLineTotal.toFixed(0)}`}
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
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-lg tabular-nums font-semibold"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-600 mb-1">
                  QA Site Visits / Yr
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
                        siteInspectionVisits: parseInt(e.target.value) || 0,
                      },
                    })
                  }
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">
                  Round-Trip Miles / Visit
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
                  className="w-full px-2.5 py-2 border border-slate-300 rounded-lg tabular-nums"
                />
              </div>
              <div className="flex items-end pb-1">
                <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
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
                    className="rounded border-slate-300 text-emerald-600"
                  />
                  Sub COI / Insurance Verified
                </label>
              </div>
            </div>

            {/* Extra Expenses (COI, Dump Fees, Permits) */}
            <div className="pt-3 border-t border-slate-100 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700">
                  Additional Expenses (COI/Bond, Dump Fees, Permits)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setBid({
                      ...bid,
                      otherExpenses: [
                        ...bid.otherExpenses,
                        {
                          id: `exp-${Date.now()}`,
                          name: "Dump / COI / Permit Expense",
                          category: "Bond / COI / Insurance",
                          cost: 200,
                        },
                      ],
                    })
                  }
                  className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Expense
                </button>
              </div>

              {bid.otherExpenses.map((exp, idx) => (
                <div key={exp.id} className="flex gap-2 items-center text-xs">
                  <input
                    value={exp.name}
                    onChange={(e) => {
                      const next = [...bid.otherExpenses];
                      next[idx] = { ...exp, name: e.target.value };
                      setBid({ ...bid, otherExpenses: next });
                    }}
                    className="flex-1 px-2.5 py-1.5 border border-slate-200 rounded"
                  />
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
                    className="w-28 px-2.5 py-1.5 border border-slate-200 rounded tabular-nums"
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
                    className="text-slate-400 hover:text-rose-600 p-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            {/* Notes & Exclusions */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 text-xs">
              <div>
                <label className="block font-semibold text-slate-600 mb-1">
                  Internal Note for Boss Report
                </label>
                <textarea
                  rows={2}
                  value={bid.notes}
                  onChange={(e) => setBid({ ...bid, notes: e.target.value })}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">
                  Proposal Exclusions
                </label>
                <textarea
                  rows={2}
                  value={bid.exclusions}
                  onChange={(e) =>
                    setBid({ ...bid, exclusions: e.target.value })
                  }
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg"
                />
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT 4 COLUMNS: STICKY LIVE MARGIN & PRICING ANALYSIS PANEL */}
        <div className="lg:col-span-4 lg:sticky lg:top-[112px] space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Live Contract Analysis
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold ${
                  fin.marginHealth === "healthy"
                    ? "bg-emerald-50 text-emerald-800"
                    : fin.marginHealth === "caution"
                    ? "bg-amber-50 text-amber-800"
                    : "bg-rose-50 text-rose-800"
                }`}
              >
                {fin.marginHealth === "healthy" ? (
                  <>
                    <ShieldCheck className="w-3.5 h-3.5" /> On Target
                  </>
                ) : (
                  <>
                    <AlertTriangle className="w-3.5 h-3.5" /> Check Margin
                  </>
                )}
              </span>
            </div>

            {/* Big Contract Price */}
            <div className="bg-slate-900 text-white rounded-xl p-4 tabular-nums">
              <div className="text-[11px] uppercase text-slate-400 font-semibold">
                Contract Price
              </div>
              <div className="text-3xl font-extrabold mt-0.5">
                {formatCurrencyWhole(fin.finalContractPrice)}
              </div>
              {bid.contractMonths > 1 && (
                <div className="text-xs text-emerald-400 font-semibold mt-1">
                  {formatCurrency(fin.monthlyBilling)} / month (
                  {bid.contractMonths} equal payments)
                </div>
              )}
            </div>

            {/* Cost Breakdown */}
            <div className="space-y-2 text-xs tabular-nums">
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-600">Set-Price Book Standard</span>
                <span className="font-bold text-slate-900">
                  {formatCurrency(fin.setPriceBookTotal)}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-600">Subcontractor Payout</span>
                <span className="font-semibold">
                  {formatCurrency(fin.subcontractorFinalCost)} (
                  {fin.subPayoutRatioPercent.toFixed(0)}%)
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-600">Direct Materials &amp; Deliv</span>
                <span className="font-semibold">
                  {formatCurrency(fin.totalDirectMaterialCost)}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-600">QA Travel / Gas + Extra</span>
                <span className="font-semibold">
                  {formatCurrency(
                    fin.totalTravelAndGasCost + fin.otherExpensesCost
                  )}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-600">
                  Overhead ({settings.overheadAdminPercent}%) + Contingency
                </span>
                <span className="font-semibold">
                  {formatCurrency(fin.overheadAdminCost + fin.contingencyCost)}
                </span>
              </div>
            </div>

            {/* Gross & Net Profit */}
            <div className="grid grid-cols-2 gap-2.5 bg-slate-50 p-3 rounded-lg border border-slate-200 text-center tabular-nums">
              <div>
                <div className="text-[10px] uppercase font-bold text-slate-500">
                  Gross Profit
                </div>
                <div className="text-sm font-extrabold text-slate-900 mt-0.5">
                  {formatCurrencyWhole(fin.grossProfit)}
                </div>
                <div className="text-xs font-bold text-emerald-700">
                  {fin.grossMarginPercent.toFixed(1)}% GM
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase font-bold text-slate-500">
                  Net Profit
                </div>
                <div className="text-sm font-extrabold text-emerald-700 mt-0.5">
                  {formatCurrencyWhole(fin.netProfit)}
                </div>
                <div className="text-xs text-slate-600">
                  {fin.netMarginPercent.toFixed(1)}% Net
                </div>
              </div>
            </div>

            {/* Optional Price Override */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Custom Contract Price Override (optional)
              </label>
              <div className="flex gap-1.5">
                <input
                  type="number"
                  placeholder={`Standard: ${fin.setPriceBookTotal.toFixed(0)}`}
                  value={bid.customContractPrice ?? ""}
                  onChange={(e) =>
                    setBid({
                      ...bid,
                      customContractPrice: e.target.value
                        ? parseFloat(e.target.value)
                        : null,
                    })
                  }
                  className="flex-1 px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs font-bold tabular-nums"
                />
                {bid.customContractPrice ? (
                  <button
                    type="button"
                    onClick={() => setBid({ ...bid, customContractPrice: null })}
                    className="px-2.5 py-1.5 text-xs bg-slate-100 rounded-lg font-semibold"
                  >
                    Reset
                  </button>
                ) : null}
              </div>
            </div>

            {/* Guardrail Warnings */}
            {fin.alerts.length > 0 && (
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-2.5 text-[11px] text-amber-900 space-y-1">
                <div className="font-bold flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                  Guardrail Flags
                </div>
                <ul className="list-disc pl-4 space-y-0.5">
                  {fin.alerts.map((a, i) => (
                    <li key={i}>{a.message}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Primary Workflow Actions */}
            <div className="space-y-2 pt-1">
              <Link
                href={`/bids/${bid.id}/boss-report`}
                className="w-full inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2.5 rounded-lg text-xs sm:text-sm shadow-sm"
              >
                <FileCheck2 className="w-4 h-4" />
                Open 1-Page Boss Report
              </Link>

              <button
                type="button"
                onClick={() =>
                  saveImmediate({ status: "Pending Boss Review" })
                }
                className="w-full inline-flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold py-2 rounded-lg text-xs"
              >
                {bid.status === "Pending Boss Review" ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    Marked Ready for Boss Review
                  </>
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5" />
                    Mark Pending Boss Review
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Modal Drawer for Finding Nearest Rock & Mulch Supply Yard */}
      {showYardModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-4xl w-full max-h-[90vh] overflow-y-auto p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="font-bold text-base text-slate-900">
                  Select Nearest Supply Yard to {bid.jobAddress}
                </h3>
                <p className="text-xs text-slate-500">
                  Pulls phone number, hours, and distance straight onto this
                  contract and the 1-Page Boss Report.
                </p>
              </div>
              <button
                onClick={() => setShowYardModal(false)}
                className="p-2 rounded-lg hover:bg-slate-100 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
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
    </AppShell>
  );
}
