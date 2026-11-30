// One command for the whole local stack: database -> migrations -> API (wait until healthy) -> website.
// Anything already running is reused instead of started twice (the cause of "another next dev server is
// already running" and of pages showing 500 because the API was never started).
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const backend = path.join(root, "backend");
const frontend = path.join(root, "frontend");
const API = "http://localhost:4000/api/health";
const WEB = "http://localhost:3000";
const win = process.platform === "win32";

const isUp = async (url) => {
  try { return (await fetch(url, { signal: AbortSignal.timeout(2000) })).ok; } catch { return false; }
};
async function waitFor(url, label, seconds) {
  for (let i = 0; i < seconds; i++) {
    if (await isUp(url)) return;
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error(`${label} did not become ready at ${url} within ${seconds}s`);
}
// PostgreSQL's bin folder: PG_BIN if set, else the newest "C:\Program Files\PostgreSQL\<version>\bin", else PATH.
function pgBin() {
  if (process.env.PG_BIN) return process.env.PG_BIN;
  const base = "C:\\Program Files\\PostgreSQL";
  if (!win || !existsSync(base)) return "";
  const newest = readdirSync(base).filter((v) => /^\d+$/.test(v)).sort((a, b) => Number(b) - Number(a))[0];
  return newest ? path.join(base, newest, "bin") : "";
}

const children = [];
let stopping = false;
function stop(code = 0) {
  stopping = true;
  for (const c of children) {
    // npm runs under a shell on Windows; kill the whole tree so no server is left holding a port.
    if (win) spawnSync("taskkill", ["/pid", String(c.pid), "/T", "/F"], { stdio: "ignore" });
    else c.kill("SIGTERM");
  }
  process.exit(code);
}
process.on("SIGINT", () => stop());
process.on("SIGTERM", () => stop());

function start(cwd, label) {
  const child = spawn("npm", ["run", "dev"], { cwd, stdio: "inherit", shell: true });
  children.push(child);
  child.on("exit", (code) => {
    if (stopping) return;
    console.error(`\n${label} exited (code ${code}); stopping the rest.`);
    stop(1);
  });
}

try {
  // 1. Database: the project-local cluster in backend/.pgdata (skipped if you use a different database).
  const pgdata = path.join(backend, ".pgdata");
  if (existsSync(pgdata)) {
    const bin = pgBin();
    if (spawnSync(path.join(bin, "pg_isready"), ["-h", "localhost", "-p", "5433"]).status !== 0) {
      console.log("Starting PostgreSQL on :5433 ...");
      execFileSync(path.join(bin, "pg_ctl"), ["-D", pgdata, "-o", "-p 5433", "-l", path.join(pgdata, "server.log"), "-w", "start"], { stdio: "inherit" });
    }
  }

  // 2. Migrations (safe to repeat; the API refuses to start without them).
  execFileSync("npm", ["run", "db:migrate"], { cwd: backend, stdio: "inherit", shell: true });

  // 3. API, then 4. website: start only what isn't already answering.
  if (await isUp(API)) console.log("API already running on :4000, reusing it.");
  else start(backend, "API");
  await waitFor(API, "API", 60);

  if (await isUp(WEB)) console.log("Website already running on :3000, reusing it.");
  else start(frontend, "Website");
  await waitFor(WEB, "Website", 120);

  console.log("\nNirmaanRate is ready: http://localhost:3000  (Ctrl+C stops everything this command started)\n");
} catch (e) {
  console.error(`\nCould not start NirmaanRate: ${e.message}`);
  stop(1);
}
