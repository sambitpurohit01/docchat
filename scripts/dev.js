import { spawn } from "node:child_process";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const npmCli = process.env.npm_execpath;

if (!npmCli) {
  console.error("Start the app with `npm run dev` from the repository root.");
  process.exit(1);
}

const apps = [
  { name: "server", prefix: path.join(rootDir, "server") },
  { name: "client", prefix: path.join(rootDir, "client") },
];

let shuttingDown = false;
const children = [];

function stopChild(child) {
  if (child.exitCode !== null || child.killed) return;

  if (process.platform === "win32") {
    spawn("taskkill", ["/pid", String(child.pid), "/t", "/f"], {
      stdio: "ignore",
    });
    return;
  }

  try {
    process.kill(-child.pid, "SIGTERM");
  } catch {
    child.kill("SIGTERM");
  }
}

function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  process.exitCode = exitCode;
  children.forEach(stopChild);
}

for (const app of apps) {
  const child = spawn(process.execPath, [npmCli, "run", "dev", "--prefix", app.prefix], {
    cwd: rootDir,
    detached: process.platform !== "win32",
    env: process.env,
    stdio: "inherit",
  });

  children.push(child);

  child.on("error", (error) => {
    console.error(`[${app.name}] could not start: ${error.message}`);
    shutdown(1);
  });

  child.on("exit", (code, signal) => {
    if (shuttingDown) return;
    if (signal) console.error(`[${app.name}] stopped after ${signal}`);
    shutdown(code === 0 ? 0 : 1);
  });
}

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));
