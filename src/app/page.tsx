"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Building2,
  Calculator,
  CheckCircle2,
  Clock,
  Copy,
  DollarSign,
  FileCheck2,
  FileText,
  Handshake,
  MapPin,
  Plus,
  Search,
  Sparkles,
  Trash2,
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
    preset: "hoa" | "office" | "retail" | "blank",
    cfg: CompanySettings | null
  ): BidScopeItem[] {
    if (preset === "blank" || !cfg) return [];
    const byId = (id: string) => cfg.priceBook.find((p) => p.id === id);

    const makeLine = (
      pbId: string,
      qty: number,
      visits?: number
    ): BidScopeItem | null => {
      const pb = byId(pbId);
      if (!pb) return null;
      return {
        id: `sc-${pbId}-${Math.random().toString(36).slice(2, 7)}`,
        priceBookId: pb.id,
        name: pb.name,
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

    if (preset === "hoa") {
      return [
        makeLine("pb-mow-1k", 120, 36),
        makeLine("pb-bed-detail", 15, 24),
        makeLine("pb-shrub-prune", 180, 4),
        makeLine("pb-irrigation-zone", 16, 12),
      ].filter(Boolean) as BidScopeItem[];
    }
    if (preset === "office") {
      return [
        makeLine("pb-mow-1k", 85, 36),
        makeLine("pb-bed-detail", 12, 24),
        makeLine("pb-shrub-prune", 110, 4),
        makeLine("pb-seasonal-color", 24, 2),
        makeLine("pb-irrigation-zone", 12, 12),
      ].filter(Boolean) as BidScopeItem[];
    }
    return [
      makeLine("pb-mow-1k", 45, 36),
      makeLine("pb-bed-detail", 10, 24),
      makeLine("pb-shrub-prune", 75, 4),
      makeLine("pb-leaf-cleanup", 45, 4),
    ].filter(Boolean) as BidScopeItem[];
  }

  async function handleStartKit(
    preset: "hoa" | "office" | "retail" | "blank",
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
      handleStartKit(
        "blank",
        "New Commercial Contract Estimate",
        "Office Park"
      );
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
        handleStartKit(
          "blank",
          "New Commercial Contract Estimate",
          "Office Park"
        )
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
              Start an estimate in one click using standardized Set-Price Kits,
              then generate a 1-Page Boss Report.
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

        {/* 1-Click Commercial Contract Templates (Cloned from Aspire Kits / LMN Templates) */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-600">
              <Sparkles className="w-4 h-4 text-emerald-600" />
              1-Click Start: Commercial Contract Templates (Pre-Loaded w/ Set
              Prices)
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <button
              onClick={() =>
                handleStartKit(
                  "hoa",
                  "HOA Annual Grounds Maintenance",
                  "HOA / Multifamily"
                )
              }
              disabled={creating}
              className="text-left p-3.5 rounded-xl border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50/30 transition-all group"
            >
              <div className="font-bold text-sm text-slate-900 group-hover:text-emerald-800 flex items-center justify-between">
                <span>HOA / Multifamily Kit</span>
                <Plus className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="text-xs text-slate-500 mt-1">
                36x Mowing, 24x Bed Detail, 4x Shrub Pruning, 12x Irrigation
              </div>
            </button>

            <button
              onClick={() =>
                handleStartKit(
                  "office",
                  "Corporate Office Park Contract",
                  "Office Park"
                )
              }
              disabled={creating}
              className="text-left p-3.5 rounded-xl border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50/30 transition-all group"
            >
              <div className="font-bold text-sm text-slate-900 group-hover:text-emerald-800 flex items-center justify-between">
                <span>Office Campus Kit</span>
                <Plus className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="text-xs text-slate-500 mt-1">
                Turf, Beds, Pruning, 2x Seasonal Color &amp; Monthly Irrigation
              </div>
            </button>

            <button
              onClick={() =>
                handleStartKit(
                  "retail",
                  "Retail Center Grounds Maintenance",
                  "Retail / Shopping Center"
                )
              }
              disabled={creating}
              className="text-left p-3.5 rounded-xl border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50/30 transition-all group"
            >
              <div className="font-bold text-sm text-slate-900 group-hover:text-emerald-800 flex items-center justify-between">
                <span>Retail / Plaza Kit</span>
                <Plus className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="text-xs text-slate-500 mt-1">
                Perimeter Turf, Bed Policing, Pruning &amp; Fall Leaf Cleanups
              </div>
            </button>

            <button
              onClick={() =>
                handleStartKit(
                  "blank",
                  "Custom Commercial Estimate",
                  "Office Park",
                  "Commercial Enhancement / Install",
                  1
                )
              }
              disabled={creating}
              className="text-left p-3.5 rounded-xl border border-dashed border-slate-300 hover:border-slate-500 hover:bg-slate-50 transition-all group"
            >
              <div className="font-bold text-sm text-slate-900 flex items-center justify-between">
                <span>Blank Estimate</span>
                <Plus className="w-4 h-4 text-slate-600" />
              </div>
              <div className="text-xs text-slate-500 mt-1">
                Start clean and pick individual services from your Set-Price Book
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
              placeholder="Search by property, client, ID, or subcontractor..."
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
              No estimates found. Click any <strong>1-Click Template</strong>{" "}
              above to create one in seconds.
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
                              "Commercial Property"}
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
