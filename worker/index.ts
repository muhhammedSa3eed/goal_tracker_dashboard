import { WORKER_CHECK_MS } from "@/lib/sync-schedule";
import { prisma } from "@/server/db/prisma";
import { thinOldEntries } from "@/server/services/retention";
import { recordWorkerCheck, runDueSyncs } from "@/server/services/sync-scheduler";

/**
 * Background worker (Phase 10): every minute, sync the accounts that are due.
 * Start it with `npm run worker`, next to the app. Checking every minute does
 * not mean calling the platforms every minute: only due accounts are synced.
 */

const THIN_EVERY_MS = 24 * 60 * 60_000;

let isStopping = false;
let lastThinnedAt = 0;
let wake = () => {};

function log(message: string) {
  console.log(`[worker] ${new Date().toISOString()} ${message}`);
}

async function check() {
  await recordWorkerCheck();
  const { synced, failures } = await runDueSyncs(() => isStopping);
  const failed = Object.entries(failures).map(([kind, n]) => `${kind} ×${n}`);
  if (synced > 0 || failed.length > 0) {
    log(`Synced: ${synced}. Failed: ${failed.join(", ") || "none"}.`);
  }
  // Once a day, and when the worker starts; does nothing unless chosen.
  if (!isStopping && Date.now() - lastThinnedAt >= THIN_EVERY_MS) {
    const removed = await thinOldEntries();
    lastThinnedAt = Date.now();
    if (removed > 0) log(`Thinned old synced entries: ${removed} removed.`);
  }
}

function stop() {
  if (isStopping) return;
  isStopping = true;
  log("Stopping after the current sync.");
  wake();
}
process.on("SIGINT", stop);
process.on("SIGTERM", stop);

async function main() {
  log("Started. Press Ctrl+C to stop.");
  while (!isStopping) {
    try {
      await check();
    } catch (error) {
      // Usually the database being unavailable: keep going and try again.
      log(`Check failed: ${error instanceof Error ? error.name : "Unknown error"}`);
    }
    if (isStopping) break;
    // Waits after the work is done, so two checks never overlap.
    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, WORKER_CHECK_MS);
      wake = () => {
        clearTimeout(timer);
        resolve();
      };
    });
  }
  await prisma.$disconnect();
  log("Stopped.");
}

void main();
