"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import { SupplierYard } from "@/types";

interface SupplierMapProps {
  shopLat: number;
  shopLng: number;
  shopAddress: string;
  jobLat: number;
  jobLng: number;
  jobAddress: string;
  suppliers: SupplierYard[];
  selectedSupplierId?: string | null;
  onSelectSupplier?: (yard: SupplierYard) => void;
}

export default function SupplierMap({
  shopLat,
  shopLng,
  shopAddress,
  jobLat,
  jobLng,
  jobAddress,
  suppliers,
  selectedSupplierId,
  onSelectSupplier,
}: SupplierMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    if (!mapRef.current) {
      mapRef.current = L.map(containerRef.current, {
        center: [jobLat, jobLng],
        zoom: 11,
        scrollWheelZoom: true,
      });

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors",
        maxZoom: 18,
      }).addTo(mapRef.current);
    }

    const map = mapRef.current;

    // Clear previous non-tile layers
    map.eachLayer((layer) => {
      if (!(layer instanceof L.TileLayer)) {
        map.removeLayer(layer);
      }
    });

    const boundsPoints: [number, number][] = [];

    // Shop Marker (Blue)
    const shopMarker = L.circleMarker([shopLat, shopLng], {
      radius: 9,
      fillColor: "#2563eb",
      color: "#ffffff",
      weight: 2.5,
      fillOpacity: 1,
    }).addTo(map);
    shopMarker.bindPopup(
      `<div style="font-size:12px"><strong>Company Shop / Dispatch</strong><br/>${shopAddress}</div>`
    );
    boundsPoints.push([shopLat, shopLng]);

    // Job Site Marker (Emerald)
    const jobMarker = L.circleMarker([jobLat, jobLng], {
      radius: 10,
      fillColor: "#15803d",
      color: "#ffffff",
      weight: 2.5,
      fillOpacity: 1,
    }).addTo(map);
    jobMarker.bindPopup(
      `<div style="font-size:12px"><strong>Commercial Job Site</strong><br/>${jobAddress}</div>`
    );
    boundsPoints.push([jobLat, jobLng]);

    // Direct Shop -> Job line (subtle dashed)
    L.polyline(
      [
        [shopLat, shopLng],
        [jobLat, jobLng],
      ],
      { color: "#64748b", weight: 2, dashArray: "6, 6", opacity: 0.7 }
    ).addTo(map);

    // Supplier Yards
    for (const yard of suppliers) {
      const isSelected = yard.id === selectedSupplierId;
      const color = isSelected
        ? "#d97706"
        : yard.isPreferred
        ? "#b45309"
        : "#475569";

      const marker = L.circleMarker([yard.lat, yard.lng], {
        radius: isSelected ? 10 : 7,
        fillColor: color,
        color: "#ffffff",
        weight: isSelected ? 3 : 2,
        fillOpacity: 0.95,
      }).addTo(map);

      marker.bindPopup(
        `<div style="font-size:12px;max-width:220px">
          <strong>${yard.name}</strong><br/>
          <span style="color:#475569">${yard.category}</span><br/>
          <strong>Phone:</strong> ${yard.phone}<br/>
          <strong>Hours:</strong> ${yard.hours}<br/>
          <strong>To Job:</strong> ${yard.distanceFromJobMiles ?? "?"} mi (${yard.driveTimeFromJobMins ?? "?"} min)
        </div>`
      );

      if (onSelectSupplier) {
        marker.on("click", () => onSelectSupplier(yard));
      }

      if (isSelected) {
        // Highlight Shop -> Yard -> Job Haul Route
        L.polyline(
          [
            [shopLat, shopLng],
            [yard.lat, yard.lng],
            [jobLat, jobLng],
          ],
          { color: "#d97706", weight: 3.5, opacity: 0.9 }
        ).addTo(map);
      }

      boundsPoints.push([yard.lat, yard.lng]);
    }

    if (boundsPoints.length >= 2) {
      map.fitBounds(L.latLngBounds(boundsPoints), { padding: [36, 36] });
    } else {
      map.setView([jobLat, jobLng], 12);
    }
  }, [
    shopLat,
    shopLng,
    shopAddress,
    jobLat,
    jobLng,
    jobAddress,
    suppliers,
    selectedSupplierId,
    onSelectSupplier,
  ]);

  useEffect(() => {
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  return (
    <div className="relative w-full h-[340px] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
      <div ref={containerRef} className="w-full h-full z-0" />
      <div className="absolute bottom-2.5 left-2.5 z-[400] bg-white/95 backdrop-blur px-2.5 py-1.5 rounded-lg border border-slate-200 text-[11px] font-medium text-slate-700 flex items-center gap-3 shadow-sm">
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-blue-600 inline-block" /> Shop
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-brand-700 inline-block" /> Job Site
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-600 inline-block" /> Supply Yard
        </span>
      </div>
    </div>
  );
}
