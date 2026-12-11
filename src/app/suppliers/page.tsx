"use client";

import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { SupplierFinderPanel } from "@/components/SupplierFinderPanel";
import { CompanySettings } from "@/types";

export default function SuppliersPage() {
  const [settings, setSettings] = useState<CompanySettings | null>(null);
  const [jobLoc, setJobLoc] = useState({
    lat: 32.9502,
    lng: -96.8295,
    address: "14800 Quorum Dr, Addison, TX 75254",
  });

  useEffect(() => {
    fetch("/api/settings", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.settings) {
          setSettings(d.settings);
          setJobLoc({
            lat: d.settings.shopLat,
            lng: d.settings.shopLng,
            address: d.settings.shopAddress,
          });
        }
      });
  }, []);

  return (
    <AppShell>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Live Rock, Mulch &amp; Supply Yard Finder
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Enter any commercial job site address or zip code to find nearby rock
            yards, mulch suppliers, nurseries, and green-waste dumps with road
            distances, phone numbers, and store hours.
          </p>
        </div>

        {settings ? (
          <SupplierFinderPanel
            shopLat={settings.shopLat}
            shopLng={settings.shopLng}
            shopAddress={settings.shopAddress}
            jobLat={jobLoc.lat}
            jobLng={jobLoc.lng}
            jobAddress={jobLoc.address}
            allowAddressSearch
            onJobLocationChange={(loc) =>
              setJobLoc({ lat: loc.lat, lng: loc.lng, address: loc.address })
            }
          />
        ) : (
          <div className="p-8 text-slate-500 text-sm">Loading map &amp; yards...</div>
        )}
      </div>
    </AppShell>
  );
}
