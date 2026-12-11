import { NextRequest, NextResponse } from "next/server";
import { readDb, writeDb } from "@/lib/db";
import { SupplierYard } from "@/types";

export async function GET() {
  const db = readDb();
  return NextResponse.json({ preferredSuppliers: db.preferredSuppliers });
}

export async function POST(req: NextRequest) {
  try {
    const yard = (await req.json()) as SupplierYard;
    const db = readDb();
    const idx = db.preferredSuppliers.findIndex(
      (s) => s.id === yard.id || s.name.toLowerCase() === yard.name.toLowerCase()
    );
    const saved: SupplierYard = {
      ...yard,
      id: yard.id || `pref-${Date.now()}`,
      isPreferred: true,
      source: "preferred",
    };
    if (idx >= 0) {
      db.preferredSuppliers[idx] = saved;
    } else {
      db.preferredSuppliers.unshift(saved);
    }
    writeDb(db);
    return NextResponse.json({ supplier: saved, preferredSuppliers: db.preferredSuppliers });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to save supplier" },
      { status: 400 }
    );
  }
}
