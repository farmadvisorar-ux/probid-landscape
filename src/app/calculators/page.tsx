"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Calculator,
  CheckCircle2,
  Home,
  Layers,
  Ruler,
  Sparkles,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { SmartNumberInput } from "@/components/SmartNumberInput";
import { loadAllData, saveBidEverywhere } from "@/lib/clientStore";
import { calculateCubicYards, calculateRockTons } from "@/lib/pricing";
import { Bid, BidScopeItem, CompanySettings } from "@/types";

export default function CalculatorsPage() {
  const router = useRouter();
  const [bids, setBids] = useState<Bid[]>([]);
  const [settings, setSettings] = useState<CompanySettings | null>(null);
  const [targetBidId, setTargetBidId] = useState<string>("");
  const [addedMsg, setAddedMsg] = useState<string>("");

  const [mulchSqFt, setMulchSqFt] = useState(3240);
  const [mulchDepth, setMulchDepth] = useState(3);
  const [mulchWaste, setMulchWaste] = useState(10);
  const [mulchKind, setMulchKind] = useState<"mulch" | "soil">("mulch");

  const [rockSqFt, setRockSqFt] = useState(1500);
  const [rockDepth, setRockDepth] = useState(3);
  const [rockDensity, setRockDensity] = useState(1.4);
  const [rockWaste] = useState(10);

  const [acres, setAcres] = useState(3.5);

  const [bedAreaColor, setBedAreaColor] = useState(400);
  const [spacingInches, setSpacingInches] = useState(8);

  useEffect(() => {
    loadAllData().then((db) => {
      setBids(db.bids);
      setSettings(db.settings);
      if (db.bids[0]?.id) setTargetBidId(db.bids[0].id);
    });
  }, []);

  const computedCY = calculateCubicYards(mulchSqFt, mulchDepth, mulchWaste);
  const computedTons = calculateRockTons(
    rockSqFt,
    rockDepth,
    rockWaste,
    rockDensity
  );
  const turfSqFt = Math.round(acres * 43560);
  const turfUnits1k = Math.round((turfSqFt / 1000) * 10) / 10;

  const plantsNeeded =
    spacingInches > 0
      ? Math.ceil((bedAreaColor * 144) / (spacingInches * spacingInches))
      : 0;
  const flats18 = Math.ceil(plantsNeeded / 18);

  async function sendLineToBid(
    type: "mulch" | "soil" | "rock" | "turf" | "color"
  ) {
    if (!targetBidId || !settings) return;
    const bid = bids.find((b) => b.id === targetBidId);
    if (!bid) return;

    let newItem: BidScopeItem;

    if (type === "mulch" || type === "soil") {
      const pb = settings.priceBook.find((p) => p.isBulkMaterial === type);
      newItem = {
        id: `sc-${Date.now()}`,
        priceBookId: pb?.id,
        name:
          type === "mulch"
            ? `Hardwood Mulch Installed (${mulchSqFt.toLocaleString()} sq ft @ ${mulchDepth}")`
            : `Screened Topsoil Installed (${mulchSqFt.toLocaleString()} sq ft @ ${mulchDepth}")`,
        category: "Beds & Mulch",
        quantity: computedCY,
        unit: "CY",
        visitsPerYear: 1,
        standardClientRate: pb?.setClientRate ?? 115,
        targetSubRate: pb?.targetSubRate ?? 42,
        directMaterialCostPerUnit: pb?.defaultMaterialCostPerUnit ?? 36,
        bulkMaterialType: type,
      };
    } else if (type === "rock") {
      const pb = settings.priceBook.find((p) => p.isBulkMaterial === "rock");
      newItem = {
        id: `sc-${Date.now()}`,
        priceBookId: pb?.id,
        name: `Commercial River Rock / Gravel (${rockSqFt.toLocaleString()} sq ft @ ${rockDepth}")`,
        category: "Rock & Hardscape",
        quantity: computedTons,
        unit: "Ton",
        visitsPerYear: 1,
        standardClientRate: pb?.setClientRate ?? 245,
        targetSubRate: pb?.targetSubRate ?? 85,
        directMaterialCostPerUnit: pb?.defaultMaterialCostPerUnit ?? 74,
        bulkMaterialType: "rock",
      };
    } else if (type === "turf") {
      const pb = settings.priceBook.find((p) => p.id === "pb-mow-1k");
      newItem = {
        id: `sc-${Date.now()}`,
        priceBookId: pb?.id,
        name: `Commercial Turf Mowing (${acres} Acres / ${turfSqFt.toLocaleString()} sq ft)`,
        category: "Turf Maintenance",
        quantity: turfUnits1k,
        unit: "1,000 sq ft",
        visitsPerYear: pb?.defaultVisitsPerYear ?? 36,
        standardClientRate: pb?.setClientRate ?? 6.5,
        targetSubRate: pb?.targetSubRate ?? 4.1,
        directMaterialCostPerUnit: 0,
        bulkMaterialType: null,
      };
    } else {
      const pb = settings.priceBook.find((p) => p.id === "pb-seasonal-color");
      newItem = {
        id: `sc-${Date.now()}`,
        priceBookId: pb?.id,
        name: `Seasonal Color Rotation (${bedAreaColor} sq ft @ ${spacingInches}" spacing)`,
        category: "Irrigation & Seasonal",
        quantity: flats18,
        unit: "Flat (18ct)",
        visitsPerYear: 2,
        standardClientRate: pb?.setClientRate ?? 68,
        targetSubRate: pb?.targetSubRate ?? 18,
        directMaterialCostPerUnit: pb?.defaultMaterialCostPerUnit ?? 22,
        bulkMaterialType: null,
      };
    }

    const updated = await saveBidEverywhere({
      ...bid,
      scopeItems: [...bid.scopeItems, newItem],
    });
    setBids((prev) => prev.map((b) => (b.id === bid.id ? updated : b)));
    setAddedMsg(
      `Added "${newItem.name}" to ${bid.propertyName || bid.title}`
    );
    setTimeout(() => setAddedMsg(""), 3000);
  }

  return (
    <AppShell>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
              <Link
                href="/"
                className="inline-flex items-center gap-1 hover:text-slate-900 font-semibold"
              >
                <Home className="w-3.5 h-3.5" /> Home
              </Link>
              <span>/</span>
              <span>Calculators</span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900">
              Takeoff &amp; Material Calculators
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Convert acres, square footage, mulch cubic yards, rock tons, and
              flower flats — add directly to any estimate.
            </p>
          </div>

          {bids.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-sm flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-slate-600">
                Add to estimate:
              </span>
              <select
                value={targetBidId}
                onChange={(e) => setTargetBidId(e.target.value)}
                className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs font-semibold bg-white max-w-[230px]"
              >
                {bids.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.bidNumber} — {b.propertyName || b.title}
                  </option>
                ))}
              </select>
              {targetBidId && (
                <button
                  onClick={() => router.push(`/bids/${targetBidId}`)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-800"
                >
                  Open <ArrowRight className="w-3 h-3" />
                </button>
              )}
            </div>
          )}
        </div>

        {addedMsg && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 px-4 py-3 rounded-xl text-xs font-semibold flex items-center justify-between">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              {addedMsg}
            </span>
            {targetBidId && (
              <Link
                href={`/bids/${targetBidId}`}
                className="underline font-bold"
              >
                Open Estimate →
              </Link>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex items-center gap-2 font-bold text-slate-900">
              <Ruler className="w-4 h-4 text-emerald-600" />
              Turf Acres ↔ 1,000 Sq Ft Converter
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Turf Area (Acres)
              </label>
              <SmartNumberInput
                min={0}
                value={acres}
                onChange={setAcres}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums text-sm"
              />
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 flex items-center justify-between tabular-nums">
              <div>
                <div className="text-[11px] uppercase font-semibold text-slate-500">
                  Mowing Units (1,000 sq ft)
                </div>
                <div className="text-xl font-extrabold text-slate-900">
                  {turfUnits1k}{" "}
                  <span className="text-xs font-normal text-slate-500">
                    ({turfSqFt.toLocaleString()} sq ft)
                  </span>
                </div>
              </div>
              <button
                onClick={() => sendLineToBid("turf")}
                disabled={!targetBidId}
                className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shrink-0"
              >
                + Add to Estimate
              </button>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-slate-900">
                <Layers className="w-4 h-4 text-emerald-600" />
                Mulch &amp; Topsoil (Cubic Yards)
              </div>
              <select
                value={mulchKind}
                onChange={(e) =>
                  setMulchKind(e.target.value as "mulch" | "soil")
                }
                className="px-2.5 py-1 border border-slate-300 rounded-lg text-xs font-semibold"
              >
                <option value="mulch">Hardwood Mulch</option>
                <option value="soil">Topsoil</option>
              </select>
            </div>
            <div className="grid grid-cols-3 gap-3 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Area (Sq Ft)
                </label>
                <SmartNumberInput
                  min={0}
                  value={mulchSqFt}
                  onChange={setMulchSqFt}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Depth (In.)
                </label>
                <SmartNumberInput
                  min={0}
                  value={mulchDepth}
                  onChange={setMulchDepth}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Waste %
                </label>
                <SmartNumberInput
                  min={0}
                  value={mulchWaste}
                  onChange={setMulchWaste}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums"
                />
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 flex items-center justify-between tabular-nums">
              <div>
                <div className="text-[11px] uppercase font-semibold text-slate-500">
                  Cubic Yards Needed
                </div>
                <div className="text-xl font-extrabold text-slate-900">
                  {computedCY} CY
                </div>
              </div>
              <button
                onClick={() => sendLineToBid(mulchKind)}
                disabled={!targetBidId}
                className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shrink-0"
              >
                + Add to Estimate
              </button>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex items-center gap-2 font-bold text-slate-900">
              <Calculator className="w-4 h-4 text-emerald-600" />
              Rock &amp; Gravel (Tons)
            </div>
            <div className="grid grid-cols-3 gap-3 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Area (Sq Ft)
                </label>
                <SmartNumberInput
                  min={0}
                  value={rockSqFt}
                  onChange={setRockSqFt}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Depth (In.)
                </label>
                <SmartNumberInput
                  min={0}
                  value={rockDepth}
                  onChange={setRockDepth}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Tons / CY
                </label>
                <SmartNumberInput
                  min={0.5}
                  value={rockDensity}
                  onChange={setRockDensity}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums"
                />
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 flex items-center justify-between tabular-nums">
              <div>
                <div className="text-[11px] uppercase font-semibold text-slate-500">
                  Tons Needed (+10% waste)
                </div>
                <div className="text-xl font-extrabold text-slate-900">
                  {computedTons} Tons
                </div>
              </div>
              <button
                onClick={() => sendLineToBid("rock")}
                disabled={!targetBidId}
                className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shrink-0"
              >
                + Add to Estimate
              </button>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex items-center gap-2 font-bold text-slate-900">
              <Sparkles className="w-4 h-4 text-emerald-600" />
              Seasonal Color Flats (18-Count)
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Bed Area (Sq Ft)
                </label>
                <SmartNumberInput
                  min={0}
                  value={bedAreaColor}
                  onChange={setBedAreaColor}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Plant Spacing
                </label>
                <select
                  value={spacingInches}
                  onChange={(e) => setSpacingInches(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                >
                  <option value={6}>6&quot; Spacing</option>
                  <option value={8}>8&quot; Spacing (Standard)</option>
                  <option value={10}>10&quot; Spacing</option>
                  <option value={12}>12&quot; Spacing</option>
                </select>
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 flex items-center justify-between tabular-nums">
              <div>
                <div className="text-[11px] uppercase font-semibold text-slate-500">
                  Flats Needed ({plantsNeeded.toLocaleString()} plants)
                </div>
                <div className="text-xl font-extrabold text-slate-900">
                  {flats18} Flats
                </div>
              </div>
              <button
                onClick={() => sendLineToBid("color")}
                disabled={!targetBidId}
                className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shrink-0"
              >
                + Add to Estimate
              </button>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
