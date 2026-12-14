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
import { SmartNumberInput } from "@/components/SmartNumberInput";
import { loadAllData, saveSettingsEverywhere } from "@/lib/clientStore";
import { CompanySettings } from "@/types";

export default function SettingsPage() {
  const [settings, setSettings] = useState<CompanySettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);

  useEffect(() => {
    loadAllData().then((db) => setSettings(db.settings));
  }, []);

  async function handleSave() {
    if (!settings) return;
    setSaving(true);
    try {
      const saved = await saveSettingsEverywhere(settings);
      setSettings(saved);
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 2500);
    } finally {
      setSaving(false);
    }
  }

  if (!settings) {
    return (
      <AppShell>
        <div className="max-w-6xl mx-auto p-8 text-slate-500 text-sm">
          Loading Set-Price Book...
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
              Company Set-Price Book &amp; Margin Rules
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Standard unit prices and target subcontractor payouts so every
              estimator bids consistently across the board.
            </p>
          </div>

          <button
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-5 py-2.5 rounded-lg shadow-sm text-sm"
          >
            {savedToast ? (
              <>
                <CheckCircle2 className="w-4 h-4" />
                Saved!
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                {saving ? "Saving..." : "Save Price Book"}
              </>
            )}
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex items-center gap-2 font-bold text-slate-900">
              <Building2 className="w-4 h-4 text-emerald-600" />
              Company Info &amp; Travel Defaults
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
                  Email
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
                <Car className="w-3.5 h-3.5 text-emerald-600" />
                Gas &amp; Mileage Defaults
              </div>
              <div className="grid grid-cols-3 gap-3 text-sm">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Mileage Rate ($/mi)
                  </label>
                  <SmartNumberInput
                    min={0}
                    value={settings.irsMileageRate}
                    onChange={(v) =>
                      setSettings({ ...settings, irsMileageRate: v })
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Gas ($/gal)
                  </label>
                  <SmartNumberInput
                    min={0}
                    value={settings.fuelPricePerGallon}
                    onChange={(v) =>
                      setSettings({ ...settings, fuelPricePerGallon: v })
                    }
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Default Visits/Yr
                  </label>
                  <SmartNumberInput
                    min={0}
                    step={1}
                    value={settings.defaultSiteVisitsPerYear}
                    onChange={(v) =>
                      setSettings({
                        ...settings,
                        defaultSiteVisitsPerYear: Math.round(v),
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
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              Profit Margin &amp; Overhead Standards
            </div>
            <p className="text-xs text-slate-500">
              Estimates below your Minimum Margin % are automatically flagged on
              the 1-Page Boss Report.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
              <div>
                <label className="block text-xs font-semibold text-rose-700 mb-1">
                  Minimum Margin %
                </label>
                <SmartNumberInput
                  min={0}
                  max={95}
                  value={settings.minGrossMarginPercent}
                  onChange={(v) =>
                    setSettings({ ...settings, minGrossMarginPercent: v })
                  }
                  className="w-full px-3 py-2 border border-rose-200 bg-rose-50/40 rounded-lg tabular-nums font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-emerald-700 mb-1">
                  Target Margin %
                </label>
                <SmartNumberInput
                  min={0}
                  max={95}
                  value={settings.targetGrossMarginPercent}
                  onChange={(v) =>
                    setSettings({ ...settings, targetGrossMarginPercent: v })
                  }
                  className="w-full px-3 py-2 border border-emerald-200 bg-emerald-50/40 rounded-lg tabular-nums font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Overhead %
                </label>
                <SmartNumberInput
                  min={0}
                  value={settings.overheadAdminPercent}
                  onChange={(v) =>
                    setSettings({ ...settings, overheadAdminPercent: v })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Contingency %
                </label>
                <SmartNumberInput
                  min={0}
                  value={settings.contingencyPercent}
                  onChange={(v) =>
                    setSettings({ ...settings, contingencyPercent: v })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Sales Tax %
                </label>
                <SmartNumberInput
                  min={0}
                  value={settings.salesTaxPercent}
                  onChange={(v) =>
                    setSettings({ ...settings, salesTaxPercent: v })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Waste Factor %
                </label>
                <SmartNumberInput
                  min={0}
                  value={settings.defaultWasteFactorPercent}
                  onChange={(v) =>
                    setSettings({ ...settings, defaultWasteFactorPercent: v })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Price Book Table */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-bold text-slate-900">
              <BookOpen className="w-4 h-4 text-emerald-600" />
              Standard Commercial Services &amp; Rates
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
                      name: "New Standard Service",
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
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 hover:bg-emerald-100 text-xs font-bold"
            >
              <Plus className="w-3.5 h-3.5" /> Add Service
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="text-[11px] text-slate-500 uppercase border-b border-slate-200 bg-slate-50">
                  <th className="py-2.5 px-3">Service Name</th>
                  <th className="py-2.5 px-2">Unit</th>
                  <th className="py-2.5 px-2">Visits/Yr</th>
                  <th className="py-2.5 px-2 text-emerald-800">
                    Your Rate ($)
                  </th>
                  <th className="py-2.5 px-2">Sub Rate ($)</th>
                  <th className="py-2.5 px-2">Material ($)</th>
                  <th className="py-2.5 px-2 text-right">Margin</th>
                  <th className="py-2.5 px-2"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {settings.priceBook.map((item, idx) => {
                  const estCost =
                    item.targetSubRate + (item.defaultMaterialCostPerUnit || 0);
                  const spreadPct =
                    item.setClientRate > 0
                      ? ((item.setClientRate - estCost) / item.setClientRate) *
                        100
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
                        <SmartNumberInput
                          min={1}
                          step={1}
                          value={item.defaultVisitsPerYear}
                          onChange={(v) => {
                            const next = [...settings.priceBook];
                            next[idx] = {
                              ...item,
                              defaultVisitsPerYear: Math.max(1, Math.round(v)),
                            };
                            setSettings({ ...settings, priceBook: next });
                          }}
                          className="w-16 px-2 py-1.5 border border-slate-200 rounded text-xs tabular-nums"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <SmartNumberInput
                          min={0}
                          value={item.setClientRate}
                          onChange={(v) => {
                            const next = [...settings.priceBook];
                            next[idx] = { ...item, setClientRate: v };
                            setSettings({ ...settings, priceBook: next });
                          }}
                          className="w-24 px-2 py-1.5 border border-emerald-300 bg-emerald-50/40 rounded text-xs font-bold tabular-nums"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <SmartNumberInput
                          min={0}
                          value={item.targetSubRate}
                          onChange={(v) => {
                            const next = [...settings.priceBook];
                            next[idx] = { ...item, targetSubRate: v };
                            setSettings({ ...settings, priceBook: next });
                          }}
                          className="w-24 px-2 py-1.5 border border-slate-200 rounded text-xs tabular-nums"
                        />
                      </td>
                      <td className="py-2 px-2">
                        <SmartNumberInput
                          min={0}
                          value={item.defaultMaterialCostPerUnit}
                          onChange={(v) => {
                            const next = [...settings.priceBook];
                            next[idx] = {
                              ...item,
                              defaultMaterialCostPerUnit: v,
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
