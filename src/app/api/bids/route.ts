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
    const nextNum = 201 + db.bids.length;
    const id = body.id || `bid-${Date.now()}`;

    const newBid: Bid = {
      id,
      bidNumber: body.bidNumber || `HLP-${new Date().getFullYear()}-${nextNum}`,
      title: body.title || "New Commercial Grounds Contract",
      clientName: body.clientName || "",
      clientContact: body.clientContact || "",
      clientEmail: body.clientEmail || "",
      clientPhone: body.clientPhone || "",
      propertyName: body.propertyName || "",
      propertyType: body.propertyType || "Car Wash",
      jobAddress: body.jobAddress || "Dallas, TX",
      contractType: body.contractType || "Annual Commercial Maintenance",
      estimatorName: body.estimatorName || "Lead Estimator",
      status: body.status || "Draft",
      createdAt: now,
      updatedAt: now,
      startDate: body.startDate || now.slice(0, 10),
      endDate: body.endDate || now.slice(0, 10),
      contractMonths: body.contractMonths || 12,
      scopeItems: body.scopeItems || [],
      otherExpenses: body.otherExpenses || [],
      subcontractor: body.subcontractor || {
        companyName: "",
        contactName: "",
        phone: "",
        email: "",
        lumpSumQuoteOverride: null,
        coiVerified: false,
        notes: "",
      },
      logistics: body.logistics || {
        jobLat: 32.8998,
        jobLng: -96.8203,
        materialSupplyMode: "company-direct",
        selectedSupplier: null,
        deliveryFeeFlat: 135,
        estimatedDeliveryLoads: 1,
        siteInspectionVisits: db.settings.defaultSiteVisitsPerYear || 12,
        roundTripInspectionMiles: 25,
        tollsAndParkingPerVisit: 0,
        gasAllowanceOverride: null,
      },
      customContractPrice: body.customContractPrice ?? null,
      notes: body.notes || "",
      exclusions:
        body.exclusions ||
        "Excludes underground utility relocation, pre-existing irrigation defects, and tree work above 12 ft unless specified.",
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
