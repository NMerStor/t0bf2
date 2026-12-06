import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

export async function generatePreviewData() {
  const resultRows = JSON.parse(await readFile(resolve(root, "test/results.json"), "utf8"));
  const input = await readFile(resolve(root, "test/sample.lua"), "utf8");
  const engines = [];

  for (const result of resultRows) {
    const item = {
      id: result.engine,
      name: result.engine,
      success: result.success === true,
      outputBytes: result.outputBytes || 0,
      input,
      outputPreview: "",
      truncated: false,
    };

    if (item.success) {
      const output = await readFile(resolve(root, "test", result.engine, "output.lua"), "utf8");
      if (Buffer.byteLength(output, "utf8") !== result.outputBytes || output.length === 0) {
        throw new Error(`Smoke-test output is missing or inconsistent for ${result.engine}.`);
      }
      item.outputPreview = output.slice(0, 1200);
      item.truncated = output.length > item.outputPreview.length;
    }

    engines.push(item);
  }

  const publicDir = resolve(root, "public");
  await mkdir(publicDir, { recursive: true });
  await writeFile(
    resolve(publicDir, "preview-data.json"),
    `${JSON.stringify({ input, engines }, null, 2)}\n`,
  );
}
