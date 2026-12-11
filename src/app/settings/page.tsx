"use client";

import { useEffect, useState } from "react";
import {
  BookOpen,
  Building2,
  Car,
  CheckCircle2,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { CompanySettings } from "@/types";

export default function SettingsPage() {
  const [settings, setSettings] = useState<CompanySettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);

  useEffect(() => {
    fetch("/api/settings", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setSettings(d.settings));
  }, []);

  async function handleSave() {
    if (!settings) return;
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const data = await res.json();
      setSettings(data.settings);
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 2500);
    } finally {
      setSaving(false);
    }
  }

  if (!settings) {
    return (
      <AppShell>
        <div className="max-w-6xl mx-auto p-8 text-slate-500">
          Loading Across-the-Board Set-Price Book...
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Across-the-Board Commercial Set-Price Book
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Fixed client unit rates &amp; target subcontractor payouts used across
              every commercial contract bid — 100% subcontracted model, no company
              yard required.
            </p>
          </div>

          <button
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-2 bg-brand-700 hover:bg-brand-800 text-white font-semibold px-5 py-2.5 rounded-lg shadow-sm"
          >
            {savedToast ? (
              <>
                <CheckCircle2 className="w-4 h-4" />
                Set-Price Book Saved!
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                {saving ? "Saving..." : "Save Set-Price Book"}
              </>
            )}
          </button>
        </div>

        {/* Company Info + Margin & Admin Guardrails */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex items-center gap-2 font-bold text-slate-900">
              <Building2 className="w-4 h-4 text-brand-600" />
              Company Identity &amp; Site Inspection Travel Defaults
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Company Name
                </label>
                <input
                  value={settings.companyName}
                  onChange={(e) =>
                    setSettings({ ...settings, companyName: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Office Phone
                </label>
                <input
                  value={settings.companyPhone}
                  onChange={(e) =>
                    setSettings({ ...settings, companyPhone: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Contracts Email
                </label>
                <input
                  value={settings.companyEmail}
                  onChange={(e) =>
                    setSettings({ ...settings, companyEmail: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-2">
                <Car className="w-3.5 h-3.5 text-brand-600" />
                Account Manager / QA Site Visit Travel &amp; Gas Defaults
              </div>
              <div className="grid grid-cols-3 gap-3 text-sm">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Mileage Rate ($/mi)
                  </label>
                  <input
                    type="number"
                    step="0.05"
                    value={settings.irsMileageRate}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        irsMileageRate: parseFloat(e.target.value) || 0,
                      })
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Fuel ($/gal)
                  </label>
                  <input
                    type="number"
                    step="0.05"
                    value={settings.fuelPricePerGallon}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        fuelPricePerGallon: parseFloat(e.target.value) || 0,
                      })
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Default QA Visits/Yr
                  </label>
                  <input
                    type="number"
                    value={settings.defaultSiteVisitsPerYear}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        defaultSiteVisitsPerYear:
                          parseInt(e.target.value) || 0,
                      })
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg tabular-nums"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex items-center gap-2 font-bold text-slate-900">
              <ShieldCheck className="w-4 h-4 text-brand-600" />
              Contract Margin, Overhead &amp; Guardrail Thresholds
            </div>
            <p className="text-xs text-slate-500">
              Any commercial bid that discounts below the Set-Price Book or falls
              under the Gross Margin Floor is automatically red-flagged on the
              1-Page Boss Report.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
              <div>
                <label className="block text-xs font-semibold text-rose-700 mb-1">
                  Gross Margin Floor %
                </label>
                <input
                  type="number"
                  value={settings.minGrossMarginPercent}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      minGrossMarginPercent: parseFloat(e.target.value) || 0,
                    })
                  }
                  className="w-full px-3 py-2 border border-rose-200 bg-rose-50/40 rounded-lg tabular-nums font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-emerald-700 mb-1">
                  Target Gross Margin %
                </label>
                <input
                  type="number"
                  value={settings.targetGrossMarginPercent}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      targetGrossMarginPercent:
                        parseFloat(e.target.value) || 0,
                    })
                  }
                  className="w-full px-3 py-2 border border-emerald-200 bg-emerald-50/40 rounded-lg tabular-nums font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Admin / Overhead %
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={settings.overheadAdminPercent}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      overheadAdminPercent: parseFloat(e.target.value) || 0,
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Contingency %
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={settings.contingencyPercent}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      contingencyPercent: parseFloat(e.target.value) || 0,
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Material Sales Tax %
                </label>
                <input
                  type="number"
                  step="0.25"
                  value={settings.salesTaxPercent}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      salesTaxPercent: parseFloat(e.target.value) || 0,
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Bulk Waste Factor %
                </label>
                <input
                  type="number"
                  value={settings.defaultWasteFactorPercent}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      defaultWasteFactorPercent:
                        parseFloat(e.target.value) || 0,
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Standardized Across-the-Board Set-Price Book Table */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2 font-bold text-slate-900">
                <BookOpen className="w-4 h-4 text-brand-600" />
                Set Client Price Book &amp; Target Subcontractor Payouts
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Every estimator pulls from these exact rates so all commercial bids
                stay uniform across properties.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setSettings({
                  ...settings,
                  priceBook: [
                    ...settings.priceBook,
                    {
                      id: `pb-${Date.now()}`,
                      name: "New Commercial Contract Service",
                      category: "Turf Maintenance",
                      unit: "1,000 sq ft",
                      setClientRate: 10,
                      targetSubRate: 6.25,
                      defaultMaterialCostPerUnit: 0,
                      isBulkMaterial: null,
                      defaultVisitsPerYear: 12,
                    },
                  ],
                })
              }
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-brand-50 text-brand-800 hover:bg-brand-100 text-xs font-bold"
            >
              <Plus className="w-3.5 h-3.5" /> Add Set-Price Service
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="text-[11px] text-slate-500 uppercase border-b border-slate-200 bg-slate-50">
                  <th className="py-2.5 px-3">Commercial Service</th>
                  <th className="py-2.5 px-2">Unit</th>
                  <th className="py-2.5 px-2">Std Visits/Yr</th>
                  <th className="py-2.5 px-2 text-brand-800">
                    Set Client Rate ($)
                  </th>
                  <th className="py-2.5 px-2">Target Sub Pay ($)</th>
                  <th className="py-2.5 px-2">Direct Mat. ($)</th>
                  <th className="py-2.5 px-2 text-right">Target Spread</th>
                  <th className="py-2.5 px-2">Bulk Type</th>
                  <th className="py-2.5 px-2"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {settings.priceBook.map((item, idx) => {
                  const estCost =
                    item.targetSubRate + (item.defaultMaterialCostPerUnit || 0);
                  const spreadPct =
                    item.setClientRate > 0
                      ? ((item.setClientRate - estCost) / item.setClientRate) * 100
                      : 0;
                  return (
                    <tr key={item.id}>
                      <td className="py-2 px-3">
                        <input
                          value={item.name}
                          onChange={(e) => {
                            const next = [...settings.priceBook];
                            next[idx] = { ...item, name: e.target.value };
                            setSettings({ ...settings, priceBook: next });
                          }}
                          className="w-full min-w-[220px] px-2 py-1.5 border border-slate-200 rounded text-xs font-medium"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          value={item.unit}
                          onChange={(e) => {
                            const next = [...settings.priceBook];
                            next[idx] = { ...item, unit: e.target.value };
                            setSettings({ ...settings, priceBook: next });
                          }}
                          className="w-24 px-2 py-1.5 border border-slate-200 rounded text-xs"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          min={1}
                          value={item.defaultVisitsPerYear}
                          onChange={(e) => {
                            const next = [...settings.priceBook];
                            next[idx] = {
                              ...item,
                              defaultVisitsPerYear: Math.max(
                                1,
                                parseInt(e.target.value) || 1
                              ),
                            };
                            setSettings({ ...settings, priceBook: next });
                          }}
                          className="w-16 px-2 py-1.5 border border-slate-200 rounded text-xs tabular-nums"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          step="0.25"
                          value={item.setClientRate}
                          onChange={(e) => {
                            const next = [...settings.priceBook];
                            next[idx] = {
                              ...item,
                              setClientRate: parseFloat(e.target.value) || 0,
                            };
                            setSettings({ ...settings, priceBook: next });
                          }}
                          className="w-24 px-2 py-1.5 border border-brand-300 bg-brand-50/40 rounded text-xs font-bold tabular-nums"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          step="0.25"
                          value={item.targetSubRate}
                          onChange={(e) => {
                            const next = [...settings.priceBook];
                            next[idx] = {
                              ...item,
                              targetSubRate: parseFloat(e.target.value) || 0,
                            };
                            setSettings({ ...settings, priceBook: next });
                          }}
                          className="w-24 px-2 py-1.5 border border-slate-200 rounded text-xs tabular-nums"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <input
                          type="number"
                          step="0.5"
                          value={item.defaultMaterialCostPerUnit}
                          onChange={(e) => {
                            const next = [...settings.priceBook];
                            next[idx] = {
                              ...item,
                              defaultMaterialCostPerUnit:
                                parseFloat(e.target.value) || 0,
                            };
                            setSettings({ ...settings, priceBook: next });
                          }}
                          className="w-20 px-2 py-1.5 border border-slate-200 rounded text-xs tabular-nums"
                        />
                      </td>
                      <td className="py-2 px-2 text-right tabular-nums">
                        <span
                          className={`text-xs font-bold ${
                            spreadPct >= settings.minGrossMarginPercent
                              ? "text-emerald-700"
                              : "text-amber-700"
                          }`}
                        >
                          {spreadPct.toFixed(0)}%
                        </span>
                      </td>
                      <td className="py-2 px-2">
                        <select
                          value={item.isBulkMaterial || ""}
                          onChange={(e) => {
                            const next = [...settings.priceBook];
                            next[idx] = {
                              ...item,
                              isBulkMaterial: (e.target.value || null) as
                                | "mulch"
                                | "rock"
                                | "soil"
                                | null,
                            };
                            setSettings({ ...settings, priceBook: next });
                          }}
                          className="px-2 py-1.5 border border-slate-200 rounded text-xs"
                        >
                          <option value="">None</option>
                          <option value="mulch">Mulch</option>
                          <option value="rock">Rock</option>
                          <option value="soil">Soil</option>
                        </select>
                      </td>
                      <td className="py-2 px-2 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            setSettings({
                              ...settings,
                              priceBook: settings.priceBook.filter(
                                (p) => p.id !== item.id
                              ),
                            })
                          }
                          className="text-slate-400 hover:text-rose-600 p-1"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
