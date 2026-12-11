import { NextRequest, NextResponse } from "next/server";
import { readDb, writeDb } from "@/lib/db";
import { Bid } from "@/types";

export async function GET() {
  const db = readDb();
  return NextResponse.json({
    bids: db.bids,
    settings: db.settings,
    preferredSuppliers: db.preferredSuppliers,
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Partial<Bid>;
    const db = readDb();
    const now = new Date().toISOString();
    const nextNum = 104 + db.bids.length;
    const id = `bid-${Date.now()}`;

    const newBid: Bid = {
      id,
      bidNumber: body.bidNumber || `PB-${new Date().getFullYear()}-${nextNum}`,
      title: body.title || "New Commercial Landscape Bid",
      clientName: body.clientName || "",
      clientContact: body.clientContact || "",
      clientEmail: body.clientEmail || "",
      clientPhone: body.clientPhone || "",
      propertyName: body.propertyName || "",
      propertyType: body.propertyType || "Office Park",
      jobAddress: body.jobAddress || db.settings.shopAddress,
      contractType: body.contractType || "Enhancement / Install",
      estimatorName: body.estimatorName || "Lead Estimator",
      status: body.status || "Draft",
      createdAt: now,
      updatedAt: now,
      startDate: body.startDate || now.slice(0, 10),
      endDate: body.endDate || now.slice(0, 10),
      contractMonths: body.contractMonths || 1,
      scopeItems: body.scopeItems || [],
      equipmentItems: body.equipmentItems || [],
      otherExpenses: body.otherExpenses || [],
      logistics: body.logistics || {
        jobLat: db.settings.shopLat,
        jobLng: db.settings.shopLng,
        shopToJobMiles: 10,
        shopToJobMins: 18,
        selectedVehicleId: db.settings.fleetVehicles[0]?.id || "veh-dump-f450",
        crewSize: 3,
        primaryLaborRoleId: db.settings.laborRoles[0]?.id || "role-crew",
        haulMode: "self-haul",
        selectedSupplier: null,
        tollsPerTrip: 0,
        additionalMobilizationTrips: 0,
      },
      customTargetPrice: body.customTargetPrice ?? null,
      overheadOverridePercent: body.overheadOverridePercent ?? null,
      notes: body.notes || "",
      exclusions:
        body.exclusions ||
        "Excludes underground utility relocation, pre-existing irrigation defects, and permits unless specified.",
    };

    db.bids.unshift(newBid);
    writeDb(db);
    return NextResponse.json({ bid: newBid }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to create bid" },
      { status: 400 }
    );
  }
}
