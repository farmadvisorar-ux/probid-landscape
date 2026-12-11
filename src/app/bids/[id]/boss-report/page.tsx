"use client";

import { use, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Copy,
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
  getScopeItemManHours,
  getScopeItemMaterialCost,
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

  const expenseRows = [
    {
      label: "Materials + Sales Tax + Delivery",
      cost: fin.totalMaterialCost,
      note:
        fin.materialDeliveryCost > 0
          ? `Incl. ${formatCurrencyWhole(fin.materialDeliveryCost)} delivery`
          : `Incl. ${formatCurrencyWhole(fin.materialSalesTax)} tax`,
    },
    {
      label: "On-Site Productive Labor (Burdened)",
      cost: fin.onSiteLaborCost,
      note: `${fin.totalOnSiteManHours} hrs @ $${fin.burdenedHourlyRate}/hr`,
    },
    {
      label: "Drive & Haul Labor (Burdened)",
      cost: fin.driveTravelLaborCost,
      note: `${fin.totalDriveManHours} hrs (${fin.crewRoundTrips} crew + ${
        bid.logistics.haulMode === "self-haul" ? fin.estimatedHaulTrips : 0
      } haul trips)`,
    },
    {
      label: "Fuel, Fleet Wear-and-Tear & Tolls",
      cost: fin.totalFuelAndFleetCost,
      note: `${fin.totalMilesDriven} mi | Fuel ${formatCurrencyWhole(fin.fuelCost)}`,
    },
    {
      label: "Equipment Recovery & Rentals",
      cost: fin.totalEquipmentCost,
      note: `Owned ${formatCurrencyWhole(fin.ownedEquipmentCost)} / Rental ${formatCurrencyWhole(
        fin.rentalEquipmentCost
      )}`,
    },
    {
      label: "Dump / Disposal, Subs & Permits",
      cost: fin.disposalAndSubsCost,
      note: `${bid.otherExpenses.length} line item(s)`,
    },
  ];

  const supplier = bid.logistics.selectedSupplier;

  return (
    <div className="min-h-screen bg-slate-200 py-5 px-3 sm:px-6 print:bg-white print:p-0">
      {/* Action Toolbar (Hidden in Print/PDF) */}
      <div className="no-print max-w-[8.5in] mx-auto mb-4 flex flex-wrap items-center justify-between gap-2 bg-slate-900 text-white px-4 py-3 rounded-xl shadow">
        <div className="flex items-center gap-3">
          <Link
            href={`/bids/${bid.id}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-white"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Bid
          </Link>
          <span className="text-slate-600">|</span>
          <span className="text-xs font-bold text-emerald-400">
            1-Page Boss Executive Summary
          </span>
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
        {/* 1. Compact Executive Header */}
        <div className="flex items-start justify-between gap-4 border-b-2 border-brand-900 pb-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-widest text-brand-700">
              {settings.companyName} · Executive Bid Review (1-Page Glance)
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
                <strong>Site:</strong> {bid.jobAddress}
              </span>
            </div>
          </div>

          <div className="text-right shrink-0">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border bg-slate-100 border-slate-300 text-slate-800">
              {bid.status}
            </div>
            <div className="text-[11px] text-slate-600 mt-1 font-mono">
              {bid.bidNumber} · {bid.contractType}
            </div>
            <div className="text-[11px] text-slate-500">
              Est: {bid.estimatorName} · {new Date(bid.updatedAt).toLocaleDateString()}
            </div>
          </div>
        </div>

        {/* 2. Hero KPI Strip (6 At-a-Glance Metrics) */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 tabular-nums">
          <div className="bg-brand-950 text-white rounded-lg p-2.5">
            <div className="text-[10px] uppercase tracking-wider text-brand-200 font-semibold">
              Total Bid Price
            </div>
            <div className="text-lg font-extrabold leading-tight mt-0.5">
              {formatCurrencyWhole(fin.finalBidPrice)}
            </div>
            <div className="text-[10px] text-brand-200">
              {bid.contractMonths > 1
                ? `${formatCurrencyWhole(fin.monthlyPrice)}/mo (${bid.contractMonths}m)`
                : "One-Time Project"}
            </div>
          </div>

          <div className="bg-slate-100 rounded-lg p-2.5 border border-slate-200">
            <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
              Direct Cost
            </div>
            <div className="text-base font-bold text-slate-900 mt-0.5">
              {formatCurrencyWhole(fin.totalDirectCost)}
            </div>
            <div className="text-[10px] text-slate-500">
              Break-Even: {formatCurrencyWhole(fin.breakEvenPrice)}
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

          <div className="bg-slate-100 rounded-lg p-2.5 border border-slate-200">
            <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
              Labor &amp; RPMH
            </div>
            <div className="text-base font-bold text-slate-900 mt-0.5">
              {fin.totalManHours} hrs
            </div>
            <div className="text-[10px] text-slate-600">
              ${fin.revenuePerManHour.toFixed(0)}/man-hr · {fin.estimatedCrewDays}d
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

        {/* 3. Two-Column Core: Complete Expense Breakdown + Supplier & Logistics Snapshot */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          {/* Complete Expense Table */}
          <div className="md:col-span-7 border border-slate-200 rounded-lg overflow-hidden">
            <div className="bg-slate-100 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-700 border-b border-slate-200">
              Complete Cost, Fuel, Labor &amp; Overhead Breakdown
            </div>
            <table className="w-full text-xs tabular-nums">
              <tbody className="divide-y divide-slate-100">
                {expenseRows.map((row) => {
                  const pct =
                    fin.finalBidPrice > 0
                      ? (row.cost / fin.finalBidPrice) * 100
                      : 0;
                  return (
                    <tr key={row.label}>
                      <td className="py-1.5 px-3">
                        <div className="font-semibold text-slate-800">
                          {row.label}
                        </div>
                        <div className="text-[10px] text-slate-500">{row.note}</div>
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
                    Overhead ({settings.overheadPercent}%) + Contingency (
                    {settings.contingencyPercent}%)
                  </td>
                  <td className="py-1.5 px-2 text-right">
                    {formatCurrency(fin.overheadCost + fin.contingencyCost)}
                  </td>
                  <td className="py-1.5 px-3 text-right text-slate-500">
                    {fin.finalBidPrice > 0
                      ? (
                          ((fin.overheadCost + fin.contingencyCost) /
                            fin.finalBidPrice) *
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

          {/* Supplier & Logistics Box */}
          <div className="md:col-span-5 flex flex-col gap-3">
            <div className="border border-slate-200 rounded-lg p-3 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-700 border-b border-slate-100 pb-1">
                <span className="flex items-center gap-1">
                  <Truck className="w-3.5 h-3.5 text-brand-600" />
                  Selected Rock / Mulch Yard
                </span>
                <span className="text-[10px] font-semibold text-brand-700">
                  {bid.logistics.haulMode === "self-haul"
                    ? "Self-Haul"
                    : "Yard Delivery"}
                </span>
              </div>

              {supplier ? (
                <div className="text-xs space-y-1">
                  <div className="font-bold text-slate-900">{supplier.name}</div>
                  <div className="text-[11px] text-slate-600 flex items-start gap-1">
                    <MapPin className="w-3 h-3 mt-0.5 shrink-0 text-slate-400" />
                    <span>{supplier.address}</span>
                  </div>
                  <div className="text-[11px] font-semibold text-brand-700 flex items-center gap-1">
                    <Phone className="w-3 h-3 shrink-0" />
                    <span>{supplier.phone}</span>
                  </div>
                  <div className="text-[11px] text-slate-700 flex items-start gap-1">
                    <Clock className="w-3 h-3 mt-0.5 shrink-0 text-slate-400" />
                    <span>{supplier.hours}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 pt-1 text-[11px] bg-slate-50 p-2 rounded tabular-nums">
                    <div>
                      Yard → Job:{" "}
                      <strong>{supplier.distanceFromJobMiles ?? "?"} mi</strong>
                    </div>
                    <div>
                      Haul Loads: <strong>{fin.estimatedHaulTrips}</strong>
                    </div>
                    <div>
                      Total Miles: <strong>{fin.totalMilesDriven} mi</strong>
                    </div>
                    <div>
                      Fuel Cost: <strong>{formatCurrencyWhole(fin.fuelCost)}</strong>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-xs text-slate-500 py-1">
                  No bulk supply yard attached (Shop → Site:{" "}
                  {bid.logistics.shopToJobMiles} mi, {fin.crewRoundTrips} crew
                  round trips, {fin.totalMilesDriven} total miles).
                </div>
              )}
            </div>

            {/* Guardrail Alerts / Notes */}
            <div
              className={`border rounded-lg p-3 flex-1 ${
                fin.alerts.length > 0
                  ? "bg-amber-50 border-amber-200"
                  : "bg-emerald-50/50 border-emerald-200"
              }`}
            >
              <div className="text-[11px] font-bold uppercase tracking-wider mb-1 text-slate-800">
                {fin.alerts.length > 0
                  ? `Guardrail Alerts (${fin.alerts.length})`
                  : "Pricing Standard Check"}
              </div>
              {fin.alerts.length === 0 ? (
                <div className="text-xs text-emerald-800 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  100% compliant with company production rates, overhead, and
                  margin floor.
                </div>
              ) : (
                <ul className="text-[11px] text-amber-900 list-disc pl-4 space-y-0.5">
                  {fin.alerts.map((a, i) => (
                    <li key={i}>{a.message}</li>
                  ))}
                </ul>
              )}
              {bid.notes && (
                <div className="text-[11px] text-slate-700 mt-2 pt-1.5 border-t border-slate-200/70">
                  <strong>Estimator Note:</strong> {bid.notes}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 4. Concise Scope Summary Table */}
        <div className="border border-slate-200 rounded-lg overflow-hidden">
          <div className="bg-slate-100 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-700 border-b border-slate-200 flex justify-between">
            <span>Included Scope of Work ({bid.scopeItems.length} Items)</span>
            <span>
              Crew: {bid.logistics.crewSize} Men · Est. {fin.estimatedCrewDays}{" "}
              Crew Days
            </span>
          </div>
          <table className="w-full text-[11px] tabular-nums">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 text-left">
                <th className="py-1 px-3">Service / Material</th>
                <th className="py-1 px-2 text-right">Qty &amp; Unit</th>
                <th className="py-1 px-2 text-right">Visits/Yr</th>
                <th className="py-1 px-2 text-right">Man-Hrs</th>
                <th className="py-1 px-3 text-right">Mat. Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {bid.scopeItems.map((item) => (
                <tr key={item.id}>
                  <td className="py-1 px-3 font-medium text-slate-800">
                    {item.name}
                  </td>
                  <td className="py-1 px-2 text-right">
                    {item.quantity} {item.unit}
                  </td>
                  <td className="py-1 px-2 text-right">{item.visitsPerYear}x</td>
                  <td className="py-1 px-2 text-right">
                    {getScopeItemManHours(item).toFixed(1)}h
                  </td>
                  <td className="py-1 px-3 text-right">
                    {formatCurrencyWhole(getScopeItemMaterialCost(item))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* 5. Boss Sign-Off Footer (Interactive in Web App + Clean Signature Line in Print) */}
        <div className="border-t-2 border-slate-200 pt-3">
          <div className="no-print flex flex-col sm:flex-row gap-3 items-stretch sm:items-end justify-between bg-slate-50 p-3 rounded-lg border border-slate-200">
            <div className="flex-1">
              <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                Boss / Manager Review Notes
              </label>
              <input
                value={bossNotes}
                onChange={(e) => setBossNotes(e.target.value)}
                placeholder="Optional feedback, pricing adjustment, or go-ahead note..."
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
                Approve Bid
              </button>
            </div>
          </div>

          <div className="hidden print:flex justify-between items-end pt-2 text-xs text-slate-700">
            <div>
              <strong>Boss Decision:</strong> [ &nbsp; ] Approved &nbsp;&nbsp; [ &nbsp; ]
              Revise &nbsp;&nbsp;
              {bid.bossNotes ? `| Note: ${bid.bossNotes}` : ""}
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
