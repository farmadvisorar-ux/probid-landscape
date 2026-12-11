"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock,
  Copy,
  DollarSign,
  FileCheck2,
  FileText,
  Handshake,
  Plus,
  Search,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { calculateBidFinancials, formatCurrencyWhole } from "@/lib/pricing";
import { Bid, BidStatus, CompanySettings } from "@/types";

const STATUS_STYLES: Record<BidStatus, string> = {
  Draft: "bg-slate-100 text-slate-700 border-slate-200",
  "Pending Boss Review": "bg-amber-50 text-amber-800 border-amber-200",
  Approved: "bg-emerald-50 text-emerald-800 border-emerald-200",
  "Revision Requested": "bg-rose-50 text-rose-800 border-rose-200",
  "Sent to Client": "bg-sky-50 text-sky-800 border-sky-200",
  Won: "bg-brand-100 text-brand-900 border-brand-200",
  Lost: "bg-slate-200 text-slate-600 border-slate-300",
};

export default function DashboardPage() {
  const router = useRouter();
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

  async function handleCreateNewBid(template?: Partial<Bid>) {
    setCreating(true);
    try {
      const res = await fetch("/api/bids", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          template || {
            title: "New Annual Commercial Grounds Contract",
            contractType: "Annual Commercial Maintenance",
            contractMonths: 12,
            propertyType: "Office Park",
          }
        ),
      });
      const data = await res.json();
      if (data.bid?.id) {
        router.push(`/bids/${data.bid.id}`);
      }
    } finally {
      setCreating(false);
    }
  }

  async function handleDuplicate(bid: Bid) {
    const clone: Partial<Bid> = {
      ...bid,
      id: undefined,
      bidNumber: undefined,
      title: `${bid.title} (Copy)`,
      status: "Draft",
      bossNotes: undefined,
      bossReviewedAt: undefined,
    };
    await handleCreateNewBid(clone);
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this commercial contract bid permanently?")) return;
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
    <AppShell onNewBid={() => handleCreateNewBid()}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              {settings?.companyName || "Commercial"} Contract Pipeline
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Across-the-board Set-Price commercial estimating with 100%
              subcontracted execution &amp; 1-page Boss Review sign-off.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() =>
                handleCreateNewBid({
                  title: "Annual Commercial Maintenance Contract",
                  contractType: "Annual Commercial Maintenance",
                  contractMonths: 12,
                  propertyType: "HOA / Multifamily",
                })
              }
              disabled={creating}
              className="inline-flex items-center gap-1.5 bg-brand-700 hover:bg-brand-800 text-white text-sm font-semibold px-4 py-2 rounded-lg shadow-sm"
            >
              <Plus className="w-4 h-4" />
              New Annual Contract
            </button>
            <button
              onClick={() =>
                handleCreateNewBid({
                  title: "Commercial Mulch / Rock Enhancement",
                  contractType: "Commercial Enhancement / Install",
                  contractMonths: 1,
                  propertyType: "Office Park",
                })
              }
              disabled={creating}
              className="inline-flex items-center gap-1.5 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-sm font-semibold px-3.5 py-2 rounded-lg shadow-sm"
            >
              <Plus className="w-4 h-4 text-brand-600" />
              New Enhancement Bid
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase tracking-wider">
              <span>Contract Pipeline Value</span>
              <DollarSign className="w-4 h-4 text-brand-600" />
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-2 tabular-nums">
              {formatCurrencyWhole(kpis.totalPipeline)}
            </div>
            <div className="text-xs text-slate-500 mt-1">
              Across {enrichedBids.length} commercial contracts
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase tracking-wider">
              <span>Total Subcontractor Payout</span>
              <Handshake className="w-4 h-4 text-sky-600" />
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-2 tabular-nums">
              {formatCurrencyWhole(kpis.totalSubPayout)}
            </div>
            <div className="text-xs text-slate-500 mt-1">
              100% contracted field execution
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase tracking-wider">
              <span>Pending Boss Review</span>
              <Clock className="w-4 h-4 text-amber-600" />
            </div>
            <div className="text-2xl font-bold text-amber-700 mt-2 tabular-nums">
              {kpis.pendingBoss}
            </div>
            <div className="text-xs text-slate-500 mt-1">
              Ready for 1-page glance approval
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase tracking-wider">
              <span>Avg. Contract Gross Margin</span>
              <TrendingUp className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-2xl font-bold text-emerald-700 mt-2 tabular-nums">
              {kpis.avgMargin.toFixed(1)}%
            </div>
            <div className="text-xs text-slate-500 mt-1">
              Target: {settings?.targetGrossMarginPercent ?? 35}% | Floor:{" "}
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
              placeholder="Search by client, property, contract #, or subcontractor..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>

          <div className="flex items-center gap-2 overflow-x-auto">
            {["All", "Draft", "Pending Boss Review", "Approved", "Sent to Client", "Won"].map(
              (st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                    statusFilter === st
                      ? "bg-brand-700 text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {st}
                </button>
              )
            )}
          </div>
        </div>

        {/* Contracts Table */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          {loading ? (
            <div className="p-10 text-center text-slate-500 text-sm">
              Loading commercial contracts...
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-10 text-center text-slate-500 text-sm">
              No contracts match your filter. Click <strong>New Annual Contract</strong>{" "}
              to start estimating.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3 px-4">Commercial Contract / Property</th>
                    <th className="py-3 px-4">Assigned Subcontractor</th>
                    <th className="py-3 px-4 text-right">Contract Price</th>
                    <th className="py-3 px-4 text-right">Sub + Direct Cost</th>
                    <th className="py-3 px-4 text-right">Gross Margin</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filtered.map(({ bid, fin }) => (
                    <tr key={bid.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4">
                        <Link
                          href={`/bids/${bid.id}`}
                          className="font-semibold text-slate-900 hover:text-brand-700 block"
                        >
                          {bid.title}
                        </Link>
                        <div className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
                          <span className="font-mono text-[11px] bg-slate-100 px-1.5 py-0.5 rounded text-slate-700">
                            {bid.bidNumber}
                          </span>
                          <Building2 className="w-3.5 h-3.5 text-slate-400" />
                          <span>
                            {bid.propertyName || bid.clientName || "Unassigned Property"}
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-800 text-xs">
                          {bid.subcontractor.companyName || "Unassigned Sub"}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          Sub Payout: {formatCurrencyWhole(fin.subcontractorFinalCost)} (
                          {fin.subPayoutRatioPercent.toFixed(0)}%)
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
                            className="px-2.5 py-1.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold"
                          >
                            Edit
                          </Link>
                          <Link
                            href={`/bids/${bid.id}/boss-report`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-brand-700 hover:bg-brand-800 text-white text-xs font-semibold"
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
                            title="Duplicate Contract"
                            className="p-1.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDelete(bid.id)}
                            title="Delete Contract"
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
