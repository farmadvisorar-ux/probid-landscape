"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Fuel,
  Gauge,
  MapPin,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
  Truck,
  Users,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { CompanySettings } from "@/types";

export default function SettingsPage() {
  const [settings, setSettings] = useState<CompanySettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [geocodingShop, setGeocodingShop] = useState(false);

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

  async function handleLocateShop() {
    if (!settings?.shopAddress) return;
    setGeocodingShop(true);
    try {
      const res = await fetch("/api/geocode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ address: settings.shopAddress }),
      });
      if (res.ok) {
        const data = await res.json();
        setSettings({
          ...settings,
          shopLat: data.lat,
          shopLng: data.lng,
        });
      }
    } finally {
      setGeocodingShop(false);
    }
  }

  if (!settings) {
    return (
      <AppShell>
        <div className="max-w-6xl mx-auto p-8 text-slate-500">
          Loading Company Pricing Guide...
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
              Company Pricing Guide &amp; Standards
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Single source of truth so every estimator&apos;s commercial bids stay
              consistent, profitable, and fully burdened.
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
                Saved to Company Guide!
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                {saving ? "Saving..." : "Save Pricing Guide"}
              </>
            )}
          </button>
        </div>

        {/* Company & Overhead Guardrails */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex items-center gap-2 font-bold text-slate-900">
              <MapPin className="w-4 h-4 text-brand-600" />
              Company &amp; Shop / Yard Home Base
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
                  Estimating Email
                </label>
                <input
                  value={settings.companyEmail}
                  onChange={(e) =>
                    setSettings({ ...settings, companyEmail: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Shop / Yard Dispatch Address (used for all drive &amp; fuel math)
                </label>
                <div className="flex gap-2">
                  <input
                    value={settings.shopAddress}
                    onChange={(e) =>
                      setSettings({ ...settings, shopAddress: e.target.value })
                    }
                    className="flex-1 px-3 py-2 border border-slate-300 rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={handleLocateShop}
                    disabled={geocodingShop}
                    className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-semibold whitespace-nowrap"
                  >
                    {geocodingShop ? "Locating..." : "Pin GPS"}
                  </button>
                </div>
                <div className="text-[11px] text-slate-500 mt-1 font-mono">
                  GPS: {settings.shopLat.toFixed(4)}, {settings.shopLng.toFixed(4)}
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex items-center gap-2 font-bold text-slate-900">
              <ShieldCheck className="w-4 h-4 text-brand-600" />
              Fuel, Tax, Overhead &amp; Margin Guardrails
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Fuel ($ / Gal)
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
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Sales Tax (%)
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
                  Overhead (%)
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={settings.overheadPercent}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      overheadPercent: parseFloat(e.target.value) || 0,
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Contingency (%)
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
                <label className="block text-xs font-semibold text-rose-700 mb-1">
                  Min Gross Margin %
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
                  className="w-full px-3 py-2 border border-rose-200 bg-rose-50/40 rounded-lg tabular-nums font-semibold"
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
                      targetGrossMarginPercent: parseFloat(e.target.value) || 0,
                    })
                  }
                  className="w-full px-3 py-2 border border-emerald-200 bg-emerald-50/40 rounded-lg tabular-nums font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Target Net Profit %
                </label>
                <input
                  type="number"
                  value={settings.targetNetProfitPercent}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      targetNetProfitPercent: parseFloat(e.target.value) || 0,
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Default Waste Factor %
                </label>
                <input
                  type="number"
                  value={settings.defaultWasteFactorPercent}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      defaultWasteFactorPercent: parseFloat(e.target.value) || 0,
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Labor Roles */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-bold text-slate-900">
              <Users className="w-4 h-4 text-brand-600" />
              Standard Crew Labor Rates &amp; Payroll Burden
            </div>
            <button
              type="button"
              onClick={() =>
                setSettings({
                  ...settings,
                  laborRoles: [
                    ...settings.laborRoles,
                    {
                      id: `role-${Date.now()}`,
                      name: "New Crew Role",
                      baseHourlyWage: 22,
                      burdenPercent: 28,
                      billableRate: 65,
                    },
                  ],
                })
              }
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:text-brand-800"
            >
              <Plus className="w-3.5 h-3.5" /> Add Role
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="text-xs text-slate-500 uppercase border-b border-slate-200">
                  <th className="py-2 pr-3">Role Name</th>
                  <th className="py-2 px-3">Base Wage ($/hr)</th>
                  <th className="py-2 px-3">Burden % (Tax/WC)</th>
                  <th className="py-2 px-3">True Burdened Cost</th>
                  <th className="py-2 px-3">Target Billable ($/hr)</th>
                  <th className="py-2 pl-2"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {settings.laborRoles.map((role, idx) => {
                  const burdened =
                    role.baseHourlyWage * (1 + role.burdenPercent / 100);
                  return (
                    <tr key={role.id}>
                      <td className="py-2 pr-3">
                        <input
                          value={role.name}
                          onChange={(e) => {
                            const next = [...settings.laborRoles];
                            next[idx] = { ...role, name: e.target.value };
                            setSettings({ ...settings, laborRoles: next });
                          }}
                          className="w-full px-2.5 py-1.5 border border-slate-200 rounded-md"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="number"
                          step="0.5"
                          value={role.baseHourlyWage}
                          onChange={(e) => {
                            const next = [...settings.laborRoles];
                            next[idx] = {
                              ...role,
                              baseHourlyWage: parseFloat(e.target.value) || 0,
                            };
                            setSettings({ ...settings, laborRoles: next });
                          }}
                          className="w-24 px-2.5 py-1.5 border border-slate-200 rounded-md tabular-nums"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="number"
                          value={role.burdenPercent}
                          onChange={(e) => {
                            const next = [...settings.laborRoles];
                            next[idx] = {
                              ...role,
                              burdenPercent: parseFloat(e.target.value) || 0,
                            };
                            setSettings({ ...settings, laborRoles: next });
                          }}
                          className="w-20 px-2.5 py-1.5 border border-slate-200 rounded-md tabular-nums"
                        />
                      </td>
                      <td className="py-2 px-3 font-semibold text-slate-900 tabular-nums">
                        ${burdened.toFixed(2)}/hr
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="number"
                          value={role.billableRate}
                          onChange={(e) => {
                            const next = [...settings.laborRoles];
                            next[idx] = {
                              ...role,
                              billableRate: parseFloat(e.target.value) || 0,
                            };
                            setSettings({ ...settings, laborRoles: next });
                          }}
                          className="w-24 px-2.5 py-1.5 border border-slate-200 rounded-md tabular-nums"
                        />
                      </td>
                      <td className="py-2 pl-2 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            setSettings({
                              ...settings,
                              laborRoles: settings.laborRoles.filter(
                                (r) => r.id !== role.id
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

        {/* Fleet & Haul Capacities */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-bold text-slate-900">
              <Truck className="w-4 h-4 text-brand-600" />
              Fleet Trucks, MPG &amp; Haul Load Capacities
            </div>
            <button
              type="button"
              onClick={() =>
                setSettings({
                  ...settings,
                  fleetVehicles: [
                    ...settings.fleetVehicles,
                    {
                      id: `veh-${Date.now()}`,
                      name: "New Truck / Trailer",
                      mpg: 10,
                      wearTearPerMile: 0.65,
                      mulchCapacityCY: 5,
                      rockCapacityTons: 4,
                      hourlyRecoveryRate: 40,
                    },
                  ],
                })
              }
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:text-brand-800"
            >
              <Plus className="w-3.5 h-3.5" /> Add Vehicle
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="text-xs text-slate-500 uppercase border-b border-slate-200">
                  <th className="py-2 pr-3">Vehicle Profile</th>
                  <th className="py-2 px-3">MPG</th>
                  <th className="py-2 px-3">Wear/Mile ($)</th>
                  <th className="py-2 px-3">Mulch Cap (CY)</th>
                  <th className="py-2 px-3">Rock Cap (Tons)</th>
                  <th className="py-2 pl-2"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {settings.fleetVehicles.map((veh, idx) => (
                  <tr key={veh.id}>
                    <td className="py-2 pr-3">
                      <input
                        value={veh.name}
                        onChange={(e) => {
                          const next = [...settings.fleetVehicles];
                          next[idx] = { ...veh, name: e.target.value };
                          setSettings({ ...settings, fleetVehicles: next });
                        }}
                        className="w-full px-2.5 py-1.5 border border-slate-200 rounded-md"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <input
                        type="number"
                        step="0.5"
                        value={veh.mpg}
                        onChange={(e) => {
                          const next = [...settings.fleetVehicles];
                          next[idx] = {
                            ...veh,
                            mpg: parseFloat(e.target.value) || 1,
                          };
                          setSettings({ ...settings, fleetVehicles: next });
                        }}
                        className="w-20 px-2.5 py-1.5 border border-slate-200 rounded-md tabular-nums"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <input
                        type="number"
                        step="0.05"
                        value={veh.wearTearPerMile}
                        onChange={(e) => {
                          const next = [...settings.fleetVehicles];
                          next[idx] = {
                            ...veh,
                            wearTearPerMile: parseFloat(e.target.value) || 0,
                          };
                          setSettings({ ...settings, fleetVehicles: next });
                        }}
                        className="w-20 px-2.5 py-1.5 border border-slate-200 rounded-md tabular-nums"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <input
                        type="number"
                        step="0.5"
                        value={veh.mulchCapacityCY}
                        onChange={(e) => {
                          const next = [...settings.fleetVehicles];
                          next[idx] = {
                            ...veh,
                            mulchCapacityCY: parseFloat(e.target.value) || 1,
                          };
                          setSettings({ ...settings, fleetVehicles: next });
                        }}
                        className="w-20 px-2.5 py-1.5 border border-slate-200 rounded-md tabular-nums"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <input
                        type="number"
                        step="0.5"
                        value={veh.rockCapacityTons}
                        onChange={(e) => {
                          const next = [...settings.fleetVehicles];
                          next[idx] = {
                            ...veh,
                            rockCapacityTons: parseFloat(e.target.value) || 1,
                          };
                          setSettings({ ...settings, fleetVehicles: next });
                        }}
                        className="w-20 px-2.5 py-1.5 border border-slate-200 rounded-md tabular-nums"
                      />
                    </td>
                    <td className="py-2 pl-2 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          setSettings({
                            ...settings,
                            fleetVehicles: settings.fleetVehicles.filter(
                              (v) => v.id !== veh.id
                            ),
                          })
                        }
                        className="text-slate-400 hover:text-rose-600 p-1"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Standardized Production Rates */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-bold text-slate-900">
              <Gauge className="w-4 h-4 text-brand-600" />
              Standardized Commercial Production Rate Library
            </div>
            <button
              type="button"
              onClick={() =>
                setSettings({
                  ...settings,
                  productionRates: [
                    ...settings.productionRates,
                    {
                      id: `pr-${Date.now()}`,
                      name: "New Commercial Service",
                      category: "Beds & Mulch",
                      unit: "1,000 sq ft",
                      unitsPerManHour: 10,
                      defaultMaterialCostPerUnit: 0,
                      defaultMaterialUnit: "Unit",
                      isBulkMaterial: null,
                    },
                  ],
                })
              }
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:text-brand-800"
            >
              <Plus className="w-3.5 h-3.5" /> Add Service Rate
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="text-xs text-slate-500 uppercase border-b border-slate-200">
                  <th className="py-2 pr-3">Service Name</th>
                  <th className="py-2 px-3">Unit</th>
                  <th className="py-2 px-3">Std Units / Man-Hr</th>
                  <th className="py-2 px-3">Default Mat. Cost ($)</th>
                  <th className="py-2 px-3">Bulk Haul Type</th>
                  <th className="py-2 pl-2"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {settings.productionRates.map((pr, idx) => (
                  <tr key={pr.id}>
                    <td className="py-2 pr-3">
                      <input
                        value={pr.name}
                        onChange={(e) => {
                          const next = [...settings.productionRates];
                          next[idx] = { ...pr, name: e.target.value };
                          setSettings({ ...settings, productionRates: next });
                        }}
                        className="w-full min-w-[220px] px-2.5 py-1.5 border border-slate-200 rounded-md"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <input
                        value={pr.unit}
                        onChange={(e) => {
                          const next = [...settings.productionRates];
                          next[idx] = { ...pr, unit: e.target.value };
                          setSettings({ ...settings, productionRates: next });
                        }}
                        className="w-28 px-2.5 py-1.5 border border-slate-200 rounded-md"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <input
                        type="number"
                        step="0.25"
                        value={pr.unitsPerManHour}
                        onChange={(e) => {
                          const next = [...settings.productionRates];
                          next[idx] = {
                            ...pr,
                            unitsPerManHour: parseFloat(e.target.value) || 0.1,
                          };
                          setSettings({ ...settings, productionRates: next });
                        }}
                        className="w-24 px-2.5 py-1.5 border border-slate-200 rounded-md tabular-nums"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <input
                        type="number"
                        step="1"
                        value={pr.defaultMaterialCostPerUnit}
                        onChange={(e) => {
                          const next = [...settings.productionRates];
                          next[idx] = {
                            ...pr,
                            defaultMaterialCostPerUnit:
                              parseFloat(e.target.value) || 0,
                          };
                          setSettings({ ...settings, productionRates: next });
                        }}
                        className="w-24 px-2.5 py-1.5 border border-slate-200 rounded-md tabular-nums"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <select
                        value={pr.isBulkMaterial || ""}
                        onChange={(e) => {
                          const next = [...settings.productionRates];
                          next[idx] = {
                            ...pr,
                            isBulkMaterial: (e.target.value || null) as
                              | "mulch"
                              | "rock"
                              | "soil"
                              | null,
                          };
                          setSettings({ ...settings, productionRates: next });
                        }}
                        className="px-2.5 py-1.5 border border-slate-200 rounded-md text-xs"
                      >
                        <option value="">None</option>
                        <option value="mulch">Mulch (CY)</option>
                        <option value="rock">Rock / Gravel (Ton)</option>
                        <option value="soil">Soil (CY)</option>
                      </select>
                    </td>
                    <td className="py-2 pl-2 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          setSettings({
                            ...settings,
                            productionRates: settings.productionRates.filter(
                              (p) => p.id !== pr.id
                            ),
                          })
                        }
                        className="text-slate-400 hover:text-rose-600 p-1"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
