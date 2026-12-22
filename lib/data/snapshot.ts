import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { snapshotSchema } from "./schema";
import type { DataSource, SnapshotResult } from "./source";
import type { Snapshot } from "./types";

const SNAPSHOT_PATH = path.join(process.cwd(), "data", "snapshot.json");

let parsed: Snapshot | undefined;

export async function loadSnapshot(): Promise<Snapshot> {
  if (parsed) return parsed;

  let raw: string;
  try {
    raw = await readFile(SNAPSHOT_PATH, "utf8");
  } catch {
    throw new Error(
      `Missing data/snapshot.json (looked at ${SNAPSHOT_PATH}). Export it from the Fabric notebook before running the dashboard; do not invent data.`
    );
  }

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch (err) {
    throw new Error(`data/snapshot.json is not valid JSON: ${(err as Error).message}`);
  }

  const result = snapshotSchema.safeParse(json);
  if (!result.success) {
    throw new Error(`data/snapshot.json does not match the expected shape:\n${z.prettifyError(result.error)}`);
  }

  parsed = result.data;
  return parsed;
}

export class SnapshotDataSource implements DataSource {
  async getSnapshot(): Promise<SnapshotResult> {
    return { snapshot: await loadSnapshot(), fellBackToSnapshot: false };
  }
}
