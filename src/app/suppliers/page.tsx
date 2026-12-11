"use client";

import { useState } from "react";
import { AppShell } from "@/components/AppShell";
import { SupplierFinderPanel } from "@/components/SupplierFinderPanel";

export default function SuppliersPage() {
  const [jobLoc, setJobLoc] = useState({
    lat: 32.8998,
    lng: -96.8203,
    address: "Dallas, TX",
  });

  return (
    <AppShell>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Rock, Mulch &amp; Supply Yard Finder
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Enter any commercial job site address or zip to find the closest rock
            yards, mulch suppliers, nurseries and green-waste dumps — with phone
            numbers, store hours and road distance from the job site.
          </p>
        </div>

        <SupplierFinderPanel
          jobLat={jobLoc.lat}
          jobLng={jobLoc.lng}
          jobAddress={jobLoc.address}
          allowAddressSearch
          onJobLocationChange={(loc) => setJobLoc(loc)}
        />
      </div>
    </AppShell>
  );
}
