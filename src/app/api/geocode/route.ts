import { NextRequest, NextResponse } from "next/server";
import { geocodeAddress, getRoadDistance } from "@/lib/suppliers";
import { readDb } from "@/lib/db";

export async function POST(req: NextRequest) {
  try {
    const { address, fromLat, fromLng } = await req.json();
    const db = readDb();
    const geo = await geocodeAddress(String(address || ""));
    if (!geo) {
      return NextResponse.json(
        { error: "Could not locate that address. Try adding city and state." },
        { status: 404 }
      );
    }

    const originLat = Number(fromLat ?? db.settings.shopLat);
    const originLng = Number(fromLng ?? db.settings.shopLng);
    const route = await getRoadDistance(originLat, originLng, geo.lat, geo.lng);

    return NextResponse.json({
      ...geo,
      milesFromShop: route.miles,
      minutesFromShop: route.minutes,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Geocoding failed" },
      { status: 500 }
    );
  }
}
