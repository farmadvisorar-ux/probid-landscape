import { NextRequest, NextResponse } from "next/server";
import { readDb, writeDb } from "@/lib/db";
import { Bid } from "@/types";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const db = readDb();
  const bid = db.bids.find((b) => b.id === id);
  if (!bid) {
    return NextResponse.json({ error: "Bid not found" }, { status: 404 });
  }
  return NextResponse.json({
    bid,
    settings: db.settings,
    preferredSuppliers: db.preferredSuppliers,
  });
}

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const updates = (await req.json()) as Partial<Bid>;
    const db = readDb();
    const idx = db.bids.findIndex((b) => b.id === id);
    if (idx === -1) {
      return NextResponse.json({ error: "Bid not found" }, { status: 404 });
    }

    const updated: Bid = {
      ...db.bids[idx],
      ...updates,
      id,
      updatedAt: new Date().toISOString(),
    };
    db.bids[idx] = updated;
    writeDb(db);
    return NextResponse.json({ bid: updated });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to update bid" },
      { status: 400 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const db = readDb();
  const nextBids = db.bids.filter((b) => b.id !== id);
  if (nextBids.length === db.bids.length) {
    return NextResponse.json({ error: "Bid not found" }, { status: 404 });
  }
  db.bids = nextBids;
  writeDb(db);
  return NextResponse.json({ deleted: true });
}
