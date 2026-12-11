"use client";

import { use, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Copy,
  FileText,
  Handshake,
  Home,
  MapPin,
  Phone,
  Printer,
  RotateCcw,
  ShieldCheck,
  Truck,
} from "lucide-react";
import {
  calculateBidFinancials,
  formatCurrency,
  formatCurrencyWhole,
} from "@/lib/pricing";
import { Bid, CompanySettings } from "@/types";

export default function BossReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [bid, setBid] = useState<Bid | null>(null);
  const [settings, setSettings] = useState<CompanySettings | null>(null);
  const [bossNotes, setBossNotes] = useState("");
  const [updating, setUpdating] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    fetch(`/api/bids/${id}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.bid) {
          setBid(d.bid);
          setBossNotes(d.bid.bossNotes || "");
        }
        if (d.settings) setSettings(d.settings);
      });
  }, [id]);

  const fin = useMemo(() => {
    if (!bid || !settings) return null;
    return calculateBidFinancials(bid, settings);
  }, [bid, settings]);

  async function handleBossDecision(status: "Approved" | "Revision Requested") {
    if (!bid) return;
    setUpdating(true);
    try {
      const res = await fetch(`/api/bids/${bid.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          bossNotes,
          bossReviewedAt: new Date().toISOString(),
          bossReviewedBy: "Owner / Operations Manager",
        }),
      });
      const data = await res.json();
      if (data.bid) setBid(data.bid);
    } finally {
      setUpdating(false);
    }
  }

  function handleCopyLink() {
    if (typeof window === "undefined") return;
    navigator.clipboard.writeText(window.location.href);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  }

  if (!bid || !settings || !fin) {
    return (
      <div className="p-8 text-center text-slate-500">
        Loading 1-Page Executive Boss Report...
      </div>
    );
  }

  const supplier = bid.logistics.selectedSupplier;

  const expenseRows = [
    {
      label: "Subcontractor Field Payout (100% Contracted)",
      cost: fin.subcontractorFinalCost,
      note: bid.subcontractor.lumpSumQuoteOverride
        ? `Lump-sum sub quote (${bid.subcontractor.companyName || "TBD"})`
        : `${fin.subPayoutRatioPercent.toFixed(1)}% of contract revenue`,
    },
    {
      label: "Direct-Buy Bulk Materials + Tax + Delivery",
      cost: fin.totalDirectMaterialCost,
      note:
        bid.logistics.materialSupplyMode === "company-direct"
          ? `Mat ${formatCurrencyWhole(fin.directMaterialSubtotal)} + Tax ${formatCurrencyWhole(
              fin.directMaterialTax
            )} + Deliv ${formatCurrencyWhole(fin.materialDeliveryCost)}`
          : "Subcontractor supplies all materials",
    },
    {
      label: "Account Manager QA Travel, Gas & Tolls",
      cost: fin.totalTravelAndGasCost,
      note: `${bid.logistics.siteInspectionVisits} site visits · ${fin.inspectionMilesTotal} mi`,
    },
    {
      label: "COI / Bond, Dump Fees, Permits & Other Direct",
      cost: fin.otherExpensesCost,
      note: `${bid.otherExpenses.length} line item(s)`,
    },
  ];

  return (
    <div className="min-h-screen bg-slate-200 py-5 px-3 sm:px-6 print:bg-white print:p-0">
      {/* Toolbar (Hidden on Print/PDF) */}
      <div className="no-print max-w-[8.5in] mx-auto mb-4 flex flex-wrap items-center justify-between gap-2 bg-slate-900 text-white px-4 py-3 rounded-xl shadow">
        <div className="flex items-center gap-2">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white border border-slate-700"
          >
            <Home className="w-3.5 h-3.5 text-emerald-400" />
            Home
          </Link>
          <Link
            href={`/bids/${bid.id}`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Edit Worksheet
          </Link>
          <Link
            href={`/bids/${bid.id}/proposal`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200"
          >
            <FileText className="w-3.5 h-3.5" />
            Client Proposal
          </Link>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleCopyLink}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold"
          >
            <Copy className="w-3.5 h-3.5" />
            {copiedLink ? "Boss Link Copied!" : "Copy Boss Link"}
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-brand-500 hover:bg-brand-600 text-white text-xs font-semibold"
          >
            <Printer className="w-3.5 h-3.5" />
            Print / Save 1-Page PDF
          </button>
        </div>
      </div>

      {/* STRICT ONE-PAGE US LETTER SHEET */}
      <div className="boss-report-sheet max-w-[8.5in] mx-auto bg-white rounded-xl shadow-lg border border-slate-300 p-6 sm:p-7 space-y-4 text-slate-900">
        {/* 1. Header */}
        <div className="flex items-start justify-between gap-4 border-b-2 border-brand-900 pb-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-widest text-brand-700">
              {settings.companyName} · 1-Page Executive Contract Review
            </div>
            <h1 className="text-xl font-extrabold text-slate-900 leading-tight mt-0.5">
              {bid.title}
            </h1>
            <div className="text-xs text-slate-600 mt-1 flex flex-wrap gap-x-3 gap-y-0.5">
              <span>
                <strong>Client:</strong> {bid.clientName || "—"}
              </span>
              <span>
                <strong>Property:</strong> {bid.propertyName || "—"} (
                {bid.propertyType})
              </span>
              <span>
                <strong>Job Site:</strong> {bid.jobAddress}
              </span>
            </div>
          </div>

          <div className="text-right shrink-0">
            <div className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold border bg-slate-100 border-slate-300 text-slate-800">
              {bid.status}
            </div>
            <div className="text-[11px] text-slate-600 mt-1 font-mono">
              {bid.bidNumber} · {bid.contractType}
            </div>
            <div className="text-[11px] text-slate-500">
              Est: {bid.estimatorName} ·{" "}
              {new Date(bid.updatedAt).toLocaleDateString()}
            </div>
          </div>
        </div>

        {/* 2. Hero KPI Strip */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 tabular-nums">
          <div className="bg-brand-950 text-white rounded-lg p-2.5">
            <div className="text-[10px] uppercase tracking-wider text-brand-200 font-semibold">
              Contract Price
            </div>
            <div className="text-lg font-extrabold leading-tight mt-0.5">
              {formatCurrencyWhole(fin.finalContractPrice)}
            </div>
            <div className="text-[10px] text-brand-200">
              {bid.contractMonths > 1
                ? `${formatCurrencyWhole(fin.monthlyBilling)}/mo (${bid.contractMonths}m)`
                : "One-Time"}
            </div>
          </div>

          <div className="bg-slate-100 rounded-lg p-2.5 border border-slate-200">
            <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
              Set-Price Book
            </div>
            <div className="text-base font-bold text-slate-900 mt-0.5">
              {formatCurrencyWhole(fin.setPriceBookTotal)}
            </div>
            <div
              className={`text-[10px] font-bold ${
                fin.priceVarianceFromBook < -1
                  ? "text-rose-700"
                  : "text-emerald-700"
              }`}
            >
              {fin.priceVarianceFromBook === 0
                ? "Exact Book Price"
                : `${fin.priceVarianceFromBook > 0 ? "+" : ""}${formatCurrencyWhole(
                    fin.priceVarianceFromBook
                  )} vs Book`}
            </div>
          </div>

          <div className="bg-slate-100 rounded-lg p-2.5 border border-slate-200">
            <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
              Sub Payout
            </div>
            <div className="text-base font-bold text-slate-900 mt-0.5">
              {formatCurrencyWhole(fin.subcontractorFinalCost)}
            </div>
            <div className="text-[10px] text-slate-600">
              {fin.subPayoutRatioPercent.toFixed(1)}% of Rev
            </div>
          </div>

          <div className="bg-slate-100 rounded-lg p-2.5 border border-slate-200">
            <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
              Gross Profit
            </div>
            <div className="text-base font-bold text-slate-900 mt-0.5">
              {formatCurrencyWhole(fin.grossProfit)}
            </div>
            <div className="text-[10px] font-bold text-emerald-700">
              {fin.grossMarginPercent.toFixed(1)}% GM
            </div>
          </div>

          <div className="bg-slate-100 rounded-lg p-2.5 border border-slate-200">
            <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
              Net Profit
            </div>
            <div className="text-base font-bold text-emerald-700 mt-0.5">
              {formatCurrencyWhole(fin.netProfit)}
            </div>
            <div className="text-[10px] font-semibold text-slate-600">
              {fin.netMarginPercent.toFixed(1)}% Net
            </div>
          </div>

          <div
            className={`rounded-lg p-2.5 border ${
              fin.marginHealth === "healthy"
                ? "bg-emerald-50 border-emerald-300 text-emerald-900"
                : fin.marginHealth === "caution"
                ? "bg-amber-50 border-amber-300 text-amber-900"
                : "bg-rose-50 border-rose-300 text-rose-900"
            }`}
          >
            <div className="text-[10px] uppercase tracking-wider font-semibold">
              Margin Health
            </div>
            <div className="text-sm font-extrabold mt-1 flex items-center gap-1">
              {fin.marginHealth === "healthy" ? (
                <>
                  <ShieldCheck className="w-4 h-4 text-emerald-600" /> ON TARGET
                </>
              ) : fin.marginHealth === "caution" ? (
                <>
                  <AlertTriangle className="w-4 h-4 text-amber-600" /> CAUTION
                </>
              ) : (
                <>
                  <AlertTriangle className="w-4 h-4 text-rose-600" /> BELOW FLOOR
                </>
              )}
            </div>
            <div className="text-[10px] opacity-80">
              Floor {settings.minGrossMarginPercent}% / Target{" "}
              {settings.targetGrossMarginPercent}%
            </div>
          </div>
        </div>

        {/* 3. Two-Column Expense Breakdown + Subcontractor & Local Supply Yard */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-7 border border-slate-200 rounded-lg overflow-hidden">
            <div className="bg-slate-100 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-700 border-b border-slate-200">
              Contract Cost, Sub Payout, Materials &amp; Overhead Breakdown
            </div>
            <table className="w-full text-xs tabular-nums">
              <tbody className="divide-y divide-slate-100">
                {expenseRows.map((row) => {
                  const pct =
                    fin.finalContractPrice > 0
                      ? (row.cost / fin.finalContractPrice) * 100
                      : 0;
                  return (
                    <tr key={row.label}>
                      <td className="py-1.5 px-3">
                        <div className="font-semibold text-slate-800">
                          {row.label}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {row.note}
                        </div>
                      </td>
                      <td className="py-1.5 px-2 text-right font-bold text-slate-900">
                        {formatCurrency(row.cost)}
                      </td>
                      <td className="py-1.5 px-3 text-right text-slate-500 w-14">
                        {pct.toFixed(1)}%
                      </td>
                    </tr>
                  );
                })}
                <tr className="bg-slate-50 font-semibold">
                  <td className="py-1.5 px-3">
                    Admin Overhead ({settings.overheadAdminPercent}%) +
                    Contingency ({settings.contingencyPercent}%)
                  </td>
                  <td className="py-1.5 px-2 text-right">
                    {formatCurrency(fin.overheadAdminCost + fin.contingencyCost)}
                  </td>
                  <td className="py-1.5 px-3 text-right text-slate-500">
                    {fin.finalContractPrice > 0
                      ? (
                          ((fin.overheadAdminCost + fin.contingencyCost) /
                            fin.finalContractPrice) *
                          100
                        ).toFixed(1)
                      : "0.0"}
                    %
                  </td>
                </tr>
                <tr className="bg-emerald-50/70 font-bold text-emerald-900">
                  <td className="py-1.5 px-3">Projected Net Profit</td>
                  <td className="py-1.5 px-2 text-right">
                    {formatCurrency(fin.netProfit)}
                  </td>
                  <td className="py-1.5 px-3 text-right">
                    {fin.netMarginPercent.toFixed(1)}%
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="md:col-span-5 flex flex-col gap-3">
            {/* Subcontractor Box */}
            <div className="border border-slate-200 rounded-lg p-3 space-y-1 text-xs">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-700 border-b border-slate-100 pb-1">
                <span className="flex items-center gap-1">
                  <Handshake className="w-3.5 h-3.5 text-brand-600" />
                  Assigned Subcontractor
                </span>
                <span
                  className={`text-[10px] font-bold ${
                    bid.subcontractor.coiVerified
                      ? "text-emerald-700"
                      : "text-amber-700"
                  }`}
                >
                  {bid.subcontractor.coiVerified ? "COI Verified" : "COI Pending"}
                </span>
              </div>
              <div className="font-bold text-slate-900">
                {bid.subcontractor.companyName || "Unassigned — Needs Sub Quote"}
              </div>
              {(bid.subcontractor.contactName || bid.subcontractor.phone) && (
                <div className="text-[11px] text-slate-600">
                  {bid.subcontractor.contactName}{" "}
                  {bid.subcontractor.phone ? `· ${bid.subcontractor.phone}` : ""}
                </div>
              )}
            </div>

            {/* Nearest Rock / Mulch Yard Box */}
            <div className="border border-slate-200 rounded-lg p-3 space-y-1 text-xs">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-700 border-b border-slate-100 pb-1">
                <span className="flex items-center gap-1">
                  <Truck className="w-3.5 h-3.5 text-brand-600" />
                  Nearest Rock / Mulch Yard
                </span>
                <span className="text-[10px] font-semibold text-brand-700">
                  {bid.logistics.materialSupplyMode === "company-direct"
                    ? "Direct-Buy"
                    : "Sub-Supplied"}
                </span>
              </div>
              {supplier ? (
                <div className="space-y-0.5 text-[11px]">
                  <div className="font-bold text-slate-900 text-xs">
                    {supplier.name}
                  </div>
                  <div className="text-slate-600 flex items-start gap-1">
                    <MapPin className="w-3 h-3 mt-0.5 shrink-0 text-slate-400" />
                    <span>
                      {supplier.distanceFromJobMiles ?? "?"} mi from job site (
                      {supplier.driveTimeFromJobMins ?? "?"} min)
                    </span>
                  </div>
                  <div className="font-semibold text-brand-700 flex items-center gap-1">
                    <Phone className="w-3 h-3 shrink-0" />
                    <span>{supplier.phone}</span>
                  </div>
                  <div className="text-slate-600 flex items-start gap-1">
                    <Clock className="w-3 h-3 mt-0.5 shrink-0 text-slate-400" />
                    <span>{supplier.hours}</span>
                  </div>
                </div>
              ) : (
                <div className="text-[11px] text-slate-500">
                  No bulk supply yard selected.
                </div>
              )}
            </div>

            {/* Guardrails */}
            <div
              className={`border rounded-lg p-2.5 flex-1 ${
                fin.alerts.length > 0
                  ? "bg-amber-50 border-amber-200"
                  : "bg-emerald-50/50 border-emerald-200"
              }`}
            >
              <div className="text-[10px] font-bold uppercase tracking-wider mb-1 text-slate-800">
                {fin.alerts.length > 0
                  ? `Guardrail Flags (${fin.alerts.length})`
                  : "Set-Price Compliance"}
              </div>
              {fin.alerts.length === 0 ? (
                <div className="text-[11px] text-emerald-800 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  Matches across-the-board Set-Price Book &amp; margin floor.
                </div>
              ) : (
                <ul className="text-[10px] text-amber-900 list-disc pl-4 space-y-0.5">
                  {fin.alerts.map((a, i) => (
                    <li key={i}>{a.message}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>

        {/* 4. Scope vs Sub Spread Table */}
        <div className="border border-slate-200 rounded-lg overflow-hidden">
          <div className="bg-slate-100 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-700 border-b border-slate-200 flex justify-between">
            <span>Contract Scope: Set-Price Book vs. Sub Payout</span>
            <span>
              {bid.scopeItems.length} Services · {fin.totalVisitsPerYear} Peak
              Visits/Yr
            </span>
          </div>
          <table className="w-full text-[11px] tabular-nums">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 text-left">
                <th className="py-1 px-3">Service</th>
                <th className="py-1 px-2 text-right">Qty &amp; Visits</th>
                <th className="py-1 px-2 text-right">Set Rate</th>
                <th className="py-1 px-2 text-right">Client Total</th>
                <th className="py-1 px-2 text-right">Sub + Mat Cost</th>
                <th className="py-1 px-3 text-right">Spread</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {bid.scopeItems.map((item, idx) => {
                const line = fin.lines[idx];
                return (
                  <tr key={item.id}>
                    <td className="py-1 px-3 font-medium text-slate-800">
                      {item.name}
                    </td>
                    <td className="py-1 px-2 text-right">
                      {item.quantity} {item.unit} × {item.visitsPerYear}
                    </td>
                    <td className="py-1 px-2 text-right">
                      ${line?.activeClientRate.toFixed(2)}
                    </td>
                    <td className="py-1 px-2 text-right font-bold">
                      {formatCurrencyWhole(line?.lineClientTotal || 0)}
                    </td>
                    <td className="py-1 px-2 text-right text-slate-700">
                      {formatCurrencyWhole(line?.lineTotalCost || 0)}
                    </td>
                    <td className="py-1 px-3 text-right font-bold text-emerald-700">
                      {(line?.lineMarginPercent || 0).toFixed(0)}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* 5. Boss Sign-Off */}
        <div className="border-t-2 border-slate-200 pt-3">
          <div className="no-print flex flex-col sm:flex-row gap-3 items-stretch sm:items-end justify-between bg-slate-50 p-3 rounded-lg border border-slate-200">
            <div className="flex-1">
              <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                Boss / Manager Review Notes
              </label>
              <input
                value={bossNotes}
                onChange={(e) => setBossNotes(e.target.value)}
                placeholder="Optional note before approving or requesting revision..."
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
              />
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={updating}
                onClick={() => handleBossDecision("Revision Requested")}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-800 text-xs font-bold"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Request Revision
              </button>
              <button
                type="button"
                disabled={updating}
                onClick={() => handleBossDecision("Approved")}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Approve Contract
              </button>
            </div>
          </div>

          <div className="hidden print:flex justify-between items-end pt-2 text-xs text-slate-700">
            <div>
              <strong>Boss Decision:</strong> [ &nbsp; ] Approved &nbsp;&nbsp; [
              &nbsp; ] Revise {bid.bossNotes ? `| Note: ${bid.bossNotes}` : ""}
            </div>
            <div className="flex gap-6">
              <span>Signature: ___________________________</span>
              <span>Date: ____________</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
