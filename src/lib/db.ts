import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSchema } from "@/types";
import { createSeedDatabase } from "./seed";

const DATA_DIR =
  process.env.VERCEL || process.env.NETLIFY
    ? path.join(os.tmpdir(), "harrison-landscape-pro-data")
    : path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "db-hlp-v1.json");

let memoryFallback: DatabaseSchema | null = null;

function ensureDbFile(): DatabaseSchema {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(DB_PATH)) {
      const seed = memoryFallback ?? createSeedDatabase();
      fs.writeFileSync(DB_PATH, JSON.stringify(seed, null, 2), "utf-8");
      memoryFallback = seed;
      return seed;
    }
    const raw = fs.readFileSync(DB_PATH, "utf-8");
    const parsed = JSON.parse(raw) as DatabaseSchema;
    if (!parsed?.settings?.priceBook) {
      const fresh = createSeedDatabase();
      fs.writeFileSync(DB_PATH, JSON.stringify(fresh, null, 2), "utf-8");
      memoryFallback = fresh;
      return fresh;
    }
    memoryFallback = parsed;
    return parsed;
  } catch {
    if (!memoryFallback) {
      memoryFallback = createSeedDatabase();
    }
    return memoryFallback;
  }
}

export function readDb(): DatabaseSchema {
  return ensureDbFile();
}

export function writeDb(data: DatabaseSchema): void {
  memoryFallback = data;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpPath = `${DB_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), "utf-8");
    fs.renameSync(tmpPath, DB_PATH);
  } catch {
    // Keep in-memory fallback if filesystem is read-only
  }
}
