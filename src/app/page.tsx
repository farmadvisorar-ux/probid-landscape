"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Building2,
  Calculator,
  Car,
  CheckCircle2,
  Clock,
  Copy,
  DollarSign,
  FileCheck2,
  FileText,
  Handshake,
  Hotel,
  MapPin,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Trees,
  TrendingUp,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { calculateBidFinancials, formatCurrencyWhole } from "@/lib/pricing";
import {
  Bid,
  BidScopeItem,
  BidStatus,
  CompanySettings,
  ContractType,
  PropertyType,
} from "@/types";

const STATUS_STYLES: Record<BidStatus, string> = {
  Draft: "bg-slate-100 text-slate-700 border-slate-200",
  "Pending Boss Review": "bg-amber-50 text-amber-800 border-amber-200",
  Approved: "bg-emerald-50 text-emerald-800 border-emerald-200",
  "Revision Requested": "bg-rose-50 text-rose-800 border-rose-200",
  "Sent to Client": "bg-sky-50 text-sky-800 border-sky-200",
  Won: "bg-emerald-100 text-emerald-900 border-emerald-300",
  Lost: "bg-slate-200 text-slate-600 border-slate-300",
};

type KitPreset = "carwash" | "hotel" | "hoa" | "blank";

function DashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [bids, setBids] = useState<Bid[]>([]);
  const [settings, setSettings] = useState<CompanySettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [creating, setCreating] = useState(false);

  async function loadData() {
    setLoading(true);
    try {
      const res = await fetch("/api/bids", { cache: "no-store" });
      const data = await res.json();
      setBids(data.bids || []);
      setSettings(data.settings || null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  function buildKitItems(
    preset: KitPreset,
    cfg: CompanySettings | null
  ): BidScopeItem[] {
    if (preset === "blank" || !cfg) return [];
    const byId = (id: string) => cfg.priceBook.find((p) => p.id === id);

    const makeLine = (
      pbId: string,
      qty: number,
      visits?: number,
      customName?: string
    ): BidScopeItem | null => {
      const pb = byId(pbId);
      if (!pb) return null;
      return {
        id: `sc-${pbId}-${Math.random().toString(36).slice(2, 7)}`,
        priceBookId: pb.id,
        name: customName || pb.name,
        category: pb.category,
        quantity: qty,
        unit: pb.unit,
        visitsPerYear: visits ?? pb.defaultVisitsPerYear,
        standardClientRate: pb.setClientRate,
        targetSubRate: pb.targetSubRate,
        directMaterialCostPerUnit: pb.defaultMaterialCostPerUnit,
        bulkMaterialType: pb.isBulkMaterial || null,
      };
    };

    if (preset === "carwash") {
      return [
        makeLine(
          "pb-mow-1k",
          18,
          36,
          "Drive-Lane Islands & Perimeter Turf Mowing / Edging / Blowing"
        ),
        makeLine(
          "pb-bed-detail",
          8,
          24,
          "Vacuum-Bay & Street-Frontage Rock / Mulch Bed Weed Policing"
        ),
        makeLine(
          "pb-shrub-prune",
          65,
          6,
          "Sightline Hedge & Ornamental Shrub Trimming"
        ),
        makeLine("pb-irrigation-zone", 6, 12),
      ].filter(Boolean) as BidScopeItem[];
    }

    if (preset === "hotel") {
      return [
        makeLine(
          "pb-mow-1k",
          42,
          36,
          "Entryway, Pool Perimeter & Courtyard Turf Mowing"
        ),
        makeLine(
          "pb-bed-detail",
          14,
          24,
          "Porte-Cochere & Guest Walkway Bed Weeding / Detail"
        ),
        makeLine(
          "pb-seasonal-color",
          24,
          2,
          "Main Sign & Lobby Entrance Seasonal Color Rotation"
        ),
        makeLine("pb-shrub-prune", 120, 4),
        makeLine("pb-irrigation-zone", 10, 12),
      ].filter(Boolean) as BidScopeItem[];
    }

    // HOA
    return [
      makeLine(
        "pb-mow-1k",
        145,
        36,
        "Common-Area & Parkway Turf Mowing, Edging & Blowing"
      ),
      makeLine(
        "pb-bed-detail",
        18,
        24,
        "Monument Entrance & Clubhouse Bed Weeding / Detail"
      ),
      makeLine("pb-shrub-prune", 220, 4),
      makeLine("pb-irrigation-zone", 18, 12),
    ].filter(Boolean) as BidScopeItem[];
  }

  async function handleStartKit(
    preset: KitPreset,
    title: string,
    propertyType: PropertyType,
    contractType: ContractType = "Annual Commercial Maintenance",
    contractMonths = 12
  ) {
    setCreating(true);
    try {
      const res = await fetch("/api/bids", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          propertyType,
          contractType,
          contractMonths,
          scopeItems: buildKitItems(preset, settings),
        }),
      });
      const data = await res.json();
      if (data.bid?.id) {
        router.push(`/bids/${data.bid.id}`);
      }
    } finally {
      setCreating(false);
    }
  }

  useEffect(() => {
    if (searchParams.get("create") === "1" && !creating && !loading) {
      handleStartKit("blank", "New Commercial Contract Estimate", "Car Wash");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, loading]);

  async function handleDuplicate(bid: Bid) {
    setCreating(true);
    try {
      const clone: Partial<Bid> = {
        ...bid,
        id: undefined,
        bidNumber: undefined,
        title: `${bid.title} (Copy)`,
        status: "Draft",
        bossNotes: undefined,
        bossReviewedAt: undefined,
      };
      const res = await fetch("/api/bids", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(clone),
      });
      const data = await res.json();
      if (data.bid?.id) router.push(`/bids/${data.bid.id}`);
    } finally {
      setCreating(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this estimate permanently?")) return;
    await fetch(`/api/bids/${id}`, { method: "DELETE" });
    setBids((prev) => prev.filter((b) => b.id !== id));
  }

  const enrichedBids = useMemo(() => {
    if (!settings) return [];
    return bids.map((bid) => ({
      bid,
      fin: calculateBidFinancials(bid, settings),
    }));
  }, [bids, settings]);

  const filtered = useMemo(() => {
    return enrichedBids.filter(({ bid }) => {
      if (statusFilter !== "All" && bid.status !== statusFilter) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        bid.title.toLowerCase().includes(q) ||
        bid.clientName.toLowerCase().includes(q) ||
        bid.propertyName.toLowerCase().includes(q) ||
        bid.propertyType.toLowerCase().includes(q) ||
        bid.bidNumber.toLowerCase().includes(q) ||
        bid.subcontractor.companyName.toLowerCase().includes(q)
      );
    });
  }, [enrichedBids, search, statusFilter]);

  const kpis = useMemo(() => {
    const totalPipeline = enrichedBids.reduce(
      (s, x) => s + x.fin.finalContractPrice,
      0
    );
    const totalSubPayout = enrichedBids.reduce(
      (s, x) => s + x.fin.subcontractorFinalCost,
      0
    );
    const pendingBoss = enrichedBids.filter(
      (x) => x.bid.status === "Pending Boss Review"
    ).length;
    const avgMargin =
      enrichedBids.length > 0
        ? enrichedBids.reduce((s, x) => s + x.fin.grossMarginPercent, 0) /
          enrichedBids.length
        : 0;
    return { totalPipeline, totalSubPayout, pendingBoss, avgMargin };
  }, [enrichedBids]);

  return (
    <AppShell
      onNewBid={() =>
        handleStartKit("blank", "New Commercial Contract Estimate", "Car Wash")
      }
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Top Welcome & Quick Tool Links */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Harrison Landscape Pro — Estimating Hub
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Start a Car Wash, Hotel, HOA, or Blank estimate in one click using
              your across-the-board Set-Price Book.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/calculators"
              className="inline-flex items-center gap-1.5 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-xs sm:text-sm font-semibold px-3.5 py-2 rounded-lg shadow-sm"
            >
              <Calculator className="w-4 h-4 text-emerald-600" />
              Calculators
            </Link>
            <Link
              href="/suppliers"
              className="inline-flex items-center gap-1.5 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-xs sm:text-sm font-semibold px-3.5 py-2 rounded-lg shadow-sm"
            >
              <MapPin className="w-4 h-4 text-emerald-600" />
              Supply Yards
            </Link>
          </div>
        </div>

        {/* 4 Main 1-Click Commercial Estimate Templates: Car Wash, Hotels, HOAs, Blank */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-600">
            <Sparkles className="w-4 h-4 text-emerald-600" />
            1-Click New Estimate (Pre-Loaded w/ Set Prices)
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <button
              onClick={() =>
                handleStartKit(
                  "carwash",
                  "Car Wash Annual Grounds Contract",
                  "Car Wash"
                )
              }
              disabled={creating}
              className="text-left p-4 rounded-xl border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50/40 transition-all group"
            >
              <div className="font-bold text-sm text-slate-900 group-hover:text-emerald-800 flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <Car className="w-4 h-4 text-emerald-600" />
                  Car Wash
                </span>
                <Plus className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="text-xs text-slate-500 mt-1.5">
                Drive-lane &amp; vacuum-bay islands, street-frontage beds,
                sightline hedges &amp; irrigation
              </div>
            </button>

            <button
              onClick={() =>
                handleStartKit(
                  "hotel",
                  "Hotel Annual Grounds & Entryway Contract",
                  "Hotel / Hospitality"
                )
              }
              disabled={creating}
              className="text-left p-4 rounded-xl border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50/40 transition-all group"
            >
              <div className="font-bold text-sm text-slate-900 group-hover:text-emerald-800 flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <Hotel className="w-4 h-4 text-emerald-600" />
                  Hotels
                </span>
                <Plus className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="text-xs text-slate-500 mt-1.5">
                Porte-cochère &amp; pool grounds, guest walkways, seasonal color
                &amp; monthly irrigation
              </div>
            </button>

            <button
              onClick={() =>
                handleStartKit(
                  "hoa",
                  "HOA Annual Grounds Maintenance",
                  "HOA / Multifamily"
                )
              }
              disabled={creating}
              className="text-left p-4 rounded-xl border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50/40 transition-all group"
            >
              <div className="font-bold text-sm text-slate-900 group-hover:text-emerald-800 flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <Trees className="w-4 h-4 text-emerald-600" />
                  HOAs
                </span>
                <Plus className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="text-xs text-slate-500 mt-1.5">
                Common-area &amp; monument turf, bed weeding, quarterly shrub
                pruning &amp; irrigation checks
              </div>
            </button>

            <button
              onClick={() =>
                handleStartKit(
                  "blank",
                  "Custom Commercial Estimate",
                  "Car Wash",
                  "Annual Commercial Maintenance",
                  12
                )
              }
              disabled={creating}
              className="text-left p-4 rounded-xl border border-dashed border-slate-300 hover:border-slate-500 hover:bg-slate-50 transition-all group"
            >
              <div className="font-bold text-sm text-slate-900 flex items-center justify-between">
                <span>Blank Estimate</span>
                <Plus className="w-4 h-4 text-slate-600" />
              </div>
              <div className="text-xs text-slate-500 mt-1.5">
                Start with an empty worksheet and pick services from your
                Set-Price Book
              </div>
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase tracking-wider">
              <span>Pipeline Value</span>
              <DollarSign className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-1.5 tabular-nums">
              {formatCurrencyWhole(kpis.totalPipeline)}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              {enrichedBids.length} active estimates
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase tracking-wider">
              <span>Subcontractor Budget</span>
              <Handshake className="w-4 h-4 text-sky-600" />
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-1.5 tabular-nums">
              {formatCurrencyWhole(kpis.totalSubPayout)}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              100% contracted field labor
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase tracking-wider">
              <span>Pending Boss Review</span>
              <Clock className="w-4 h-4 text-amber-600" />
            </div>
            <div className="text-2xl font-bold text-amber-700 mt-1.5 tabular-nums">
              {kpis.pendingBoss}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              Awaiting 1-page sign-off
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase tracking-wider">
              <span>Avg. Gross Margin</span>
              <TrendingUp className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-2xl font-bold text-emerald-700 mt-1.5 tabular-nums">
              {kpis.avgMargin.toFixed(1)}%
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              Target {settings?.targetGrossMarginPercent ?? 35}% · Floor{" "}
              {settings?.minGrossMarginPercent ?? 28}%
            </div>
          </div>
        </div>

        {/* Search & Status Filters */}
        <div className="bg-white rounded-xl border border-slate-200 p-3 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between shadow-sm">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Car Wash, Hotel, HOA, client, or subcontractor..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto">
            {[
              "All",
              "Draft",
              "Pending Boss Review",
              "Approved",
              "Sent to Client",
              "Won",
            ].map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                  statusFilter === st
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {/* Estimates List */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          {loading ? (
            <div className="p-10 text-center text-slate-500 text-sm">
              Loading estimates...
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-10 text-center text-slate-500 text-sm">
              No estimates found. Click <strong>Car Wash</strong>,{" "}
              <strong>Hotels</strong>, <strong>HOAs</strong>, or{" "}
              <strong>Blank Estimate</strong> above to start.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4">Property / Contract</th>
                    <th className="py-3 px-4">Subcontractor</th>
                    <th className="py-3 px-4 text-right">Contract Price</th>
                    <th className="py-3 px-4 text-right">Direct Cost</th>
                    <th className="py-3 px-4 text-right">Margin</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Open</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filtered.map(({ bid, fin }) => (
                    <tr
                      key={bid.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-3.5 px-4">
                        <Link
                          href={`/bids/${bid.id}`}
                          className="font-semibold text-slate-900 hover:text-emerald-700 block"
                        >
                          {bid.title}
                        </Link>
                        <div className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
                          <span className="font-mono text-[11px] bg-slate-100 px-1.5 py-0.5 rounded text-slate-700">
                            {bid.bidNumber}
                          </span>
                          <Building2 className="w-3.5 h-3.5 text-slate-400" />
                          <span>
                            {bid.propertyName ||
                              bid.clientName ||
                              bid.propertyType}{" "}
                            ({bid.propertyType})
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-800 text-xs">
                          {bid.subcontractor.companyName || "TBD"}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          Sub: {formatCurrencyWhole(fin.subcontractorFinalCost)}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-right tabular-nums">
                        <div className="font-bold text-slate-900">
                          {formatCurrencyWhole(fin.finalContractPrice)}
                        </div>
                        {bid.contractMonths > 1 && (
                          <div className="text-[11px] text-slate-500">
                            {formatCurrencyWhole(fin.monthlyBilling)}/mo
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right tabular-nums text-slate-700">
                        {formatCurrencyWhole(fin.totalDirectCost)}
                      </td>

                      <td className="py-3.5 px-4 text-right tabular-nums">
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
                            <CheckCircle2 className="w-3 h-3" />
                          ) : (
                            <AlertTriangle className="w-3 h-3" />
                          )}
                          {fin.grossMarginPercent.toFixed(1)}%
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex px-2.5 py-1 rounded-full text-xs font-semibold border ${
                            STATUS_STYLES[bid.status]
                          }`}
                        >
                          {bid.status}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            href={`/bids/${bid.id}`}
                            className="px-3 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
                          >
                            Worksheet
                          </Link>
                          <Link
                            href={`/bids/${bid.id}/boss-report`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                          >
                            <FileCheck2 className="w-3.5 h-3.5" />
                            Boss 1-Pager
                          </Link>
                          <Link
                            href={`/bids/${bid.id}/proposal`}
                            title="Client Proposal"
                            className="p-1.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700"
                          >
                            <FileText className="w-3.5 h-3.5" />
                          </Link>
                          <button
                            onClick={() => handleDuplicate(bid)}
                            title="Duplicate"
                            className="p-1.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDelete(bid.id)}
                            title="Delete"
                            className="p-1.5 rounded-md hover:bg-rose-50 text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <AppShell>
          <div className="max-w-7xl mx-auto p-8 text-slate-500 text-sm">
            Loading Harrison Landscape Pro...
          </div>
        </AppShell>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
