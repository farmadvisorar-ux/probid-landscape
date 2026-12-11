import { NextRequest, NextResponse } from "next/server";
import { readDb } from "@/lib/db";
import { searchSuppliersNearJobSite } from "@/lib/suppliers";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const db = readDb();

    const jobLat = Number(body.jobLat ?? 32.8998);
    const jobLng = Number(body.jobLng ?? -96.8203);
    const query = String(body.query || "");
    const category = String(body.category || "All");
    const radiusMiles = Number(body.radiusMiles || 25);

    const result = await searchSuppliersNearJobSite({
      jobLat,
      jobLng,
      query,
      category,
      radiusMiles,
      preferredSuppliers: db.preferredSuppliers,
    });

    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Supplier search failed" },
      { status: 500 }
    );
  }
}
