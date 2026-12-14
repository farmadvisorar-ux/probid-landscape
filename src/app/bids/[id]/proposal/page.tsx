"use client";

import { Suspense, use, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Copy,
  FileCheck2,
  Home,
  Printer,
  Trees,
} from "lucide-react";
import {
  decodeShareSnapshot,
  encodeShareSnapshot,
  loadSingleBid,
} from "@/lib/clientStore";
import {
  calculateBidFinancials,
  formatCurrency,
  formatCurrencyWhole,
} from "@/lib/pricing";

interface SafeClientProposalSnapshot {
  companyName: string;
  companyPhone: string;
  companyEmail: string;
  bidNumber: string;
  title: string;
  clientName: string;
  clientContact: string;
  propertyName: string;
  jobAddress: string;
  contractType: string;
  contractMonths: number;
  estimatorName: string;
  exclusions: string;
  finalContractPrice: number;
  monthlyBilling: number;
  items: Array<{
    name: string;
    quantity: number;
    unit: string;
    visitsPerYear: number;
  }>;
}

function ClientProposalContent({ id }: { id: string }) {
  const searchParams = useSearchParams();
  const [snap, setSnap] = useState<SafeClientProposalSnapshot | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const encoded = searchParams.get("p");
    if (encoded) {
      const decoded = decodeShareSnapshot<SafeClientProposalSnapshot>(encoded);
      if (decoded) {
        setSnap(decoded);
        return;
      }
    }

    loadSingleBid(id).then(({ bid, settings }) => {
      if (!bid) {
        setNotFound(true);
        return;
      }
      const fin = calculateBidFinancials(bid, settings);
      setSnap({
        companyName: settings.companyName,
        companyPhone: settings.companyPhone,
        companyEmail: settings.companyEmail,
        bidNumber: bid.bidNumber,
        title: bid.title,
        clientName: bid.clientName,
        clientContact: bid.clientContact,
        propertyName: bid.propertyName,
        jobAddress: bid.jobAddress,
        contractType: bid.contractType,
        contractMonths: bid.contractMonths,
        estimatorName: bid.estimatorName,
        exclusions: bid.exclusions,
        finalContractPrice: fin.finalContractPrice,
        monthlyBilling: fin.monthlyBilling,
        items: bid.scopeItems.map((s) => ({
          name: s.name,
          quantity: s.quantity,
          unit: s.unit,
          visitsPerYear: s.visitsPerYear,
        })),
      });
    });
  }, [id, searchParams]);

  const shareUrl = useMemo(() => {
    if (typeof window === "undefined" || !snap) return "";
    // Strips ALL subcontractor payouts, internal notes, and margins!
    const token = encodeShareSnapshot(snap);
    return `${window.location.origin}/bids/${id}/proposal${
      token ? `?p=${token}` : ""
    }`;
  }, [id, snap]);

  function handleCopyClientLink() {
    if (!shareUrl) return;
    navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  }

  if (notFound) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-xl font-bold text-slate-900">Proposal Not Found</h1>
        <Link
          href="/"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 text-white text-sm font-bold"
        >
          <Home className="w-4 h-4" /> Return to Home
        </Link>
      </div>
    );
  }

  if (!snap) {
    return (
      <div className="p-8 text-center text-slate-500 text-sm">
        Opening Client Proposal...
      </div>
    );
  }

  const isClientSharedView = Boolean(searchParams.get("p"));

  return (
    <div className="min-h-screen bg-slate-200 py-6 px-4 print:bg-white print:p-0">
      <div className="no-print max-w-[8.5in] mx-auto mb-4 flex flex-wrap items-center justify-between gap-2 bg-slate-900 text-white px-4 py-3 rounded-xl">
        {!isClientSharedView ? (
          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white border border-slate-700"
            >
              <Home className="w-3.5 h-3.5 text-emerald-400" />
              Home
            </Link>
            <Link
              href={`/bids/${id}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Edit Estimate
            </Link>
            <Link
              href={`/bids/${id}/boss-report`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200"
            >
              <FileCheck2 className="w-3.5 h-3.5 text-emerald-400" /> 1-Page Boss
              Report
            </Link>
          </div>
        ) : (
          <div className="text-xs font-bold text-emerald-400">
            {snap.companyName} — Commercial Proposal
          </div>
        )}

        <div className="flex items-center gap-2">
          {!isClientSharedView && (
            <button
              onClick={handleCopyClientLink}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold"
            >
              <Copy className="w-3.5 h-3.5" />
              {copied ? "Client Link Copied!" : "Copy Client Link"}
            </button>
          )}
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
          >
            <Printer className="w-3.5 h-3.5" />
            Print / Save PDF
          </button>
        </div>
      </div>

      <div className="boss-report-sheet max-w-[8.5in] mx-auto bg-white rounded-xl shadow-lg border border-slate-300 p-8 space-y-6 text-slate-900">
        <div className="flex justify-between items-start border-b-2 border-slate-900 pb-5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-emerald-700 text-white flex items-center justify-center">
              <Trees className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-slate-900">
                {snap.companyName}
              </h1>
              <div className="text-xs text-slate-600">
                {snap.companyPhone} · {snap.companyEmail}
              </div>
            </div>
          </div>

          <div className="text-right">
            <div className="text-xs uppercase font-bold tracking-widest text-emerald-700">
              Commercial Grounds Proposal
            </div>
            <div className="font-mono text-sm font-bold text-slate-900 mt-0.5">
              {snap.bidNumber}
            </div>
            <div className="text-xs text-slate-500">
              Valid for 30 days · {new Date().toLocaleDateString()}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-6 bg-slate-50 p-4 rounded-xl border border-slate-200 text-sm">
          <div>
            <div className="text-[11px] uppercase font-bold text-slate-500">
              Prepared For
            </div>
            <div className="font-bold text-slate-900 mt-0.5">
              {snap.clientName || "Commercial Property Client"}
            </div>
            {snap.clientContact && (
              <div className="text-xs text-slate-600">
                Attn: {snap.clientContact}
              </div>
            )}
          </div>
          <div>
            <div className="text-[11px] uppercase font-bold text-slate-500">
              Service Property
            </div>
            <div className="font-bold text-slate-900 mt-0.5">
              {snap.propertyName || snap.title}
            </div>
            <div className="text-xs text-slate-600">{snap.jobAddress}</div>
            <div className="text-xs text-slate-600 mt-0.5">
              Program: <strong>{snap.contractType}</strong>
            </div>
          </div>
        </div>

        <div>
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900 mb-2">
            Scope of Services — {snap.title}
          </h2>
          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="bg-slate-100 text-xs uppercase text-slate-600 border-b border-slate-200">
                  <th className="py-2.5 px-4">Service Description</th>
                  <th className="py-2.5 px-4 text-right">Quantity</th>
                  <th className="py-2.5 px-4 text-right">Service Frequency</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {snap.items.map((item, i) => (
                  <tr key={i}>
                    <td className="py-2.5 px-4 font-semibold text-slate-900">
                      {item.name}
                    </td>
                    <td className="py-2.5 px-4 text-right tabular-nums text-slate-700">
                      {item.quantity} {item.unit}
                    </td>
                    <td className="py-2.5 px-4 text-right text-slate-700">
                      {item.visitsPerYear > 1
                        ? `${item.visitsPerYear} Visits / Year`
                        : "One-Time"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-slate-900 text-white rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 tabular-nums">
          <div>
            <div className="text-xs uppercase tracking-wider text-emerald-400 font-bold">
              Commercial Program Investment
            </div>
            <div className="text-xs text-slate-300 mt-1">
              Turnkey managed commercial grounds program including vetted field
              crews, materials, quality inspections, and site cleanup.
            </div>
          </div>
          <div className="text-right shrink-0">
            <div className="text-3xl font-extrabold">
              {formatCurrency(snap.finalContractPrice)}
            </div>
            {snap.contractMonths > 1 && (
              <div className="text-sm font-bold text-emerald-400 mt-0.5">
                Equal Monthly Billing:{" "}
                {formatCurrencyWhole(snap.monthlyBilling)} / month (
                {snap.contractMonths} months)
              </div>
            )}
          </div>
        </div>

        <div className="text-xs text-slate-600 space-y-2 border-t border-slate-200 pt-4">
          <div>
            <strong className="text-slate-900">Exclusions &amp; Conditions:</strong>{" "}
            {snap.exclusions}
          </div>
          <div>
            <strong className="text-slate-900">Payment Terms:</strong> Net 30
            from invoice date for approved commercial accounts.
          </div>
        </div>

        <div className="grid grid-cols-2 gap-8 pt-6 border-t border-slate-200 text-xs text-slate-700">
          <div className="space-y-4">
            <div className="font-bold text-slate-900 uppercase">
              Client Acceptance
            </div>
            <div>Authorized Signature: _______________________________</div>
            <div>Printed Name &amp; Title: _____________________________</div>
            <div>Date: _______________________</div>
          </div>
          <div className="space-y-4">
            <div className="font-bold text-slate-900 uppercase">
              {snap.companyName}
            </div>
            <div>Prepared By: {snap.estimatorName}</div>
            <div>Signature: _________________________________________</div>
            <div>Date: {new Date().toLocaleDateString()}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ClientProposalPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return (
    <Suspense
      fallback={
        <div className="p-8 text-center text-slate-500 text-sm">
          Opening Client Proposal...
        </div>
      }
    >
      <ClientProposalContent id={id} />
    </Suspense>
  );
}
