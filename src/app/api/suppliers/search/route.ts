import { NextRequest, NextResponse } from "next/server";
import { readDb } from "@/lib/db";
import { searchSuppliersWithDistances } from "@/lib/suppliers";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const db = readDb();

    const jobLat = Number(body.jobLat ?? db.settings.shopLat);
    const jobLng = Number(body.jobLng ?? db.settings.shopLng);
    const shopLat = Number(body.shopLat ?? db.settings.shopLat);
    const shopLng = Number(body.shopLng ?? db.settings.shopLng);
    const query = String(body.query || "");
    const category = String(body.category || "All");
    const radiusMiles = Number(body.radiusMiles || 25);

    const result = await searchSuppliersWithDistances({
      jobLat,
      jobLng,
      shopLat,
      shopLng,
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
