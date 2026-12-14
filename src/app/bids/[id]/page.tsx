"use client";

import { use, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Copy,
  FileCheck2,
  FileText,
  Handshake,
  Home,
  MapPin,
  Phone,
  Plus,
  Send,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { SmartNumberInput } from "@/components/SmartNumberInput";
import { SupplierFinderPanel } from "@/components/SupplierFinderPanel";
import {
  encodeShareSnapshot,
  loadSingleBid,
  saveBidEverywhere,
} from "@/lib/clientStore";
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
  const [notFound, setNotFound] = useState(false);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">(
    "idle"
  );
  const [geocoding, setGeocoding] = useState(false);
  const [geoMessage, setGeoMessage] = useState("");
  const [showYardModal, setShowYardModal] = useState(false);
  const [copiedBossText, setCopiedBossText] = useState(false);

  const loadedRef = useRef(false);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    loadSingleBid(id).then(({ bid: loadedBid, settings: loadedSettings }) => {
      setSettings(loadedSettings);
      if (!loadedBid) {
        setNotFound(true);
        return;
      }
      setBid(loadedBid);
      setTimeout(() => {
        loadedRef.current = true;
      }, 150);
    });
  }, [id]);

  // Smooth auto-save to both localStorage and Server API
  useEffect(() => {
    if (!loadedRef.current || !bid) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    setSaveState("saving");
    saveTimerRef.current = setTimeout(async () => {
      await saveBidEverywhere(bid);
      setSaveState("saved");
    }, 450);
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
    setBid(payload);
    setSaveState("saving");
    await saveBidEverywhere(payload);
    setSaveState("saved");
  }

  async function handleGeocodeJob() {
    if (!bid || !bid.jobAddress.trim()) return;
    setGeocoding(true);
    setGeoMessage("");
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
        setGeoMessage("Address pinned — ready to find closest supply yards.");
      } else {
        setGeoMessage("Add city & state to locate address.");
      }
    } finally {
      setGeocoding(false);
    }
  }

  function addServiceFromBook(pb: PriceBookItem) {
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

  function addCustomItem() {
    if (!bid) return;
    const newItem: BidScopeItem = {
      id: `sc-custom-${Date.now()}`,
      name: "Custom Commercial Service",
      category: "Custom",
      quantity: 1,
      unit: "Job",
      visitsPerYear: 1,
      standardClientRate: 450,
      targetSubRate: 280,
      directMaterialCostPerUnit: 0,
      bulkMaterialType: null,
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
    setShowYardModal(false);
  }

  function getBossShareUrl(): string {
    if (typeof window === "undefined" || !bid || !settings) return "";
    const token = encodeShareSnapshot({ bid, settings });
    return `${window.location.origin}/bids/${bid.id}/boss-report${
      token ? `?d=${token}` : ""
    }`;
  }

  function handleCopyTextForBoss() {
    if (!bid || !fin) return;
    const url = getBossShareUrl();
    const summary = [
      `HARRISON LANDSCAPE PRO — BID FOR REVIEW`,
      `Property: ${bid.propertyName || bid.title} (${bid.propertyType})`,
      `Address: ${bid.jobAddress}`,
      `Client Price: ${formatCurrencyWhole(fin.finalContractPrice)}${
        bid.contractMonths > 1
          ? ` (${formatCurrencyWhole(fin.monthlyBilling)}/mo)`
          : ""
      }`,
      `Sub + All Costs: ${formatCurrencyWhole(fin.totalAllInCost)} | Net Profit: ${formatCurrencyWhole(
        fin.netProfit
      )} (${fin.grossMarginPercent.toFixed(1)}% GM)`,
      `1-Page Boss Report: ${url}`,
    ].join("\n");
    navigator.clipboard.writeText(summary);
    setCopiedBossText(true);
    setTimeout(() => setCopiedBossText(false), 2500);
  }

  if (notFound) {
    return (
      <AppShell>
        <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
          <h1 className="text-xl font-bold text-slate-900">
            Estimate Not Found
          </h1>
          <p className="text-sm text-slate-600">
            This estimate may have been deleted or created on another device.
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold"
          >
            <Home className="w-4 h-4" />
            Return to Home
          </Link>
        </div>
      </AppShell>
    );
  }

  if (!bid || !settings || !fin) {
    return (
      <AppShell>
        <div className="max-w-7xl mx-auto p-8 text-slate-500 text-sm">
          Opening estimate...
        </div>
      </AppShell>
    );
  }

  const bossReportHref = `/bids/${bid.id}/boss-report`;
  const proposalHref = `/bids/${bid.id}/proposal`;

  return (
    <AppShell>
      {/* Top Action Bar */}
      <div className="bg-white border-b border-slate-200 sticky top-[57px] z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold"
            >
              <Home className="w-3.5 h-3.5 text-emerald-700" />
              Home
            </Link>
            <span className="font-mono text-xs bg-slate-100 px-2 py-0.5 rounded font-semibold text-slate-600">
              {bid.bidNumber}
            </span>
            <span className="text-xs text-slate-500">
              {saveState === "saving" ? "Saving..." : "Saved"}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/calculators"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold"
            >
              <Calculator className="w-3.5 h-3.5 text-emerald-600" />
              Calculators
            </Link>
            <Link
              href={proposalHref}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-semibold"
            >
              <FileText className="w-3.5 h-3.5" />
              Client Proposal
            </Link>
            <Link
              href={bossReportHref}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm"
            >
              <FileCheck2 className="w-3.5 h-3.5" />
              1-Page Boss Report
            </Link>
          </div>
        </div>
      </div>

      {/* Main 2-Column Layout */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT 8 COLS: SIMPLE 3-STEP ESTIMATE WORKSHEET */}
        <div className="lg:col-span-8 space-y-5">
          {/* STEP 1: PROPERTY & CONTRACT INFO */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              Step 1 · Property &amp; Contract Info
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 text-sm">
              <div className="sm:col-span-5">
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Property Name
                </label>
                <input
                  value={bid.propertyName}
                  placeholder="e.g., ShineTime Car Wash #4"
                  onChange={(e) =>
                    setBid({ ...bid, propertyName: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-semibold"
                />
              </div>

              <div className="sm:col-span-4">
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
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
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

              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Billing Schedule
                </label>
                <select
                  value={
                    bid.contractMonths === 1
                      ? "1"
                      : bid.contractMonths === 24
                      ? "24"
                      : bid.contractMonths === 36
                      ? "36"
                      : "12"
                  }
                  onChange={(e) => {
                    const mos = Number(e.target.value);
                    const ct: ContractType =
                      mos === 1
                        ? "Commercial Enhancement / Install"
                        : mos >= 24
                        ? "Multi-Year Commercial Contract"
                        : "Annual Commercial Maintenance";
                    setBid({
                      ...bid,
                      contractMonths: mos,
                      contractType: ct,
                    });
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="12">12 Months (Annual)</option>
                  <option value="24">24 Months (2-Year)</option>
                  <option value="36">36 Months (3-Year)</option>
                  <option value="1">One-Time Project</option>
                </select>
              </div>

              <div className="sm:col-span-8">
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Property Street Address
                </label>
                <div className="flex gap-2">
                  <input
                    value={bid.jobAddress}
                    placeholder="Street, City, State, Zip"
                    onChange={(e) =>
                      setBid({ ...bid, jobAddress: e.target.value })
                    }
                    className="flex-1 px-3 py-2 border border-slate-300 rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={handleGeocodeJob}
                    disabled={geocoding}
                    className="px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold shrink-0 inline-flex items-center gap-1"
                  >
                    <MapPin className="w-3.5 h-3.5 text-emerald-700" />
                    {geocoding ? "Locating..." : "Pin Address"}
                  </button>
                </div>
                {geoMessage && (
                  <div className="text-[11px] text-emerald-700 font-medium mt-1">
                    {geoMessage}
                  </div>
                )}
              </div>

              <div className="sm:col-span-4">
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Client / Contact
                </label>
                <input
                  value={bid.clientName}
                  placeholder="Owner or Mgmt Co."
                  onChange={(e) =>
                    setBid({ ...bid, clientName: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div className="sm:col-span-8">
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Estimate Title
                </label>
                <input
                  value={bid.title}
                  onChange={(e) => setBid({ ...bid, title: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div className="sm:col-span-4">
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
            </div>
          </div>

          {/* STEP 2: SERVICES & SET-PRICE TABLE */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                  Step 2 · Services &amp; Pricing
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Click a service below to add it with your standard company
                  rates, or click <strong>+ Custom Item</strong>.
                </p>
              </div>

              <button
                type="button"
                onClick={addCustomItem}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" /> Custom Item
              </button>
            </div>

            {/* 1-Click Price Book Buttons */}
            <div className="flex flex-wrap gap-1.5">
              {settings.priceBook.map((pb) => (
                <button
                  key={pb.id}
                  type="button"
                  onClick={() => addServiceFromBook(pb)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-emerald-50 hover:border-emerald-400 text-xs font-medium text-slate-800 transition-colors"
                >
                  <Plus className="w-3 h-3 text-emerald-600" />
                  <span>{pb.name.split("(")[0].trim()}</span>
                  <span className="text-[11px] text-slate-500">
                    (${pb.setClientRate}/{pb.unit})
                  </span>
                </button>
              ))}
            </div>

            {bid.scopeItems.length === 0 ? (
              <div className="p-8 text-center border border-dashed border-slate-300 rounded-xl text-xs text-slate-500">
                Click any service button above to start building your quote.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="text-[11px] uppercase text-slate-500 border-b border-slate-200 bg-slate-50">
                      <th className="py-2 px-2.5">Service</th>
                      <th className="py-2 px-2">Qty</th>
                      <th className="py-2 px-2">Unit</th>
                      <th className="py-2 px-2">Visits/Yr</th>
                      <th className="py-2 px-2">Your Rate ($)</th>
                      <th className="py-2 px-2">Sub Rate ($)</th>
                      <th className="py-2 px-2 text-right">Client Price</th>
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
                              className="w-full min-w-[175px] px-2 py-1.5 border border-slate-200 rounded font-medium text-slate-900"
                            />
                          </td>
                          <td className="py-2 px-2">
                            <SmartNumberInput
                              min={0}
                              value={item.quantity}
                              onChange={(val) => {
                                const next = [...bid.scopeItems];
                                next[idx] = { ...item, quantity: val };
                                setBid({ ...bid, scopeItems: next });
                              }}
                              className="w-16 px-2 py-1.5 border border-slate-200 rounded tabular-nums"
                            />
                          </td>
                          <td className="py-2 px-2">
                            <input
                              value={item.unit}
                              onChange={(e) => {
                                const next = [...bid.scopeItems];
                                next[idx] = { ...item, unit: e.target.value };
                                setBid({ ...bid, scopeItems: next });
                              }}
                              className="w-20 px-1.5 py-1.5 border border-transparent hover:border-slate-200 rounded text-slate-600"
                            />
                          </td>
                          <td className="py-2 px-2">
                            <SmartNumberInput
                              min={1}
                              step={1}
                              value={item.visitsPerYear}
                              onChange={(val) => {
                                const next = [...bid.scopeItems];
                                next[idx] = {
                                  ...item,
                                  visitsPerYear: Math.max(1, Math.round(val)),
                                };
                                setBid({ ...bid, scopeItems: next });
                              }}
                              className="w-14 px-2 py-1.5 border border-slate-200 rounded tabular-nums"
                            />
                          </td>
                          <td className="py-2 px-2">
                            <SmartNumberInput
                              min={0}
                              value={
                                item.overrideClientRate ??
                                item.standardClientRate
                              }
                              onChange={(val) => {
                                const next = [...bid.scopeItems];
                                next[idx] = {
                                  ...item,
                                  overrideClientRate:
                                    Math.abs(val - item.standardClientRate) <
                                    0.001
                                      ? null
                                      : val,
                                };
                                setBid({ ...bid, scopeItems: next });
                              }}
                              className={`w-16 px-2 py-1.5 border rounded font-bold tabular-nums ${
                                comp?.isClientRateDiscounted
                                  ? "border-amber-400 bg-amber-50 text-amber-900"
                                  : "border-slate-200 bg-slate-50"
                              }`}
                            />
                          </td>
                          <td className="py-2 px-2">
                            <SmartNumberInput
                              min={0}
                              value={item.actualSubRate ?? item.targetSubRate}
                              onChange={(val) => {
                                const next = [...bid.scopeItems];
                                next[idx] = {
                                  ...item,
                                  actualSubRate:
                                    Math.abs(val - item.targetSubRate) < 0.001
                                      ? null
                                      : val,
                                };
                                setBid({ ...bid, scopeItems: next });
                              }}
                              className={`w-16 px-2 py-1.5 border rounded tabular-nums ${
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

          {/* STEP 3: SUBCONTRACTOR, ROCK/MULCH YARD, GAS & EXTRA EXPENSES */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                  Step 3 · Subcontractor, Rock/Mulch Yard &amp; Job Costs
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Account for subcontractor pay, nearest material supply yard,
                  gas/travel, and extra fees.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowYardModal(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold"
              >
                <MapPin className="w-3.5 h-3.5 text-emerald-700" />
                {bid.logistics.selectedSupplier
                  ? "Change Rock / Mulch Yard"
                  : "Find Closest Rock / Mulch Yard"}
              </button>
            </div>

            {/* Selected Supply Yard Box */}
            {bid.logistics.selectedSupplier && (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="space-y-0.5">
                  <div className="font-bold text-slate-900">
                    Closest Supply Yard: {bid.logistics.selectedSupplier.name} (
                    {bid.logistics.selectedSupplier.distanceFromJobMiles ?? "?"}{" "}
                    mi from job)
                  </div>
                  <div className="text-slate-600">
                    Hours: {bid.logistics.selectedSupplier.hours}
                  </div>
                  <a
                    href={`tel:${bid.logistics.selectedSupplier.phone.replace(
                      /[^\d+]/g,
                      ""
                    )}`}
                    className="text-emerald-700 font-bold inline-flex items-center gap-1 hover:underline"
                  >
                    <Phone className="w-3 h-3" />
                    {bid.logistics.selectedSupplier.phone}
                  </a>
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
                    className="px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white font-semibold"
                  >
                    <option value="company-direct">
                      We Buy Material Direct (+${bid.logistics.deliveryFeeFlat}{" "}
                      delivery)
                    </option>
                    <option value="sub-supplied">
                      Subcontractor Includes Material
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
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Subcontractor Details */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-600 mb-1">
                  <Handshake className="w-3.5 h-3.5 inline mr-1 text-slate-400" />
                  Subcontractor Name
                </label>
                <input
                  value={bid.subcontractor.companyName}
                  placeholder="Local Subcontractor LLC"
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
                <label className="block font-semibold text-slate-600 mb-1">
                  Subcontractor Phone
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
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-600 mb-1">
                  Flat Sub Bid Override ($ Total)
                </label>
                <SmartNumberInput
                  allowNull
                  min={0}
                  placeholder={`Table total: $${fin.subcontractorLineTotal.toFixed(0)}`}
                  value={bid.subcontractor.lumpSumQuoteOverride}
                  onChange={() => {}}
                  onNullableChange={(val) =>
                    setBid({
                      ...bid,
                      subcontractor: {
                        ...bid.subcontractor,
                        lumpSumQuoteOverride: val,
                      },
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums font-bold"
                />
              </div>
            </div>

            {/* Gas, Travel & Mileage */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs pt-3 border-t border-slate-100">
              <div>
                <label className="block font-semibold text-slate-600 mb-1">
                  Site Check Visits / Yr
                </label>
                <SmartNumberInput
                  min={0}
                  step={1}
                  value={bid.logistics.siteInspectionVisits}
                  onChange={(val) =>
                    setBid({
                      ...bid,
                      logistics: {
                        ...bid.logistics,
                        siteInspectionVisits: Math.round(val),
                      },
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-600 mb-1">
                  Round-Trip Miles
                </label>
                <SmartNumberInput
                  min={0}
                  value={bid.logistics.roundTripInspectionMiles}
                  onChange={(val) =>
                    setBid({
                      ...bid,
                      logistics: {
                        ...bid.logistics,
                        roundTripInspectionMiles: val,
                      },
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-600 mb-1">
                  Or Flat Gas / Travel ($)
                </label>
                <SmartNumberInput
                  allowNull
                  min={0}
                  placeholder={`Auto: $${(
                    fin.inspectionMilesTotal * settings.irsMileageRate
                  ).toFixed(0)}`}
                  value={bid.logistics.gasAllowanceOverride}
                  onChange={() => {}}
                  onNullableChange={(val) =>
                    setBid({
                      ...bid,
                      logistics: {
                        ...bid.logistics,
                        gasAllowanceOverride: val,
                      },
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums"
                />
              </div>

              <div className="flex items-end pb-2">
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
                  Sub Insurance / COI Verified
                </label>
              </div>
            </div>

            {/* Extra Expenses */}
            <div className="pt-3 border-t border-slate-100 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700">
                  Other Expenses (Dump Fees, Insurance/COI, Permits, Rentals)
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
                          name: "Dump / Insurance / Permit Cost",
                          category: "Bond / COI / Insurance",
                          cost: 150,
                        },
                      ],
                    })
                  }
                  className="text-xs font-bold text-emerald-700 hover:text-emerald-800 inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Cost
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
                  <SmartNumberInput
                    min={0}
                    value={exp.cost}
                    onChange={(val) => {
                      const next = [...bid.otherExpenses];
                      next[idx] = { ...exp, cost: val };
                      setBid({ ...bid, otherExpenses: next });
                    }}
                    className="w-28 px-2.5 py-1.5 border border-slate-200 rounded tabular-nums font-semibold"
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
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-slate-100 text-xs">
              <div>
                <label className="block font-semibold text-slate-600 mb-1">
                  Note for Boss (shown on 1-Page Boss Report)
                </label>
                <textarea
                  rows={2}
                  value={bid.notes}
                  placeholder="Any context the boss needs to know..."
                  onChange={(e) => setBid({ ...bid, notes: e.target.value })}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">
                  Client Proposal Exclusions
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

        {/* RIGHT 4 COLS: STICKY AT-A-GLANCE DEAL SUMMARY */}
        <div className="lg:col-span-4 lg:sticky lg:top-[112px] space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Deal Summary
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold ${
                  fin.marginHealth === "healthy"
                    ? "bg-emerald-50 text-emerald-800"
                    : fin.marginHealth === "caution"
                    ? "bg-amber-50 text-amber-800"
                    : "bg-rose-50 text-rose-800"
                }`}
              >
                {fin.marginHealth === "healthy" ? (
                  <>
                    <ShieldCheck className="w-3.5 h-3.5" /> Good Margin
                  </>
                ) : (
                  <>
                    <AlertTriangle className="w-3.5 h-3.5" /> Low Margin
                  </>
                )}
              </span>
            </div>

            {/* Client Price Hero */}
            <div className="bg-slate-900 text-white rounded-xl p-4 tabular-nums">
              <div className="text-[11px] uppercase text-slate-400 font-semibold">
                Total Client Price
              </div>
              <div className="text-3xl font-extrabold mt-0.5">
                {formatCurrencyWhole(fin.finalContractPrice)}
              </div>
              {bid.contractMonths > 1 && (
                <div className="text-sm text-emerald-400 font-bold mt-1">
                  {formatCurrency(fin.monthlyBilling)} / month (
                  {bid.contractMonths} mos)
                </div>
              )}
            </div>

            {/* Every Expense Listed Cleanly */}
            <div className="space-y-2 text-xs tabular-nums">
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-600">Standard Price Book</span>
                <span className="font-bold text-slate-900">
                  {formatCurrency(fin.setPriceBookTotal)}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-600">Subcontractor Pay</span>
                <span className="font-semibold">
                  {formatCurrency(fin.subcontractorFinalCost)}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-600">Materials &amp; Delivery</span>
                <span className="font-semibold">
                  {formatCurrency(fin.totalDirectMaterialCost)}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-600">Gas &amp; Travel</span>
                <span className="font-semibold">
                  {formatCurrency(fin.totalTravelAndGasCost)}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-600">Other Costs</span>
                <span className="font-semibold">
                  {formatCurrency(fin.otherExpensesCost)}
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

            {/* Bottom-Line Profit */}
            <div className="grid grid-cols-2 gap-2.5 bg-emerald-50/60 p-3 rounded-lg border border-emerald-200 text-center tabular-nums">
              <div>
                <div className="text-[10px] uppercase font-bold text-slate-600">
                  Gross Profit
                </div>
                <div className="text-base font-extrabold text-slate-900 mt-0.5">
                  {formatCurrencyWhole(fin.grossProfit)}
                </div>
                <div className="text-xs font-bold text-emerald-700">
                  {fin.grossMarginPercent.toFixed(1)}%
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase font-bold text-slate-600">
                  Net Profit
                </div>
                <div className="text-base font-extrabold text-emerald-800 mt-0.5">
                  {formatCurrencyWhole(fin.netProfit)}
                </div>
                <div className="text-xs font-semibold text-slate-700">
                  {fin.netMarginPercent.toFixed(1)}% Net
                </div>
              </div>
            </div>

            {/* Custom Price Override */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Override Final Price (leave blank for standard price)
              </label>
              <div className="flex gap-1.5">
                <SmartNumberInput
                  allowNull
                  min={0}
                  placeholder={`Standard: $${fin.setPriceBookTotal.toFixed(0)}`}
                  value={bid.customContractPrice}
                  onChange={() => {}}
                  onNullableChange={(val) =>
                    setBid({ ...bid, customContractPrice: val })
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

            {fin.alerts.length > 0 && (
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-2.5 text-[11px] text-amber-900 space-y-1">
                <div className="font-bold flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                  Pricing Alerts
                </div>
                <ul className="list-disc pl-4 space-y-0.5">
                  {fin.alerts.map((a, i) => (
                    <li key={i}>{a.message}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Big Send-to-Boss Buttons */}
            <div className="space-y-2 pt-1">
              <Link
                href={bossReportHref}
                className="w-full inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2.5 rounded-lg text-sm shadow-sm"
              >
                <FileCheck2 className="w-4 h-4" />
                Open 1-Page Boss Report
              </Link>

              <button
                type="button"
                onClick={handleCopyTextForBoss}
                className="w-full inline-flex items-center justify-center gap-2 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 font-semibold py-2 rounded-lg text-xs"
              >
                <Copy className="w-3.5 h-3.5 text-emerald-700" />
                {copiedBossText
                  ? "Copied Summary + Link for Boss!"
                  : "Copy Text + Link for Boss"}
              </button>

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
                    Marked Waiting on Boss
                  </>
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5" />
                    Mark Waiting on Boss
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Supply Yard Finder Modal */}
      {showYardModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-4xl w-full max-h-[90vh] overflow-y-auto p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="font-bold text-base text-slate-900">
                  Closest Rock &amp; Mulch Yards to {bid.jobAddress}
                </h3>
                <p className="text-xs text-slate-500">
                  Shows road distance from property, phone number, and store
                  hours.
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
