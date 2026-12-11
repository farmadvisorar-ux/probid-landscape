import { NextRequest, NextResponse } from "next/server";
import { geocodeAddress } from "@/lib/suppliers";

export async function POST(req: NextRequest) {
  try {
    const { address } = await req.json();
    const geo = await geocodeAddress(String(address || ""));
    if (!geo) {
      return NextResponse.json(
        { error: "Could not locate that address. Try adding city and state." },
        { status: 404 }
      );
    }

    return NextResponse.json(geo);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Geocoding failed" },
      { status: 500 }
    );
  }
}
