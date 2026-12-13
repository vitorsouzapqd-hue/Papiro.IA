"use strict";

const fs = require("node:fs/promises");
const path = require("node:path");
const { randomUUID, createHash } = require("node:crypto");
const { parseArgs } = require("node:util");

const root = path.resolve(__dirname, "../../..");
const uuidPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

function run(options, execute, { generateBatch = false } = {}) {
  return Promise.resolve().then(async () => {
    const { values } = parseArgs({ options: { node: { type: "string" }, batch: { type: "string" }, ...options } });
    if (!uuidPattern.test(values.node || "")) throw new Error("--node deve ser o UUID do assunto.");
    values.node = values.node.toLowerCase();
    if (generateBatch && values.batch === undefined) values.batch = randomUUID();
    if (!/^[a-z0-9][a-z0-9_-]{0,63}$/.test(values.batch || "") ||
      /^(?:con|prn|aux|nul|com[0-9]|lpt[0-9])$/.test(values.batch)) {
      throw new Error("Informe --batch com um ID de até 64 caracteres (minúsculas, números, hífen ou sublinhado).");
    }
    const dir = path.join(root, "local-factory", "workspaces", values.node, values.batch);
    await execute(values, dir);
  }).catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

async function write(file, value, { createOnly = false } = {}) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  const temp = file + "." + randomUUID() + ".tmp";
  const lock = file + ".lock";
  let reservation;
  try {
    if (createOnly) {
      reservation = await fs.open(lock, "wx").catch(error => {
        if (error.code === "EEXIST") throw new Error("A ordem deste lote já está sendo criada.");
        throw error;
      });
      const exists = await fs.stat(file).catch(error => {
        if (error.code !== "ENOENT") throw error;
      });
      if (exists) throw new Error("A ordem deste lote já existe. Retome com o mesmo --batch.");
    }
    await fs.writeFile(temp, value, { flag: "wx" });
    await fs.rename(temp, file);
  } finally {
    if (reservation) {
      await reservation.close();
      await fs.rm(lock, { force: true });
    }
    await fs.rm(temp, { force: true });
  }
}

function writeJson(dir, file, data, options) {
  return write(path.join(dir, file), JSON.stringify(data, null, 2) + "\n", options);
}

async function readOrder(dir) {
  return JSON.parse((await fs.readFile(path.join(dir, "00-order.json"), "utf8")).replace(/^\uFEFF/, ""));
}

function digest(value) {
  return createHash("sha256").update(value).digest("hex");
}

function stableId(...parts) {
  const hash = digest(JSON.stringify(parts));
  return [hash.slice(0, 8), hash.slice(8, 12), "8" + hash.slice(13, 16),
    "8" + hash.slice(17, 20), hash.slice(20, 32)].join("-");
}

module.exports = { root, uuidPattern, run, write, writeJson, readOrder, digest, stableId };
