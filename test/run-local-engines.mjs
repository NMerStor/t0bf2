import { spawnSync } from "node:child_process";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import dispatch from "../api/[engine]/[action].js";
import { generatePreviewData } from "./generate-preview-data.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const samplePath = resolve(root, "test/sample.lua");
const source = await readFile(samplePath, "utf8");
const localKey = "local-engine-smoke-test-only";

const engines = [
  { name: "luaegis", body: { seed: 12648430 } },
  { name: "clyde", body: { code: source, options: { encodeStrings: true, scramble: true } } },
  { name: "veil", body: { seed: 12648430 } },
  { name: "lumora", body: {} },
  { name: "25ms-obf", body: { preset: "Minify" } },
  { name: "hercules", body: { preset: "light" } },
  { name: "moonsecv2", body: {} },
  { name: "oxyfuscator", body: { preset: "balanced", seed: 12648430 } },
  { name: "moonsecv3", body: { seed: 12648430 } },
  { name: "eatfuscator", body: { seed: 12648430 } },
  { name: "nova", body: { level: "medium" } },
  { name: "exfuscator", body: { preset: "medium", seed: 12648430 } },
  { name: "catph", body: { preset: "customvm" } },
  { name: "claudium", body: { preset: "lua51" } },
];

function makeResponse() {
  return {
    statusCode: 200,
    headers: {},
    data: undefined,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.data = data;
      return this;
    },
    setHeader(name, value) {
      this.headers[name] = value;
    },
    end() {},
  };
}

function getOutput(data) {
  for (const key of ["output", "code", "obfuscated", "obfuscatedCode", "obfuscatedSource"]) {
    if (typeof data?.[key] === "string") return data[key];
  }
  return undefined;
}

function responseDetails(data) {
  if (!data || typeof data !== "object") return data;
  const details = { ...data };
  for (const key of ["output", "code", "obfuscated", "obfuscatedCode", "obfuscatedSource"]) {
    delete details[key];
  }
  return details;
}

async function saveResult(name, { statusCode, data, error }) {
  const dir = resolve(root, "test", name);
  const outputPath = resolve(dir, "output.lua");
  await mkdir(dir, { recursive: true });
  await writeFile(resolve(dir, "input.lua"), source);
  await rm(outputPath, { force: true });

  const output = getOutput(data);
  const passed = !error && statusCode >= 200 && statusCode < 300 &&
    data?.success === true && typeof output === "string" && output.length > 0;

  if (passed) await writeFile(outputPath, output);
  const result = {
    engine: name,
    success: passed,
    statusCode: statusCode ?? null,
    outputBytes: passed ? Buffer.byteLength(output, "utf8") : null,
    details: error ?? responseDetails(data) ?? "Engine returned no response.",
  };
  await writeFile(resolve(dir, "result.json"), `${JSON.stringify(result, null, 2)}\n`);
  return result;
}

process.env.API_KEY = localKey;
const results = [];

for (const engine of engines) {
  const response = makeResponse();
  let error;
  try {
    await dispatch(
      {
        method: "POST",
        headers: { "x-api-key": localKey },
        query: { engine: engine.name, action: "obfuscate" },
        body: { source, ...engine.body },
      },
      response,
    );
  } catch (caught) {
    error = caught instanceof Error ? `${caught.name}: ${caught.message}` : String(caught);
  }
  results.push(await saveResult(engine.name, {
    statusCode: response.statusCode,
    data: response.data,
    error,
  }));
  console.log(`${results.at(-1).success ? "PASS" : "FAIL"} ${engine.name}`);
}

const pythonDir = resolve(root, "test", "ig67");
await mkdir(pythonDir, { recursive: true });
await writeFile(resolve(pythonDir, "input.lua"), source);
await rm(resolve(pythonDir, "output.lua"), { force: true });

const python = spawnSync(
  process.env.PYTHON || "python3",
  ["-B", resolve(root, "test", "ig67-runner.py")],
  {
    cwd: root,
    encoding: "utf8",
    input: JSON.stringify({
      source,
      seed: 31745,
      minKb: 1,
      name: "local-smoke-test",
      version: "1.0",
    }),
    timeout: 60_000,
  },
);

let pythonData;
let pythonError;
if (python.error) {
  pythonError = `${python.error.name}: ${python.error.message}`;
} else if (python.status !== 0) {
  pythonError = python.stderr.trim() || `python exited with status ${python.status}`;
} else {
  try {
    pythonData = JSON.parse(python.stdout);
  } catch (caught) {
    pythonError = `Invalid JSON from ig67 runner: ${caught instanceof Error ? caught.message : String(caught)}`;
  }
}

const ig67Result = await saveResult("ig67", {
  statusCode: python.status === 0 ? 200 : 500,
  data: pythonData,
  error: pythonError,
});
results.push(ig67Result);
console.log(`${ig67Result.success ? "PASS" : "FAIL"} ig67`);

await writeFile(
  resolve(root, "test", "results.json"),
  `${JSON.stringify(results, null, 2)}\n`,
);
await generatePreviewData();

const failures = results.filter((result) => !result.success);
console.log(`\n${results.length - failures.length}/${results.length} local engines passed.`);
if (failures.length > 0) process.exitCode = 1;
