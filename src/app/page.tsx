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
  Hotel,
  MapPin,
  Plus,
  Repeat,
  Search,
  Trash2,
  Trees,
  TrendingUp,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import {
  createBidEverywhere,
  deleteBidEverywhere,
  loadAllData,
  saveBidEverywhere,
} from "@/lib/clientStore";
import { calculateBidFinancials, formatCurrencyWhole } from "@/lib/pricing";
import {
  Bid,
  BidScopeItem,
  BidStatus,
  CompanySettings,
  ContractType,
  PropertyType,
} from "@/types";

const STATUS_OPTIONS: BidStatus[] = [
  "Draft",
  "Pending Boss Review",
  "Approved",
  "Revision Requested",
  "Sent to Client",
  "Won",
  "Lost",
];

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

  useEffect(() => {
    loadAllData().then((db) => {
      setBids(db.bids);
      setSettings(db.settings);
      setLoading(false);
    });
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
      const created = await createBidEverywhere({
        title,
        propertyType,
        contractType,
        contractMonths,
        scopeItems: buildKitItems(preset, settings),
      });
      router.push(`/bids/${created.id}`);
    } finally {
      setCreating(false);
    }
  }

  useEffect(() => {
    if (searchParams.get("create") === "1" && !creating && !loading) {
      handleStartKit("blank", "New Commercial Estimate", "Car Wash");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, loading]);

  async function handleDuplicate(bid: Bid) {
    setCreating(true);
    try {
      const created = await createBidEverywhere({
        ...bid,
        id: undefined,
        bidNumber: undefined,
        title: `${bid.title} (Copy)`,
        status: "Draft",
        bossNotes: undefined,
        bossReviewedAt: undefined,
      });
      router.push(`/bids/${created.id}`);
    } finally {
      setCreating(false);
    }
  }

  async function handleStatusChange(bid: Bid, nextStatus: BidStatus) {
    const saved = await saveBidEverywhere({ ...bid, status: nextStatus });
    setBids((prev) => prev.map((b) => (b.id === bid.id ? saved : b)));
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this estimate permanently?")) return;
    await deleteBidEverywhere(id);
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
    const active = enrichedBids.filter((x) => x.bid.status !== "Lost");
    const totalPipeline = active.reduce(
      (s, x) => s + x.fin.finalContractPrice,
      0
    );
    const monthlyRecurring = active.reduce(
      (s, x) => s + (x.bid.contractMonths > 1 ? x.fin.monthlyBilling : 0),
      0
    );
    const pendingBoss = enrichedBids.filter(
      (x) => x.bid.status === "Pending Boss Review"
    ).length;
    const avgMargin =
      active.length > 0
        ? active.reduce((s, x) => s + x.fin.grossMarginPercent, 0) /
          active.length
        : 0;
    return { totalPipeline, monthlyRecurring, pendingBoss, avgMargin };
  }, [enrichedBids]);

  return (
    <AppShell
      onNewBid={() =>
        handleStartKit("blank", "New Commercial Estimate", "Car Wash")
      }
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Clean Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Harrison Landscape Pro
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Pick a commercial template below to quote a property in under 2
              minutes, then send the 1-Page Report to the boss.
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
              Rock &amp; Mulch Yards
            </Link>
          </div>
        </div>

        {/* 4 Main 1-Click Templates: Car Wash, Hotels, HOAs, Blank */}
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
            className="bg-white text-left p-4 rounded-xl border border-slate-200 hover:border-emerald-600 hover:shadow-md transition-all group"
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 font-bold text-base text-slate-900 group-hover:text-emerald-700">
                <Car className="w-5 h-5 text-emerald-600" />
                New Car Wash
              </span>
              <span className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                <Plus className="w-4 h-4" />
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-2 leading-relaxed">
              Drive-lane islands, vacuum bays, sightline hedges &amp; irrigation
            </p>
          </button>

          <button
            onClick={() =>
              handleStartKit(
                "hotel",
                "Hotel Annual Grounds Contract",
                "Hotel / Hospitality"
              )
            }
            disabled={creating}
            className="bg-white text-left p-4 rounded-xl border border-slate-200 hover:border-emerald-600 hover:shadow-md transition-all group"
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 font-bold text-base text-slate-900 group-hover:text-emerald-700">
                <Hotel className="w-5 h-5 text-emerald-600" />
                New Hotel
              </span>
              <span className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                <Plus className="w-4 h-4" />
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-2 leading-relaxed">
              Entryway, pool courtyard, seasonal flowers, pruning &amp;
              irrigation
            </p>
          </button>

          <button
            onClick={() =>
              handleStartKit(
                "hoa",
                "HOA Annual Grounds Contract",
                "HOA / Multifamily"
              )
            }
            disabled={creating}
            className="bg-white text-left p-4 rounded-xl border border-slate-200 hover:border-emerald-600 hover:shadow-md transition-all group"
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 font-bold text-base text-slate-900 group-hover:text-emerald-700">
                <Trees className="w-5 h-5 text-emerald-600" />
                New HOA
              </span>
              <span className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                <Plus className="w-4 h-4" />
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-2 leading-relaxed">
              Common-area turf, monument beds, quarterly pruning &amp;
              irrigation
            </p>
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
            className="bg-white text-left p-4 rounded-xl border-2 border-dashed border-slate-300 hover:border-slate-600 hover:shadow-md transition-all group"
          >
            <div className="flex items-center justify-between">
              <span className="font-bold text-base text-slate-900">
                Blank Estimate
              </span>
              <span className="w-7 h-7 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center group-hover:bg-slate-900 group-hover:text-white transition-colors">
                <Plus className="w-4 h-4" />
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-2 leading-relaxed">
              Start empty and add any services or custom items you need
            </p>
          </button>
        </div>

        {/* 4 Clean Executive KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
              <span>Total Bid Pipeline</span>
              <DollarSign className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-1.5 tabular-nums">
              {formatCurrencyWhole(kpis.totalPipeline)}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              {enrichedBids.length} saved estimates
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
              <span>Monthly Billing</span>
              <Repeat className="w-4 h-4 text-sky-600" />
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-1.5 tabular-nums">
              {formatCurrencyWhole(kpis.monthlyRecurring)}/mo
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              Recurring contract billing
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
              <span>Waiting on Boss</span>
              <Clock className="w-4 h-4 text-amber-600" />
            </div>
            <div className="text-2xl font-bold text-amber-700 mt-1.5 tabular-nums">
              {kpis.pendingBoss}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              Ready for 1-page review
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
              <span>Average Margin</span>
              <TrendingUp className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-2xl font-bold text-emerald-700 mt-1.5 tabular-nums">
              {kpis.avgMargin.toFixed(1)}%
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              Target {settings?.targetGrossMarginPercent ?? 35}% · Min{" "}
              {settings?.minGrossMarginPercent ?? 28}%
            </div>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="bg-white rounded-xl border border-slate-200 p-3 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between shadow-sm">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search property, client, Car Wash, Hotel, HOA..."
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

        {/* Estimates Table */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          {loading ? (
            <div className="p-10 text-center text-slate-500 text-sm">
              Loading estimates...
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-10 text-center text-slate-500 text-sm">
              No estimates match. Click <strong>New Car Wash</strong>,{" "}
              <strong>New Hotel</strong>, <strong>New HOA</strong>, or{" "}
              <strong>Blank Estimate</strong> above to start.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4">Property / Estimate</th>
                    <th className="py-3 px-4">Subcontractor</th>
                    <th className="py-3 px-4 text-right">Client Price</th>
                    <th className="py-3 px-4 text-right">Net Profit</th>
                    <th className="py-3 px-4 text-right">Margin</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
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
                          className="font-bold text-slate-900 hover:text-emerald-700 block"
                        >
                          {bid.propertyName || bid.title}
                        </Link>
                        <div className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
                          <span className="font-mono text-[11px] bg-slate-100 px-1.5 py-0.5 rounded text-slate-700">
                            {bid.bidNumber}
                          </span>
                          <Building2 className="w-3.5 h-3.5 text-slate-400" />
                          <span>
                            {bid.propertyType}
                            {bid.clientName ? ` · ${bid.clientName}` : ""}
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-800 text-xs">
                          {bid.subcontractor.companyName || "Not assigned yet"}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
                          Sub pay: {formatCurrencyWhole(fin.subcontractorFinalCost)}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 text-right tabular-nums">
                        <div className="font-bold text-slate-900">
                          {formatCurrencyWhole(fin.finalContractPrice)}
                        </div>
                        {bid.contractMonths > 1 && (
                          <div className="text-[11px] font-semibold text-emerald-700">
                            {formatCurrencyWhole(fin.monthlyBilling)}/mo
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right tabular-nums font-semibold text-slate-800">
                        {formatCurrencyWhole(fin.netProfit)}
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
                        <select
                          value={bid.status}
                          onChange={(e) =>
                            handleStatusChange(
                              bid,
                              e.target.value as BidStatus
                            )
                          }
                          className={`px-2.5 py-1 rounded-full text-xs font-semibold border cursor-pointer focus:outline-none ${
                            STATUS_STYLES[bid.status]
                          }`}
                        >
                          {STATUS_OPTIONS.map((st) => (
                            <option
                              key={st}
                              value={st}
                              className="bg-white text-slate-900"
                            >
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            href={`/bids/${bid.id}`}
                            className="px-3 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
                          >
                            Edit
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
                            title="Duplicate Estimate"
                            className="p-1.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDelete(bid.id)}
                            title="Delete Estimate"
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
