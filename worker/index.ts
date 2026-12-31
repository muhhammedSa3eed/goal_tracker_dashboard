import { WORKER_CHECK_MS } from "@/lib/sync-schedule";
import { prisma } from "@/server/db/prisma";
import { recordWorkerCheck, runDueSyncs } from "@/server/services/sync-scheduler";

/**
 * Background worker (Phase 10): every minute, sync the accounts that are due.
 * Start it with `npm run worker`, next to the app. Checking every minute does
 * not mean calling the platforms every minute: only due accounts are synced.
 */

let isStopping = false;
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
