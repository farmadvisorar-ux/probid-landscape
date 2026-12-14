"use client";

import { Suspense, use, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Copy,
  FileText,
  Handshake,
  Home,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Printer,
  RotateCcw,
  ShieldCheck,
  Truck,
} from "lucide-react";
import {
  decodeShareSnapshot,
  encodeShareSnapshot,
  loadSingleBid,
  saveBidEverywhere,
} from "@/lib/clientStore";
import {
  calculateBidFinancials,
  formatCurrency,
  formatCurrencyWhole,
} from "@/lib/pricing";
import { Bid, CompanySettings } from "@/types";

function BossReportContent({ id }: { id: string }) {
  const searchParams = useSearchParams();
  const [bid, setBid] = useState<Bid | null>(null);
  const [settings, setSettings] = useState<CompanySettings | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [bossNotes, setBossNotes] = useState("");
  const [updating, setUpdating] = useState(false);
  const [copiedMode, setCopiedMode] = useState<"link" | "text" | null>(null);

  useEffect(() => {
    const encoded = searchParams.get("d");
    if (encoded) {
      const snap = decodeShareSnapshot<{ bid: Bid; settings: CompanySettings }>(
        encoded
      );
      if (snap?.bid && snap?.settings) {
        setBid(snap.bid);
        setSettings(snap.settings);
        setBossNotes(snap.bid.bossNotes || "");
        return;
      }
    }

    loadSingleBid(id).then(({ bid: b, settings: s }) => {
      setSettings(s);
      if (!b) {
        setNotFound(true);
        return;
      }
      setBid(b);
      setBossNotes(b.bossNotes || "");
    });
  }, [id, searchParams]);

  const fin = useMemo(() => {
    if (!bid || !settings) return null;
    return calculateBidFinancials(bid, settings);
  }, [bid, settings]);

  function getSelfContainedUrl(): string {
    if (typeof window === "undefined" || !bid || !settings) return "";
    const token = encodeShareSnapshot({ bid, settings });
    return `${window.location.origin}/bids/${bid.id}/boss-report${
      token ? `?d=${token}` : ""
    }`;
  }

  function buildExecutiveText(): string {
    if (!bid || !fin) return "";
    return [
      `HARRISON LANDSCAPE PRO — 1-PAGE BID SUMMARY`,
      `Property: ${bid.propertyName || bid.title} (${bid.propertyType})`,
      `Address: ${bid.jobAddress}`,
      `Client Price: ${formatCurrencyWhole(fin.finalContractPrice)}${
        bid.contractMonths > 1
          ? ` (${formatCurrencyWhole(fin.monthlyBilling)}/mo x ${bid.contractMonths}m)`
          : ""
      }`,
      `Sub Pay: ${formatCurrencyWhole(fin.subcontractorFinalCost)} | All-In Cost: ${formatCurrencyWhole(
        fin.totalAllInCost
      )}`,
      `Net Profit: ${formatCurrencyWhole(fin.netProfit)} (${fin.grossMarginPercent.toFixed(
        1
      )}% Gross / ${fin.netMarginPercent.toFixed(1)}% Net)`,
      `Open 1-Page Report: ${getSelfContainedUrl()}`,
    ].join("\n");
  }

  function handleCopyLink() {
    navigator.clipboard.writeText(getSelfContainedUrl());
    setCopiedMode("link");
    setTimeout(() => setCopiedMode(null), 2200);
  }

  function handleCopyText() {
    navigator.clipboard.writeText(buildExecutiveText());
    setCopiedMode("text");
    setTimeout(() => setCopiedMode(null), 2200);
  }

  async function handleBossDecision(status: "Approved" | "Revision Requested") {
    if (!bid) return;
    setUpdating(true);
    try {
      const saved = await saveBidEverywhere({
        ...bid,
        status,
        bossNotes,
        bossReviewedAt: new Date().toISOString(),
        bossReviewedBy: "Owner / Operations Manager",
      });
      setBid(saved);
    } finally {
      setUpdating(false);
    }
  }

  if (notFound) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-xl font-bold text-slate-900">Report Not Found</h1>
        <Link
          href="/"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-bold"
        >
          <Home className="w-4 h-4" /> Return to Home
        </Link>
      </div>
    );
  }

  if (!bid || !settings || !fin) {
    return (
      <div className="p-8 text-center text-slate-500 text-sm">
        Opening 1-Page Boss Report...
      </div>
    );
  }

  const supplier = bid.logistics.selectedSupplier;
  const mailtoHref = `mailto:?subject=${encodeURIComponent(
    `[Bid Review] ${bid.propertyName || bid.title} — ${formatCurrencyWhole(
      fin.finalContractPrice
    )}`
  )}&body=${encodeURIComponent(buildExecutiveText())}`;

  const expenseRows = [
    {
      label: "Subcontractor Pay",
      cost: fin.subcontractorFinalCost,
      note: bid.subcontractor.lumpSumQuoteOverride
        ? `Flat sub quote (${bid.subcontractor.companyName || "Sub TBD"})`
        : `${fin.subPayoutRatioPercent.toFixed(1)}% of contract revenue`,
    },
    {
      label: "Direct Materials & Yard Delivery",
      cost: fin.totalDirectMaterialCost,
      note:
        bid.logistics.materialSupplyMode === "company-direct"
          ? `Mat ${formatCurrencyWhole(fin.directMaterialSubtotal)} + Tax ${formatCurrencyWhole(
              fin.directMaterialTax
            )} + Deliv ${formatCurrencyWhole(fin.materialDeliveryCost)}`
          : "Included in subcontractor rate",
    },
    {
      label: "Gas, Mileage & Site Travel",
      cost: fin.totalTravelAndGasCost,
      note: `${bid.logistics.siteInspectionVisits} site visits (${fin.inspectionMilesTotal} mi)`,
    },
    {
      label: "Insurance/COI, Dump Fees & Permits",
      cost: fin.otherExpensesCost,
      note: `${bid.otherExpenses.length} extra item(s)`,
    },
    {
      label: `Company Overhead (${settings.overheadAdminPercent}%) + Contingency (${settings.contingencyPercent}%)`,
      cost: fin.overheadAdminCost + fin.contingencyCost,
      note: "Admin, billing & risk buffer",
    },
  ];

  return (
    <div className="min-h-screen bg-slate-200 py-5 px-3 sm:px-6 print:bg-white print:p-0">
      {/* Top Action Bar (Hidden on Print) */}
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
            Edit Estimate
          </Link>
          <Link
            href={`/bids/${bid.id}/proposal`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200"
          >
            <FileText className="w-3.5 h-3.5" />
            Client Proposal
          </Link>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={handleCopyText}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold"
          >
            <MessageSquare className="w-3.5 h-3.5 text-emerald-400" />
            {copiedMode === "text" ? "Text Copied!" : "Copy Text"}
          </button>
          <button
            onClick={handleCopyLink}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold"
          >
            <Copy className="w-3.5 h-3.5" />
            {copiedMode === "link" ? "Link Copied!" : "Copy Boss Link"}
          </button>
          <a
            href={mailtoHref}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold"
          >
            <Mail className="w-3.5 h-3.5" />
            Email
          </a>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
          >
            <Printer className="w-3.5 h-3.5" />
            Print / Save PDF
          </button>
        </div>
      </div>

      {/* STRICT 1-PAGE US LETTER EXECUTIVE SHEET */}
      <div className="boss-report-sheet max-w-[8.5in] mx-auto bg-white rounded-xl shadow-lg border border-slate-300 p-6 sm:p-7 space-y-4 text-slate-900">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b-2 border-slate-900 pb-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-widest text-emerald-700">
              {settings.companyName} · 1-Page Executive Bid Summary
            </div>
            <h1 className="text-xl font-extrabold text-slate-900 leading-tight mt-0.5">
              {bid.propertyName || bid.title}
            </h1>
            <div className="text-xs text-slate-600 mt-1 flex flex-wrap gap-x-3 gap-y-0.5">
              <span>
                <strong>Type:</strong> {bid.propertyType}
              </span>
              {bid.clientName && (
                <span>
                  <strong>Client:</strong> {bid.clientName}
                </span>
              )}
              <span>
                <strong>Address:</strong> {bid.jobAddress}
              </span>
            </div>
          </div>

          <div className="text-right shrink-0">
            <div className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold border bg-slate-100 border-slate-300 text-slate-800">
              {bid.status}
            </div>
            <div className="text-[11px] text-slate-600 mt-1 font-mono">
              {bid.bidNumber} ·{" "}
              {bid.contractMonths > 1
                ? `${bid.contractMonths}-Month Contract`
                : "One-Time Project"}
            </div>
            <div className="text-[11px] text-slate-500">
              By {bid.estimatorName} ·{" "}
              {new Date(bid.updatedAt).toLocaleDateString()}
            </div>
          </div>
        </div>

        {/* 4 Big At-a-Glance Hero Boxes */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 tabular-nums">
          <div className="bg-slate-900 text-white rounded-lg p-3">
            <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
              Client Price
            </div>
            <div className="text-xl font-extrabold leading-tight mt-0.5">
              {formatCurrencyWhole(fin.finalContractPrice)}
            </div>
            <div className="text-[11px] text-emerald-400 font-semibold mt-0.5">
              {bid.contractMonths > 1
                ? `${formatCurrencyWhole(fin.monthlyBilling)} / mo`
                : "One-Time Billing"}
            </div>
          </div>

          <div className="bg-slate-100 rounded-lg p-3 border border-slate-200">
            <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
              All-In Cost (Sub + OH)
            </div>
            <div className="text-lg font-extrabold text-slate-900 mt-0.5">
              {formatCurrencyWhole(fin.totalAllInCost)}
            </div>
            <div className="text-[11px] text-slate-600 mt-0.5">
              Sub Pay: {formatCurrencyWhole(fin.subcontractorFinalCost)}
            </div>
          </div>

          <div className="bg-emerald-50/70 rounded-lg p-3 border border-emerald-200">
            <div className="text-[10px] uppercase tracking-wider text-emerald-800 font-semibold">
              Net Profit (Clear)
            </div>
            <div className="text-lg font-extrabold text-emerald-800 mt-0.5">
              {formatCurrencyWhole(fin.netProfit)}
            </div>
            <div className="text-[11px] text-emerald-700 font-semibold mt-0.5">
              {bid.contractMonths > 1
                ? `${formatCurrencyWhole(fin.netProfit / bid.contractMonths)}/mo clear`
                : `${fin.netMarginPercent.toFixed(1)}% Net`}
            </div>
          </div>

          <div
            className={`rounded-lg p-3 border ${
              fin.marginHealth === "healthy"
                ? "bg-emerald-50 border-emerald-300 text-emerald-900"
                : fin.marginHealth === "caution"
                ? "bg-amber-50 border-amber-300 text-amber-900"
                : "bg-rose-50 border-rose-300 text-rose-900"
            }`}
          >
            <div className="text-[10px] uppercase tracking-wider font-semibold">
              Gross Margin
            </div>
            <div className="text-lg font-extrabold mt-0.5 flex items-center gap-1">
              {fin.marginHealth === "healthy" ? (
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-rose-600" />
              )}
              {fin.grossMarginPercent.toFixed(1)}%
            </div>
            <div className="text-[11px] opacity-85 mt-0.5">
              Target {settings.targetGrossMarginPercent}% · Min{" "}
              {settings.minGrossMarginPercent}%
            </div>
          </div>
        </div>

        {/* Middle Section: Complete Expense Breakdown + Sub & Closest Yard */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-7 border border-slate-200 rounded-lg overflow-hidden">
            <div className="bg-slate-100 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-700 border-b border-slate-200">
              Complete Expense Breakdown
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
                <tr className="bg-emerald-50 font-extrabold text-emerald-900">
                  <td className="py-2 px-3">Bottom-Line Net Profit</td>
                  <td className="py-2 px-2 text-right">
                    {formatCurrency(fin.netProfit)}
                  </td>
                  <td className="py-2 px-3 text-right">
                    {fin.netMarginPercent.toFixed(1)}%
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="md:col-span-5 flex flex-col gap-2.5">
            <div className="border border-slate-200 rounded-lg p-3 space-y-1 text-xs">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-700 border-b border-slate-100 pb-1">
                <span className="flex items-center gap-1">
                  <Handshake className="w-3.5 h-3.5 text-emerald-600" />
                  Subcontractor
                </span>
                <span
                  className={`text-[10px] font-bold ${
                    bid.subcontractor.coiVerified
                      ? "text-emerald-700"
                      : "text-amber-700"
                  }`}
                >
                  {bid.subcontractor.coiVerified ? "COI Verified" : "COI Needed"}
                </span>
              </div>
              <div className="font-bold text-slate-900">
                {bid.subcontractor.companyName || "To Be Assigned"}
              </div>
              {bid.subcontractor.phone && (
                <div className="text-[11px] text-slate-600">
                  Phone: {bid.subcontractor.phone}
                </div>
              )}
            </div>

            <div className="border border-slate-200 rounded-lg p-3 space-y-1 text-xs">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-700 border-b border-slate-100 pb-1">
                <span className="flex items-center gap-1">
                  <Truck className="w-3.5 h-3.5 text-emerald-600" />
                  Closest Rock / Mulch Yard
                </span>
                <span className="text-[10px] font-semibold text-emerald-700">
                  {bid.logistics.materialSupplyMode === "company-direct"
                    ? "Direct Buy"
                    : "Sub Supplies"}
                </span>
              </div>
              {supplier ? (
                <div className="space-y-0.5 text-[11px]">
                  <div className="font-bold text-slate-900 text-xs">
                    {supplier.name}
                  </div>
                  <div className="text-slate-600 flex items-center gap-1">
                    <MapPin className="w-3 h-3 shrink-0 text-slate-400" />
                    <span>
                      {supplier.distanceFromJobMiles ?? "?"} mi from job (
                      {supplier.driveTimeFromJobMins ?? "?"} min)
                    </span>
                  </div>
                  <div className="font-bold text-emerald-700 flex items-center gap-1">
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
                  No local supply yard attached to this quote.
                </div>
              )}
            </div>

            <div
              className={`border rounded-lg p-2.5 flex-1 ${
                fin.alerts.length > 0
                  ? "bg-amber-50 border-amber-200"
                  : "bg-emerald-50/50 border-emerald-200"
              }`}
            >
              <div className="text-[10px] font-bold uppercase tracking-wider mb-1 text-slate-800">
                Standard Pricing Check
              </div>
              {fin.alerts.length === 0 ? (
                <div className="text-[11px] text-emerald-800 flex items-center gap-1.5 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  100% aligned with standard company pricing ({formatCurrencyWhole(
                    fin.setPriceBookTotal
                  )}).
                </div>
              ) : (
                <ul className="text-[10px] text-amber-900 list-disc pl-4 space-y-0.5">
                  {fin.alerts.map((a, i) => (
                    <li key={i}>{a.message}</li>
                  ))}
                </ul>
              )}
              {bid.notes && (
                <div className="text-[11px] text-slate-700 mt-1.5 pt-1.5 border-t border-slate-200/70">
                  <strong>Note:</strong> {bid.notes}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Scope Table */}
        <div className="border border-slate-200 rounded-lg overflow-hidden">
          <div className="bg-slate-100 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-700 border-b border-slate-200 flex justify-between">
            <span>Included Services ({bid.scopeItems.length})</span>
            <span>
              Standard Book Price: {formatCurrencyWhole(fin.setPriceBookTotal)}
            </span>
          </div>
          <table className="w-full text-[11px] tabular-nums">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 text-left">
                <th className="py-1 px-3">Service</th>
                <th className="py-1 px-2 text-right">Qty &amp; Visits</th>
                <th className="py-1 px-2 text-right">Rate</th>
                <th className="py-1 px-2 text-right">Client Price</th>
                <th className="py-1 px-2 text-right">Sub Cost</th>
                <th className="py-1 px-3 text-right">Margin</th>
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

        {/* Boss Sign-Off */}
        <div className="border-t-2 border-slate-200 pt-3">
          <div className="no-print flex flex-col sm:flex-row gap-3 items-stretch sm:items-end justify-between bg-slate-50 p-3 rounded-lg border border-slate-200">
            <div className="flex-1">
              <label className="block text-[11px] font-bold uppercase text-slate-600 mb-1">
                Boss Decision Notes
              </label>
              <input
                value={bossNotes}
                onChange={(e) => setBossNotes(e.target.value)}
                placeholder="Optional feedback or approval note..."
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
                Request Changes
              </button>
              <button
                type="button"
                disabled={updating}
                onClick={() => handleBossDecision("Approved")}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Approve Bid
              </button>
            </div>
          </div>

          <div className="hidden print:flex justify-between items-end pt-2 text-xs text-slate-700">
            <div>
              <strong>Decision:</strong> [ &nbsp; ] Approved &nbsp;&nbsp; [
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

export default function BossReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-slate-500 text-sm">
          Opening 1-Page Boss Report...
        </div>
      }
    >
      <BossReportContent id={id} />
    </Suspense>
  );
}
