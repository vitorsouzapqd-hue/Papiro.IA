"use strict";

const fs = require("node:fs/promises");
const path = require("node:path");
const { randomUUID, createHash } = require("node:crypto");
const { parseArgs } = require("node:util");

const root = path.resolve(__dirname, "../../..");
const uuidPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

function run(options, execute) {
  Promise.resolve().then(async () => {
    const { values } = parseArgs({ options: { node: { type: "string" }, ...options } });
    if (!uuidPattern.test(values.node || "")) throw new Error("--node deve ser o UUID do assunto.");
    values.node = values.node.toLowerCase();
    const dir = path.join(root, "local-factory", "workspaces", values.node);
    await execute(values, dir);
  }).catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

async function write(file, value) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  const temp = file + "." + randomUUID() + ".tmp";
  try {
    await fs.writeFile(temp, value, { flag: "wx" });
    await fs.rename(temp, file);
  } finally {
    await fs.rm(temp, { force: true });
  }
}

function writeJson(dir, file, data) {
  return write(path.join(dir, file), JSON.stringify(data, null, 2) + "\n");
}

function digest(value) {
  return createHash("sha256").update(value).digest("hex");
}

function stableId(...parts) {
  const hash = digest(JSON.stringify(parts));
  return [hash.slice(0, 8), hash.slice(8, 12), "8" + hash.slice(13, 16),
    "8" + hash.slice(17, 20), hash.slice(20, 32)].join("-");
}

module.exports = { root, uuidPattern, run, write, writeJson, digest, stableId };
