import { NextRequest, NextResponse } from "next/server";
import { readDb, writeDb } from "@/lib/db";
import { CompanySettings } from "@/types";

export async function GET() {
  const db = readDb();
  return NextResponse.json({ settings: db.settings });
}

export async function PUT(req: NextRequest) {
  try {
    const body = (await req.json()) as Partial<CompanySettings>;
    const db = readDb();
    db.settings = { ...db.settings, ...body };
    writeDb(db);
    return NextResponse.json({ settings: db.settings });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to save settings" },
      { status: 400 }
    );
  }
}
