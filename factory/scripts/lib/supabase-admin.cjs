"use strict";

const path = require("node:path");
const { root } = require("./workspace.cjs");

function client({ showDestination = false } = {}) {
  try { process.loadEnvFile(path.join(root, ".env.local")); }
  catch (error) { if (error.code !== "ENOENT") throw error; }
  const { SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key } = process.env;
  if (!url || !key) throw new Error("Configure SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY em .env.local.");
  let destination;
  try { destination = new URL(url); }
  catch (_) { throw new Error("SUPABASE_URL deve ser uma URL HTTP ou HTTPS válida."); }
  if (!["http:", "https:"].includes(destination.protocol) || destination.username || destination.password) {
    throw new Error("SUPABASE_URL deve ser uma URL HTTP ou HTTPS válida, sem credenciais na URL.");
  }
  if (showDestination) console.log("Destino Supabase: " + destination.origin);
  const { createClient } = require("@supabase/supabase-js");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

async function result(request) {
  const { data, error } = await request;
  if (error) throw new Error(error.message);
  return data;
}

module.exports = { client, result };
