#!/usr/bin/env node
/**
 * One exam-data pipeline for first boot and later cron runs.
 *
 * Order:
 *   1. Wait until MongoDB accepts connections
 *   2. Scrape job notices into scripts/data/jobs_master.json
 *   3. Scrape admit-card notices into scripts/data/admit_master.json
 *   4. Import those files into MongoDB
 *   5. Rephrase saved exam text with the GPT-OSS model
 *
 * Each step starts only after the previous step exits successfully.
 *
 *   node scripts/runExamPipeline.js
 *   node scripts/runExamPipeline.js --skip-scrape
 *   node scripts/runExamPipeline.js --rules
 */

import { spawn } from "child_process";
import { existsSync, readFileSync, unlinkSync, writeFileSync } from "fs";
import net from "net";
import { dirname, resolve } from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";

const __dirname = dirname(fileURLToPath(import.meta.url));
const BACKEND_DIR = resolve(__dirname, "..");
const SCRIPTS_DIR = __dirname;
const SCRAPE_DIR = resolve(SCRIPTS_DIR, "scrape");
const DATA_DIR = resolve(SCRIPTS_DIR, "data");
const JOBS_FILE = resolve(DATA_DIR, "jobs_master.json");
const ADMIT_FILE = resolve(DATA_DIR, "admit_master.json");
const LOCK_FILE = resolve(SCRIPTS_DIR, ".exam-pipeline.lock");

dotenv.config({ path: resolve(BACKEND_DIR, ".env") });

const args = new Set(process.argv.slice(2));
const skipScrape = args.has("--skip-scrape");
const rulesOnly = args.has("--rules");
const resume = args.has("--resume");

const mongoTarget = () => {
  const raw = (process.env.MONGODB_URL || process.env.MONGODB_URI || "mongodb://127.0.0.1:27017").trim();
  try {
    const url = new URL(raw);
    return {
      host: url.hostname || "127.0.0.1",
      port: Number(url.port || 27017),
    };
  } catch {
    return { host: "127.0.0.1", port: 27017 };
  }
};

const sleep = (ms) => new Promise((resolveSleep) => setTimeout(resolveSleep, ms));

const canConnect = (host, port) =>
  new Promise((resolveConnect) => {
    const socket = net.connect({ host, port });
    const finish = (ok) => {
      socket.removeAllListeners();
      socket.destroy();
      resolveConnect(ok);
    };
    socket.setTimeout(2000);
    socket.on("connect", () => finish(true));
    socket.on("timeout", () => finish(false));
    socket.on("error", () => finish(false));
  });

const waitForMongo = async () => {
  const { host, port } = mongoTarget();
  const attempts = Number(process.env.PIPELINE_MONGO_RETRIES || 30);
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    if (await canConnect(host, port)) {
      console.log(`MongoDB is reachable at ${host}:${port}.`);
      return;
    }
    console.log(`Waiting for MongoDB at ${host}:${port} (${attempt}/${attempts})...`);
    await sleep(2000);
  }
  throw new Error(`MongoDB did not become reachable at ${host}:${port}.`);
};

const run = (command, commandArgs, cwd) =>
  new Promise((resolveRun, rejectRun) => {
    console.log(`\n> ${command} ${commandArgs.join(" ")}`);
    const child = spawn(command, commandArgs, {
      cwd,
      env: process.env,
      stdio: "inherit",
    });
    child.on("error", rejectRun);
    child.on("exit", (code) => {
      if (code === 0) resolveRun();
      else rejectRun(new Error(`${command} exited with code ${code}`));
    });
  });

const requireRewriteConfig = () => {
  if (!(process.env.OPENAI_API_KEY || "").trim() || !(process.env.OPENAI_API_BASE || process.env.OPENAI_BASE_URL || "").trim()) {
    throw new Error("OPENAI_API_KEY and OPENAI_API_BASE are required before exam text can be rephrased.");
  }
  if (!process.env.OPENAI_BASE_URL && process.env.OPENAI_API_BASE) {
    process.env.OPENAI_BASE_URL = process.env.OPENAI_API_BASE;
  }
};

const requireScrapeConfig = () => {
  if (rulesOnly) return;
  const hasOpenAI = (process.env.OPENAI_API_KEY || "").trim() && (process.env.OPENAI_API_BASE || process.env.OPENAI_BASE_URL || "").trim();
  const hasGroq = (process.env.GROQ_API_KEY || "").trim();
  const hasOllama = (process.env.OLLAMA_API_KEY || "").trim();
  if (!hasOpenAI && !hasGroq && !hasOllama) {
    throw new Error("Set OPENAI_API_KEY and OPENAI_API_BASE, or GROQ_API_KEY, before scraping.");
  }
  if (!process.env.OPENAI_BASE_URL && process.env.OPENAI_API_BASE) {
    process.env.OPENAI_BASE_URL = process.env.OPENAI_API_BASE;
  }
};

const pidIsRunning = (pid) => {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

const acquireLock = () => {
  if (existsSync(LOCK_FILE)) {
    const existing = readFileSync(LOCK_FILE, "utf8").trim();
    const existingPid = Number(existing.split(" ")[0]);
    if (pidIsRunning(existingPid)) {
      throw new Error(`Exam pipeline is already running (${existing || "lock present"}).`);
    }
    unlinkSync(LOCK_FILE);
  }
  writeFileSync(LOCK_FILE, `${process.pid} ${new Date().toISOString()}\n`);
};

const releaseLock = () => {
  if (existsSync(LOCK_FILE)) unlinkSync(LOCK_FILE);
};

const scrapeArgs = (scriptName, outputFile) => {
  const commandArgs = [scriptName, "--master-out", outputFile];
  if (rulesOnly) commandArgs.push("--rules");
  if (resume) commandArgs.push("--resume");
  return commandArgs;
};

const main = async () => {
  if (args.has("--help") || args.has("-h")) {
    console.log("Usage: node scripts/runExamPipeline.js [--skip-scrape] [--rules] [--resume]");
    return;
  }

  acquireLock();
  try {
    console.log("Exam pipeline started. Steps run in order and stop on the first failure.");
    await waitForMongo();

    if (!skipScrape) {
      requireScrapeConfig();
      console.log("\n[1/4] Scraping job notices");
      await run("python3", scrapeArgs("sarkari_result.py", JOBS_FILE), SCRAPE_DIR);

      console.log("\n[2/4] Scraping admit-card notices");
      await run("python3", scrapeArgs("sarkari_results_admit_cards.py", ADMIT_FILE), SCRAPE_DIR);
    } else {
      console.log("\n[1/4] Skipping job scrape");
      console.log("[2/4] Skipping admit-card scrape");
      if (!existsSync(JOBS_FILE) || !existsSync(ADMIT_FILE)) {
        throw new Error("Scrape was skipped, but scripts/data/jobs_master.json or scripts/data/admit_master.json is missing.");
      }
    }

    console.log("\n[3/4] Importing scraped exams into MongoDB");
    await run("node", ["scripts/importJobDetails.js"], BACKEND_DIR);

    console.log("\n[4/4] Rephrasing exam text");
    requireRewriteConfig();
    await run("node", ["scripts/rephraseExams.js"], BACKEND_DIR);

    console.log("\nExam pipeline finished.");
  } finally {
    releaseLock();
  }
};

main().catch((error) => {
  console.error(`\nExam pipeline failed: ${error.message || error}`);
  process.exit(1);
});
