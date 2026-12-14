import { Bid, CompanySettings, DatabaseSchema } from "@/types";
import { createSeedDatabase } from "./seed";

const STORAGE_KEY = "hlp_store_v3";

/**
 * Browser localStorage + Server API hybrid store.
 * Ensures estimates NEVER disappear across Vercel serverless cold starts,
 * while still syncing to the backend API when online.
 */
export function readLocalStore(): DatabaseSchema | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DatabaseSchema;
    if (!parsed?.settings?.priceBook || !Array.isArray(parsed.bids)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function writeLocalStore(db: DatabaseSchema): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // ignore storage quota errors
  }
}

export async function loadAllData(): Promise<DatabaseSchema> {
  const local = readLocalStore();
  try {
    const res = await fetch("/api/bids", { cache: "no-store" });
    if (res.ok) {
      const serverData = (await res.json()) as DatabaseSchema;
      if (!local) {
        writeLocalStore(serverData);
        return serverData;
      }
      // Merge local bids with server bids (preferring newest updatedAt)
      const byId = new Map<string, Bid>();
      for (const b of serverData.bids || []) {
        byId.set(b.id, b);
      }
      for (const b of local.bids || []) {
        const existing = byId.get(b.id);
        if (
          !existing ||
          new Date(b.updatedAt).getTime() >= new Date(existing.updatedAt).getTime()
        ) {
          byId.set(b.id, b);
        }
      }
      const merged: DatabaseSchema = {
        settings: local.settings || serverData.settings,
        preferredSuppliers:
          local.preferredSuppliers?.length
            ? local.preferredSuppliers
            : serverData.preferredSuppliers || [],
        bids: Array.from(byId.values()).sort(
          (a, b) =>
            new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
        ),
      };
      writeLocalStore(merged);
      return merged;
    }
  } catch {
    // offline fallback
  }
  if (local) return local;
  const seed = createSeedDatabase();
  writeLocalStore(seed);
  return seed;
}

export async function loadSingleBid(
  id: string
): Promise<{ bid: Bid | null; settings: CompanySettings }> {
  const all = await loadAllData();
  const found = all.bids.find((b) => b.id === id) || null;
  return { bid: found, settings: all.settings };
}

export async function saveBidEverywhere(bid: Bid): Promise<Bid> {
  const updated: Bid = { ...bid, updatedAt: new Date().toISOString() };
  const all = readLocalStore() || createSeedDatabase();
  const idx = all.bids.findIndex((b) => b.id === updated.id);
  if (idx >= 0) {
    all.bids[idx] = updated;
  } else {
    all.bids.unshift(updated);
  }
  writeLocalStore(all);

  try {
    const res = await fetch(`/api/bids/${updated.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updated),
    });
    if (res.status === 404) {
      // Server cold-started on serverless; re-POST to server
      await fetch("/api/bids", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updated),
      });
    }
  } catch {
    // saved safely in localStorage even if offline
  }
  return updated;
}

export async function createBidEverywhere(
  partial: Partial<Bid>
): Promise<Bid> {
  const all = await loadAllData();
  const now = new Date().toISOString();
  const nextNum = 201 + all.bids.length;
  const id = partial.id || `bid-${Date.now()}`;

  let created: Bid = {
    id,
    bidNumber: partial.bidNumber || `HLP-${new Date().getFullYear()}-${nextNum}`,
    title: partial.title || "New Commercial Estimate",
    clientName: partial.clientName || "",
    clientContact: partial.clientContact || "",
    clientEmail: partial.clientEmail || "",
    clientPhone: partial.clientPhone || "",
    propertyName: partial.propertyName || "",
    propertyType: partial.propertyType || "Car Wash",
    jobAddress: partial.jobAddress || "Dallas, TX",
    contractType: partial.contractType || "Annual Commercial Maintenance",
    estimatorName: partial.estimatorName || "Estimator",
    status: partial.status || "Draft",
    createdAt: now,
    updatedAt: now,
    startDate: partial.startDate || now.slice(0, 10),
    endDate: partial.endDate || now.slice(0, 10),
    contractMonths: partial.contractMonths || 12,
    scopeItems: partial.scopeItems || [],
    otherExpenses: partial.otherExpenses || [],
    subcontractor: partial.subcontractor || {
      companyName: "",
      contactName: "",
      phone: "",
      email: "",
      lumpSumQuoteOverride: null,
      coiVerified: false,
      notes: "",
    },
    logistics: partial.logistics || {
      jobLat: 32.8998,
      jobLng: -96.8203,
      materialSupplyMode: "company-direct",
      selectedSupplier: null,
      deliveryFeeFlat: 135,
      estimatedDeliveryLoads: 1,
      siteInspectionVisits: all.settings.defaultSiteVisitsPerYear || 12,
      roundTripInspectionMiles: 25,
      tollsAndParkingPerVisit: 0,
      gasAllowanceOverride: null,
    },
    customContractPrice: partial.customContractPrice ?? null,
    notes: partial.notes || "",
    exclusions:
      partial.exclusions ||
      "Excludes underground utility relocation, pre-existing irrigation defects, and tree work above 12 ft unless specified.",
  };

  try {
    const res = await fetch("/api/bids", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(created),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.bid) created = data.bid;
    }
  } catch {
    // keep local created
  }

  all.bids.unshift(created);
  writeLocalStore(all);
  return created;
}

export async function deleteBidEverywhere(id: string): Promise<void> {
  const all = readLocalStore();
  if (all) {
    all.bids = all.bids.filter((b) => b.id !== id);
    writeLocalStore(all);
  }
  try {
    await fetch(`/api/bids/${id}`, { method: "DELETE" });
  } catch {
    // ignore
  }
}

export async function saveSettingsEverywhere(
  settings: CompanySettings
): Promise<CompanySettings> {
  const all = readLocalStore() || createSeedDatabase();
  all.settings = settings;
  writeLocalStore(all);
  try {
    await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settings),
    });
  } catch {
    // ignore
  }
  return settings;
}

/**
 * Self-contained URL snapshot encoder/decoder so a Boss Report link sent via
 * text/email opens on ANY phone or laptop even across cold serverless restarts!
 */
export function encodeShareSnapshot<T>(payload: T): string {
  try {
    const json = JSON.stringify(payload);
    const bytes = new TextEncoder().encode(json);
    let binary = "";
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary)
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
  } catch {
    return "";
  }
}

export function decodeShareSnapshot<T>(encoded: string): T | null {
  try {
    if (!encoded) return null;
    const base64 = encoded.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64 + "===".slice((base64.length + 3) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    return JSON.parse(json) as T;
  } catch {
    return null;
  }
}
