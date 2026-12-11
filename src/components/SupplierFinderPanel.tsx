"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import {
  BookmarkPlus,
  CheckCircle2,
  Clock,
  MapPin,
  Navigation,
  Phone,
  Search,
  Star,
} from "lucide-react";
import { SupplierYard } from "@/types";

const SupplierMap = dynamic(() => import("./SupplierMap"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-[340px] rounded-xl border border-slate-200 bg-slate-100 flex items-center justify-center text-sm text-slate-500">
      Loading interactive supply yard map...
    </div>
  ),
});

interface SupplierFinderPanelProps {
  jobLat: number;
  jobLng: number;
  jobAddress: string;
  selectedSupplier?: SupplierYard | null;
  onSelectSupplier?: (yard: SupplierYard) => void;
  allowAddressSearch?: boolean;
  onJobLocationChange?: (loc: { lat: number; lng: number; address: string }) => void;
}

const CATEGORIES = [
  "All",
  "Rock & Aggregate",
  "Mulch & Soil",
  "Landscape Supply",
  "Nursery & Plants",
  "Green Waste Dump",
];

export function SupplierFinderPanel({
  jobLat,
  jobLng,
  jobAddress,
  selectedSupplier,
  onSelectSupplier,
  allowAddressSearch = false,
  onJobLocationChange,
}: SupplierFinderPanelProps) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [radiusMiles, setRadiusMiles] = useState(25);
  const [addressInput, setAddressInput] = useState(jobAddress);
  const [suppliers, setSuppliers] = useState<SupplierYard[]>([]);
  const [provider, setProvider] = useState<"google" | "osm">("osm");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [savingPrefId, setSavingPrefId] = useState<string | null>(null);

  useEffect(() => {
    setAddressInput(jobAddress);
  }, [jobAddress]);

  const runSearch = useCallback(
    async (lat: number, lng: number) => {
      setLoading(true);
      try {
        const res = await fetch("/api/suppliers/search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ jobLat: lat, jobLng: lng, query, category, radiusMiles }),
        });
        const data = await res.json();
        setSuppliers(data.suppliers || []);
        setProvider(data.provider || "osm");
      } finally {
        setLoading(false);
      }
    },
    [query, category, radiusMiles]
  );

  useEffect(() => {
    runSearch(jobLat, jobLng);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobLat, jobLng, category]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (allowAddressSearch && addressInput.trim() && addressInput !== jobAddress) {
      setLoading(true);
      try {
        const res = await fetch("/api/geocode", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ address: addressInput }),
        });
        if (res.ok) {
          const geo = await res.json();
          onJobLocationChange?.({
            lat: geo.lat,
            lng: geo.lng,
            address: geo.displayName || addressInput,
          });
          await runSearch(geo.lat, geo.lng);
          return;
        }
        setError("Could not locate that address — add city and state and try again.");
      } finally {
        setLoading(false);
      }
      return;
    }
    await runSearch(jobLat, jobLng);
  }

  async function handleSavePreferred(yard: SupplierYard) {
    setSavingPrefId(yard.id);
    try {
      await fetch("/api/suppliers/preferred", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(yard),
      });
      setSuppliers((prev) =>
        prev.map((s) => (s.id === yard.id ? { ...s, isPreferred: true } : s))
      );
    } finally {
      setSavingPrefId(null);
    }
  }

  return (
    <div className="space-y-4">
      <form
        onSubmit={handleSubmit}
        className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-3"
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          {allowAddressSearch && (
            <div className="md:col-span-5">
              <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
                Job Site Address / City / Zip
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  value={addressInput}
                  onChange={(e) => setAddressInput(e.target.value)}
                  placeholder="Enter any US job site address or zip..."
                  className="w-full pl-8 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                />
              </div>
            </div>
          )}

          <div className={allowAddressSearch ? "md:col-span-4" : "md:col-span-6"}>
            <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
              Search Yards (rock, mulch, gravel, nursery)
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g., river rock, hardwood mulch..."
                className="w-full pl-8 pr-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="md:col-span-2">
            <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
              Radius
            </label>
            <select
              value={radiusMiles}
              onChange={(e) => setRadiusMiles(Number(e.target.value))}
              className="w-full px-2.5 py-2 text-sm bg-white border border-slate-300 rounded-lg"
            >
              <option value={10}>10 miles</option>
              <option value={25}>25 miles</option>
              <option value={40}>40 miles</option>
            </select>
          </div>

          <div className={allowAddressSearch ? "md:col-span-1 flex items-end" : "md:col-span-4 flex items-end"}>
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-brand-700 hover:bg-brand-800 text-white text-sm font-semibold px-3 py-2 rounded-lg"
            >
              {loading ? "..." : "Find"}
            </button>
          </div>
        </div>

        {error && <div className="text-xs text-rose-700 font-medium">{error}</div>}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`px-2.5 py-1 rounded-full text-xs font-semibold transition-colors ${
                  category === cat
                    ? "bg-brand-700 text-white"
                    : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
          <span className="text-[11px] text-slate-500">
            Data source:{" "}
            <strong>
              {provider === "google" ? "Google Places + OSRM roads" : "OpenStreetMap + OSRM roads"}
            </strong>{" "}
            · always confirm hours by phone
          </span>
        </div>
      </form>

      <SupplierMap
        jobLat={jobLat}
        jobLng={jobLng}
        jobAddress={jobAddress}
        suppliers={suppliers}
        selectedSupplierId={selectedSupplier?.id}
        onSelectSupplier={onSelectSupplier}
      />

      <div className="space-y-2.5">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500 bg-white border border-slate-200 rounded-xl">
            Scanning yards near the job site and calculating road distances...
          </div>
        ) : suppliers.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 bg-white border border-slate-200 rounded-xl">
            No yards matched in this radius. Try 40 miles or category <strong>All</strong>.
          </div>
        ) : (
          suppliers.map((yard) => {
            const isSelected = selectedSupplier?.id === yard.id;
            const hasPhone = /\d{3}/.test(yard.phone);
            return (
              <div
                key={yard.id}
                className={`bg-white rounded-xl border p-4 transition-all ${
                  isSelected
                    ? "border-amber-500 ring-2 ring-amber-200 shadow-sm"
                    : "border-slate-200 hover:border-slate-300"
                }`}
              >
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold text-slate-900 text-sm">{yard.name}</h3>
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700">
                        {yard.category}
                      </span>
                      {yard.isPreferred && (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800 inline-flex items-center gap-1">
                          <Star className="w-3 h-3 fill-amber-500 text-amber-600" />
                          Preferred Yard
                        </span>
                      )}
                      {yard.openNow === true && (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700">
                          Open Now
                        </span>
                      )}
                      {yard.openNow === false && (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700">
                          Closed
                        </span>
                      )}
                    </div>

                    <div className="text-xs text-slate-600 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{yard.address}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                      {hasPhone ? (
                        <a
                          href={`tel:${yard.phone.replace(/[^\d+]/g, "")}`}
                          className="inline-flex items-center gap-1.5 font-semibold text-brand-700 hover:underline"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          {yard.phone}
                        </a>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-slate-500">
                          <Phone className="w-3.5 h-3.5" />
                          {yard.phone}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1.5 text-slate-700">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        {yard.hours}
                      </span>
                    </div>

                    {(yard.mulchPricePerCY || yard.rockPricePerTon || yard.deliveryFeeFlat) && (
                      <div className="flex flex-wrap gap-2 pt-1 text-[11px] font-semibold text-slate-700">
                        {yard.mulchPricePerCY ? (
                          <span className="bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded">
                            Mulch: ${yard.mulchPricePerCY}/CY
                          </span>
                        ) : null}
                        {yard.rockPricePerTon ? (
                          <span className="bg-stone-100 text-stone-800 px-2 py-0.5 rounded">
                            Rock: ${yard.rockPricePerTon}/Ton
                          </span>
                        ) : null}
                        {yard.deliveryFeeFlat ? (
                          <span className="bg-sky-50 text-sky-800 px-2 py-0.5 rounded">
                            Delivery: ${yard.deliveryFeeFlat}/load
                          </span>
                        ) : null}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-row md:flex-col items-center md:items-end justify-between gap-2 shrink-0">
                    <div className="text-left md:text-right tabular-nums">
                      <div className="inline-flex items-center gap-1 text-sm font-bold text-slate-900">
                        <Navigation className="w-3.5 h-3.5 text-brand-600" />
                        {yard.distanceFromJobMiles ?? "?"} mi from job site
                      </div>
                      <div className="text-[11px] text-slate-500">
                        ~{yard.driveTimeFromJobMins ?? "?"} min drive
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {!yard.isPreferred && (
                        <button
                          type="button"
                          onClick={() => handleSavePreferred(yard)}
                          disabled={savingPrefId === yard.id}
                          title="Save to Preferred Yards"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700"
                        >
                          <BookmarkPlus className="w-3.5 h-3.5" />
                          Save
                        </button>
                      )}
                      {onSelectSupplier && (
                        <button
                          type="button"
                          onClick={() => onSelectSupplier(yard)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                            isSelected
                              ? "bg-amber-600 text-white"
                              : "bg-brand-700 hover:bg-brand-800 text-white"
                          }`}
                        >
                          {isSelected ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Selected for Contract
                            </>
                          ) : (
                            "Use Yard for Contract"
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
