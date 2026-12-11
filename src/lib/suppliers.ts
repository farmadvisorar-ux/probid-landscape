import { SupplierCategory, SupplierYard } from "@/types";
import { estimateDriveMinutes, estimateRoadDistanceMiles } from "./pricing";

export interface GeocodeResult {
  lat: number;
  lng: number;
  displayName: string;
}

export async function geocodeAddress(
  address: string
): Promise<GeocodeResult | null> {
  if (!address.trim()) return null;
  const googleKey = process.env.GOOGLE_MAPS_API_KEY;

  if (googleKey) {
    try {
      const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(
        address
      )}&key=${googleKey}`;
      const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
      const data = await res.json();
      if (data.results?.[0]?.geometry?.location) {
        return {
          lat: data.results[0].geometry.location.lat,
          lng: data.results[0].geometry.location.lng,
          displayName: data.results[0].formatted_address || address,
        };
      }
    } catch {
      // fall through to Nominatim
    }
  }

  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us&q=${encodeURIComponent(
      address
    )}`;
    const res = await fetch(url, {
      headers: { "User-Agent": "ProBidLandscape/1.0 (commercial-estimator)" },
      signal: AbortSignal.timeout(7000),
    });
    const data = await res.json();
    if (Array.isArray(data) && data[0]) {
      return {
        lat: parseFloat(data[0].lat),
        lng: parseFloat(data[0].lon),
        displayName: data[0].display_name || address,
      };
    }
  } catch {
    // ignore
  }
  return null;
}

export async function getRoadDistance(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): Promise<{ miles: number; minutes: number }> {
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${lng1},${lat1};${lng2},${lat2}?overview=false`;
    const res = await fetch(url, { signal: AbortSignal.timeout(4500) });
    if (res.ok) {
      const data = await res.json();
      const route = data.routes?.[0];
      if (route && typeof route.distance === "number") {
        const miles = Math.round((route.distance / 1609.344) * 10) / 10;
        const minutes = Math.max(2, Math.round(route.duration / 60));
        return { miles, minutes };
      }
    }
  } catch {
    // fallback to road-factored Haversine
  }
  const miles = estimateRoadDistanceMiles(lat1, lng1, lat2, lng2);
  const minutes = estimateDriveMinutes(miles);
  return { miles, minutes };
}

function classifySupplierCategory(
  name: string,
  tags?: Record<string, string>
): SupplierCategory {
  const hay = `${name} ${tags?.shop || ""} ${tags?.landuse || ""} ${tags?.amenity || ""}`.toLowerCase();
  if (hay.includes("dump") || hay.includes("landfill") || hay.includes("waste") || hay.includes("transfer")) {
    return "Green Waste Dump";
  }
  if (hay.includes("rock") || hay.includes("stone") || hay.includes("gravel") || hay.includes("quarry") || hay.includes("aggregate") || hay.includes("sand")) {
    return "Rock & Aggregate";
  }
  if (hay.includes("mulch") || hay.includes("soil") || hay.includes("compost") || hay.includes("bark")) {
    return "Mulch & Soil";
  }
  if (hay.includes("nursery") || hay.includes("plant") || hay.includes("tree") || hay.includes("garden")) {
    return "Nursery & Plants";
  }
  return "Landscape Supply";
}

async function searchGooglePlaces(
  lat: number,
  lng: number,
  query: string,
  radiusMiles: number,
  apiKey: string
): Promise<SupplierYard[]> {
  const radiusMeters = Math.min(50000, Math.max(5000, radiusMiles * 1609));
  const res = await fetch("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask":
        "places.id,places.displayName,places.formattedAddress,places.location,places.nationalPhoneNumber,places.regularOpeningHours,places.rating,places.websiteUri",
    },
    body: JSON.stringify({
      textQuery: query || "rock yard mulch yard landscape supply",
      locationBias: {
        circle: {
          center: { latitude: lat, longitude: lng },
          radius: radiusMeters,
        },
      },
      maxResultCount: 15,
    }),
    signal: AbortSignal.timeout(7000),
  });

  if (!res.ok) return [];
  const data = await res.json();
  const places = data.places || [];

  return places.map((p: Record<string, unknown>) => {
    const displayName = (p.displayName as { text?: string })?.text || "Landscape Supply Yard";
    const loc = p.location as { latitude?: number; longitude?: number };
    const regHours = p.regularOpeningHours as {
      openNow?: boolean;
      weekdayDescriptions?: string[];
    };
    const weekly = regHours?.weekdayDescriptions || [];
    const todayIdx = (new Date().getDay() + 6) % 7; // Monday=0 in Google weekdayDescriptions
    const hoursSummary = weekly[todayIdx] || weekly[0] || "Call yard to confirm hours";

    return {
      id: `google-${String(p.id || Math.random())}`,
      name: displayName,
      category: classifySupplierCategory(displayName),
      address: String(p.formattedAddress || ""),
      lat: loc?.latitude || lat,
      lng: loc?.longitude || lng,
      phone: String(p.nationalPhoneNumber || "Call via directory"),
      website: p.websiteUri ? String(p.websiteUri) : undefined,
      hours: hoursSummary,
      weeklyHours: weekly.length ? weekly : undefined,
      openNow: typeof regHours?.openNow === "boolean" ? regHours.openNow : null,
      rating: typeof p.rating === "number" ? p.rating : null,
      source: "google" as const,
      isPreferred: false,
    };
  });
}

async function searchOpenStreetMapYards(
  lat: number,
  lng: number,
  radiusMiles: number,
  categoryFilter?: string
): Promise<SupplierYard[]> {
  const radiusMeters = Math.min(40000, Math.max(8000, Math.round(radiusMiles * 1609)));
  const regex =
    categoryFilter === "Rock & Aggregate"
      ? "rock|stone|gravel|sand|aggregate|quarry|masonry|landscape"
      : categoryFilter === "Mulch & Soil"
      ? "mulch|soil|compost|bark|landscape|topsoil"
      : categoryFilter === "Green Waste Dump"
      ? "waste|landfill|transfer|compost|recycling"
      : "mulch|rock|stone|gravel|landscape|soil|nursery|aggregate|garden|supply|quarry";

  const overpassQuery = `
    [out:json][timeout:10];
    (
      node["name"~"${regex}",i]["shop"](around:${radiusMeters},${lat},${lng});
      way["name"~"${regex}",i]["shop"](around:${radiusMeters},${lat},${lng});
      node["shop"="garden_centre"](around:${radiusMeters},${lat},${lng});
      way["shop"="garden_centre"](around:${radiusMeters},${lat},${lng});
      node["shop"="agrarian"](around:${radiusMeters},${lat},${lng});
      way["landuse"="quarry"](around:${radiusMeters},${lat},${lng});
      node["amenity"="waste_transfer_station"](around:${radiusMeters},${lat},${lng});
    );
    out center 25;
  `;

  try {
    const res = await fetch("https://overpass-api.de/api/interpreter", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "User-Agent": "ProBidLandscape/1.0",
      },
      body: `data=${encodeURIComponent(overpassQuery)}`,
      signal: AbortSignal.timeout(9000),
    });
    if (!res.ok) return [];
    const data = await res.json();
    const elements = (data.elements || []) as Array<{
      id: number;
      lat?: number;
      lon?: number;
      center?: { lat: number; lon: number };
      tags?: Record<string, string>;
    }>;

    const seen = new Set<string>();
    const yards: SupplierYard[] = [];

    for (const el of elements) {
      const tags = el.tags || {};
      const name = tags.name;
      if (!name) continue;
      const key = name.toLowerCase().trim();
      if (seen.has(key)) continue;
      seen.add(key);

      const elLat = el.lat ?? el.center?.lat;
      const elLng = el.lon ?? el.center?.lon;
      if (!elLat || !elLng) continue;

      const street = [tags["addr:housenumber"], tags["addr:street"]]
        .filter(Boolean)
        .join(" ");
      const cityState = [tags["addr:city"], tags["addr:state"], tags["addr:postcode"]]
        .filter(Boolean)
        .join(", ");
      const address = [street, cityState].filter(Boolean).join(", ") || "See map pin for yard entrance";

      const phone =
        tags.phone ||
        tags["contact:phone"] ||
        tags["phone:mobile"] ||
        "Not listed in OSM — click to add";
      const hours =
        tags.opening_hours || "Mon–Fri ~7:00 AM–5:00 PM (confirm with yard)";

      yards.push({
        id: `osm-${el.id}`,
        name,
        category: classifySupplierCategory(name, tags),
        address,
        lat: elLat,
        lng: elLng,
        phone,
        website: tags.website || tags["contact:website"],
        hours,
        openNow: null,
        rating: null,
        source: "osm",
        isPreferred: false,
      });
    }
    return yards.slice(0, 15);
  } catch {
    return [];
  }
}

export async function searchSuppliersWithDistances(params: {
  jobLat: number;
  jobLng: number;
  shopLat: number;
  shopLng: number;
  query?: string;
  category?: string;
  radiusMiles?: number;
  preferredSuppliers: SupplierYard[];
}): Promise<{
  suppliers: SupplierYard[];
  provider: "google" | "osm";
}> {
  const {
    jobLat,
    jobLng,
    shopLat,
    shopLng,
    query = "",
    category = "",
    radiusMiles = 25,
    preferredSuppliers,
  } = params;

  const googleKey = process.env.GOOGLE_MAPS_API_KEY;
  let liveResults: SupplierYard[] = [];
  let provider: "google" | "osm" = "osm";

  if (googleKey) {
    liveResults = await searchGooglePlaces(
      jobLat,
      jobLng,
      query || `${category || "rock mulch landscape supply"} yard`,
      radiusMiles,
      googleKey
    );
    if (liveResults.length > 0) provider = "google";
  }

  if (liveResults.length === 0) {
    liveResults = await searchOpenStreetMapYards(
      jobLat,
      jobLng,
      radiusMiles,
      category
    );
  }

  // Merge preferred suppliers first
  const combined: SupplierYard[] = [];
  const seenNames = new Set<string>();

  for (const pref of preferredSuppliers) {
    if (category && category !== "All" && pref.category !== category) continue;
    if (
      query &&
      !`${pref.name} ${pref.category} ${pref.address}`
        .toLowerCase()
        .includes(query.toLowerCase())
    ) {
      continue;
    }
    seenNames.add(pref.name.toLowerCase().trim());
    combined.push({ ...pref, isPreferred: true });
  }

  for (const item of liveResults) {
    const key = item.name.toLowerCase().trim();
    if (seenNames.has(key)) continue;
    if (category && category !== "All" && item.category !== category) continue;
    seenNames.add(key);
    combined.push(item);
  }

  // Compute fast road-factored distances for all, then enrich top 6 with real OSRM road routing
  const withRough = combined.map((yard) => {
    const distJob = estimateRoadDistanceMiles(jobLat, jobLng, yard.lat, yard.lng);
    const distShop = estimateRoadDistanceMiles(shopLat, shopLng, yard.lat, yard.lng);
    return {
      ...yard,
      distanceFromJobMiles: distJob,
      driveTimeFromJobMins: estimateDriveMinutes(distJob),
      distanceFromShopMiles: distShop,
      driveTimeFromShopMins: estimateDriveMinutes(distShop),
      shopToYardToJobMiles: Math.round((distShop + distJob) * 10) / 10,
      shopToYardToJobMins: estimateDriveMinutes(distShop) + estimateDriveMinutes(distJob),
    };
  });

  withRough.sort((a, b) => {
    if (a.isPreferred && !b.isPreferred && (a.distanceFromJobMiles ?? 999) < 40) return -1;
    if (!a.isPreferred && b.isPreferred && (b.distanceFromJobMiles ?? 999) < 40) return 1;
    return (a.distanceFromJobMiles ?? 999) - (b.distanceFromJobMiles ?? 999);
  });

  // Enrich top 5 closest yards with real OSRM road driving distances
  const topN = withRough.slice(0, 5);
  await Promise.all(
    topN.map(async (yard) => {
      const [toJob, toShop] = await Promise.all([
        getRoadDistance(yard.lat, yard.lng, jobLat, jobLng),
        getRoadDistance(shopLat, shopLng, yard.lat, yard.lng),
      ]);
      yard.distanceFromJobMiles = toJob.miles;
      yard.driveTimeFromJobMins = toJob.minutes;
      yard.distanceFromShopMiles = toShop.miles;
      yard.driveTimeFromShopMins = toShop.minutes;
      yard.shopToYardToJobMiles = Math.round((toShop.miles + toJob.miles) * 10) / 10;
      yard.shopToYardToJobMins = toShop.minutes + toJob.minutes;
    })
  );

  return { suppliers: withRough, provider };
}
