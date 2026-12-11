"use client";

import { use, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, FileCheck2, Home, Printer, Trees } from "lucide-react";
import {
  calculateBidFinancials,
  formatCurrency,
  formatCurrencyWhole,
} from "@/lib/pricing";
import { Bid, CompanySettings } from "@/types";

export default function ClientProposalPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [bid, setBid] = useState<Bid | null>(null);
  const [settings, setSettings] = useState<CompanySettings | null>(null);

  useEffect(() => {
    fetch(`/api/bids/${id}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.bid) setBid(d.bid);
        if (d.settings) setSettings(d.settings);
      });
  }, [id]);

  const fin = useMemo(() => {
    if (!bid || !settings) return null;
    return calculateBidFinancials(bid, settings);
  }, [bid, settings]);

  if (!bid || !settings || !fin) {
    return (
      <div className="p-8 text-center text-slate-500">
        Loading Client Proposal...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-200 py-6 px-4 print:bg-white print:p-0">
      <div className="no-print max-w-[8.5in] mx-auto mb-4 flex flex-wrap items-center justify-between gap-2 bg-slate-900 text-white px-4 py-3 rounded-xl">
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
            <ArrowLeft className="w-3.5 h-3.5" /> Edit Worksheet
          </Link>
          <Link
            href={`/bids/${bid.id}/boss-report`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200"
          >
            <FileCheck2 className="w-3.5 h-3.5 text-emerald-400" /> 1-Page Boss Report
          </Link>
        </div>
        <button
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
        >
          <Printer className="w-3.5 h-3.5" />
          Print / Save Client PDF
        </button>
      </div>

      <div className="boss-report-sheet max-w-[8.5in] mx-auto bg-white rounded-xl shadow-lg border border-slate-300 p-8 space-y-6 text-slate-900">
        <div className="flex justify-between items-start border-b-2 border-brand-800 pb-5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-brand-800 text-white flex items-center justify-center">
              <Trees className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-brand-950">
                {settings.companyName}
              </h1>
              <div className="text-xs text-slate-600">
                {settings.companyPhone} · {settings.companyEmail}
              </div>
            </div>
          </div>

          <div className="text-right">
            <div className="text-xs uppercase font-bold tracking-widest text-brand-700">
              Commercial Grounds Proposal
            </div>
            <div className="font-mono text-sm font-bold text-slate-900 mt-0.5">
              {bid.bidNumber}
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
              {bid.clientName || "Commercial Client"}
            </div>
            {bid.clientContact && (
              <div className="text-xs text-slate-600">
                Attn: {bid.clientContact}
              </div>
            )}
          </div>
          <div>
            <div className="text-[11px] uppercase font-bold text-slate-500">
              Service Property
            </div>
            <div className="font-bold text-slate-900 mt-0.5">
              {bid.propertyName || bid.title}
            </div>
            <div className="text-xs text-slate-600">{bid.jobAddress}</div>
            <div className="text-xs text-slate-600 mt-0.5">
              Contract Type: <strong>{bid.contractType}</strong>
            </div>
          </div>
        </div>

        <div>
          <h2 className="text-sm font-bold uppercase tracking-wider text-brand-900 mb-2">
            Proposed Scope of Services — {bid.title}
          </h2>
          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="bg-slate-100 text-xs uppercase text-slate-600 border-b border-slate-200">
                  <th className="py-2.5 px-4">Service Description</th>
                  <th className="py-2.5 px-4 text-right">Quantity</th>
                  <th className="py-2.5 px-4 text-right">Annual Frequency</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bid.scopeItems.map((item) => (
                  <tr key={item.id}>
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

        <div className="bg-brand-950 text-white rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 tabular-nums">
          <div>
            <div className="text-xs uppercase tracking-wider text-brand-200 font-semibold">
              Total Commercial Investment
            </div>
            <div className="text-xs text-brand-100/80 mt-1">
              Turnkey managed commercial grounds program including vetted field
              crews, materials, quality inspections, and site cleanup.
            </div>
          </div>
          <div className="text-right shrink-0">
            <div className="text-3xl font-extrabold">
              {formatCurrency(fin.finalContractPrice)}
            </div>
            {bid.contractMonths > 1 && (
              <div className="text-sm font-semibold text-brand-200 mt-0.5">
                Equal Monthly Billing: {formatCurrencyWhole(fin.monthlyBilling)}{" "}
                / month ({bid.contractMonths} months)
              </div>
            )}
          </div>
        </div>

        <div className="text-xs text-slate-600 space-y-2 border-t border-slate-200 pt-4">
          <div>
            <strong className="text-slate-900">Exclusions &amp; Conditions:</strong>{" "}
            {bid.exclusions}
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
              {settings.companyName}
            </div>
            <div>Prepared By: {bid.estimatorName}</div>
            <div>Signature: _________________________________________</div>
            <div>Date: {new Date().toLocaleDateString()}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
