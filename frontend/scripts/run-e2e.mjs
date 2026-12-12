import { spawn } from "node:child_process";
import net from "node:net";
import { setTimeout as delay } from "node:timers/promises";
import { pbkdf2Sync, randomBytes } from "node:crypto";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const frontendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const projectRoot = path.resolve(frontendDir, "..");

async function allocateTestPorts() {
  const ports = [];
  while (ports.length < 2) {
    const server = net.createServer();
    await new Promise((resolve, reject) => {
      server.once("error", reject);
      server.listen({ host: "127.0.0.1", port: 0, exclusive: true }, resolve);
    });
    ports.push(server.address().port);
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
  return { apiPort: ports[0], frontendPort: ports[1] };
}

const { apiPort, frontendPort } = await allocateTestPorts();
const apiUrl = `http://127.0.0.1:${apiPort}`;
const frontendUrl = `http://127.0.0.1:${frontendPort}`;
const e2eDatabase = path.join(
  os.tmpdir(),
  `reviewrisk-e2e-${process.pid}-${Date.now()}-${randomBytes(8).toString("hex")}.sqlite`,
);
const e2eUsername = `reviewrisk-e2e-${randomBytes(8).toString("hex")}`;
const e2ePassword = randomBytes(32).toString("base64url");
const passwordSalt = randomBytes(16);
const passwordIterations = 600_000;
const passwordHash = [
  "pbkdf2_sha256",
  passwordIterations,
  passwordSalt.toString("hex"),
  pbkdf2Sync(e2ePassword, passwordSalt, passwordIterations, 32, "sha256").toString("hex"),
].join("$");
const backendEnv = {
  ...process.env,
  REVIEWRISK_DB_PATH: e2eDatabase,
  REVIEWRISK_ADMIN_USERNAME: e2eUsername,
  REVIEWRISK_ADMIN_PASSWORD_HASH: passwordHash,
  REVIEWRISK_CLASSIFIER: "tfidf_linear_svm_calibrated",
  REVIEWRISK_CORS_ORIGINS: frontendUrl,
};
const frontendEnv = {
  ...process.env,
  VITE_API_BASE_URL: apiUrl,
  REVIEWRISK_E2E_API_URL: apiUrl,
  REVIEWRISK_E2E_FRONTEND_URL: frontendUrl,
  REVIEWRISK_E2E_ADMIN_USERNAME: e2eUsername,
  REVIEWRISK_E2E_ADMIN_PASSWORD: e2ePassword,
};
const pythonExecutable = process.env.REVIEWRISK_PYTHON ?? (process.platform === "win32"
  ? path.join(projectRoot, ".venv", "Scripts", "python.exe")
  : path.join(projectRoot, ".venv", "bin", "python"));
const viteCli = path.join(frontendDir, "node_modules", "vite", "bin", "vite.js");
const playwrightCli = path.join(frontendDir, "node_modules", "playwright", "cli.js");
const ownedServers = [];

function startOwnedProcess(command, args, options, label) {
  const child = spawn(command, args, {
    ...options,
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.label = label;
  child.spawnError = null;
  child.outputTail = "";
  child.readySeen = false;
  const readyPattern = label === "FastAPI"
    ? new RegExp(`Uvicorn running on https?://127\\.0\\.0\\.1:${apiPort}\\b`, "i")
    : new RegExp(`Local:\\s+https?://127\\.0\\.0\\.1:${frontendPort}\\b`, "i");
  const consume = (stream, destination) => {
    stream.setEncoding("utf8");
    stream.on("data", (chunk) => {
      destination.write(chunk);
      child.outputTail = `${child.outputTail}${chunk}`.slice(-12_000);
      const normalized = child.outputTail.replace(/\x1b\[[0-9;]*m/g, "");
      if (readyPattern.test(normalized)) child.readySeen = true;
    });
  };
  consume(child.stdout, process.stdout);
  consume(child.stderr, process.stderr);
  child.on("error", (error) => { child.spawnError = error; });
  ownedServers.push(child);
  console.log(`[E2E] Started ${label} (pid ${child.pid ?? "pending"}).`);
  return child;
}

async function waitForUrl(url, child, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (child.spawnError) throw new Error(`Could not start ${child.label}: ${child.spawnError.message}`);
    if (child.exitCode !== null || child.signalCode !== null) {
      throw new Error(`${child.label} exited before becoming ready (code ${child.exitCode}, signal ${child.signalCode}).`);
    }
    // Do not accept a response from an unrelated/stale server on the selected port.
    if (!child.readySeen) {
      await delay(100);
      continue;
    }
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(1_000) });
      if (response.ok) {
        if (child.label === "FastAPI") {
          const health = await response.json();
          if (health.status !== "ok" || health.classifier !== "tfidf_linear_svm_calibrated" || health.classifier_available !== true) {
            throw new Error(`FastAPI health check reported an unavailable serving model: ${JSON.stringify(health)}`);
          }
        }
        return;
      }
    } catch {
      // The service is still starting; retry until the deadline.
    }
    await delay(250);
  }
  throw new Error(`Timed out waiting for ${child.label} at ${url}. Startup output:\n${child.outputTail}`);
}

function waitForExit(child, timeoutMs) {
  if (child.exitCode !== null || child.signalCode !== null) return Promise.resolve(true);
  return new Promise((resolve) => {
    let settled = false;
    const finish = (didExit) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      child.off("exit", onExit);
      resolve(didExit);
    };
    const onExit = () => finish(true);
    const timer = setTimeout(() => finish(false), timeoutMs);
    child.once("exit", onExit);
    if (child.exitCode !== null || child.signalCode !== null) finish(true);
  });
}

async function stopOwnedProcess(child) {
  if (child.exitCode !== null || child.signalCode !== null) return;
  console.log(`[E2E] Stopping ${child.label} (pid ${child.pid}).`);
  child.kill("SIGTERM");
  if (!await waitForExit(child, 5_000)) {
    child.kill("SIGKILL");
    await waitForExit(child, 5_000);
  }
  if (child.exitCode === null && child.signalCode === null) {
    throw new Error(`Could not stop ${child.label} (pid ${child.pid}).`);
  }
  console.log(`[E2E] Stopped ${child.label}.`);
}

async function runPlaywright(args) {
  const runner = spawn(process.execPath, [playwrightCli, "test", ...args], {
    cwd: frontendDir,
    env: frontendEnv,
    windowsHide: true,
    stdio: "inherit",
  });
  const [code, signal] = await new Promise((resolve, reject) => {
    runner.once("error", reject);
    runner.once("exit", (exitCode, exitSignal) => resolve([exitCode, exitSignal]));
  });
  if (signal) return 1;
  return code ?? 1;
}

let resultCode = 1;
try {
  const pythonArgs = ["-m", "uvicorn", "backend.main:app", "--host", "127.0.0.1", "--port", String(apiPort)];
  const backend = startOwnedProcess(pythonExecutable, pythonArgs, { cwd: projectRoot, env: backendEnv }, "FastAPI");
  await waitForUrl(`${apiUrl}/health`, backend, 180_000);

  const frontend = startOwnedProcess(
    process.execPath,
    [viteCli, "--host", "127.0.0.1", "--port", String(frontendPort), "--strictPort"],
    { cwd: frontendDir, env: frontendEnv },
    "Vite",
  );
  await waitForUrl(frontendUrl, frontend, 120_000);

  resultCode = await runPlaywright(process.argv.slice(2));
} catch (error) {
  console.error(`[E2E] ${error instanceof Error ? error.stack ?? error.message : String(error)}`);
  resultCode = 1;
} finally {
  for (const child of ownedServers.reverse()) {
    try {
      await stopOwnedProcess(child);
    } catch (error) {
      console.error(`[E2E] ${error instanceof Error ? error.message : String(error)}`);
      resultCode = 1;
    }
  }
}

process.exitCode = resultCode;
