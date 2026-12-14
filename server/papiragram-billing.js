"use strict";

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const safeId = value => typeof value === "string" && /^[a-z0-9_&-]{1,150}$/i.test(value) ? value : null;
const triggers = new Set([
  "daily_limit", "filter", "virada_de_chave", "caderno_cirurgico",
  "settings", "simulado", "shared_mock_exam", "shared_mock_exam_result"
]);
const origins = {
  sandbox: { api: "https://api-sandbox.asaas.com", checkout: "https://sandbox.asaas.com" },
  production: { api: "https://api.asaas.com", checkout: "https://asaas.com" }
};

class BillingError extends Error {
  constructor(code, status = 503) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

function settings(env = process.env) {
  const mode = env.PAPIRAGRAM_ASAAS_MODE;
  const provider = origins[mode];
  const app = safeOrigin(env.PAPIRAGRAM_APP_ORIGIN);
  const supabase = safeOrigin(env.SUPABASE_URL, mode === "sandbox");
  const maxInstallments = Number(env.PAPIRAGRAM_ASAAS_MAX_INSTALLMENTS);
  if (!provider || !app || !supabase || !env.SUPABASE_ANON_KEY || !env.SUPABASE_SERVICE_ROLE_KEY ||
    !env.ASAAS_API_KEY || !env.ASAAS_WEBHOOK_TOKEN || env.ASAAS_API_KEY === env.ASAAS_WEBHOOK_TOKEN ||
    !Number.isInteger(maxInstallments) || maxInstallments < 2 || maxInstallments > 21) {
    throw new BillingError("CHECKOUT_UNCONFIGURED");
  }
  return { mode, provider, app, supabase, maxInstallments, env };
}

function safeOrigin(input, allowLocal = false) {
  try {
    const url = new URL(input);
    const local = allowLocal && ["127.0.0.1", "localhost"].includes(url.hostname);
    if ((url.protocol === "https:" || (local && url.protocol === "http:")) &&
      !url.username && !url.password && url.pathname === "/" && !url.search && !url.hash) return url.origin;
  } catch (_) {}
  return null;
}

async function json(url, options, code) {
  let response;
  try {
    response = await fetch(url, { ...options, redirect: "error", signal: AbortSignal.timeout(8000) });
  } catch (_) { throw new BillingError(code); }
  if (!response.ok) throw new BillingError(code, response.status);
  try { return await response.json(); }
  catch (_) { throw new BillingError(code); }
}

async function account(config, header) {
  if (typeof header !== "string" || !/^Bearer [A-Za-z0-9._-]+$/.test(header) || header.length > 8192) {
    throw new BillingError("AUTH_REQUIRED", 401);
  }
  const user = await json(config.supabase + "/auth/v1/user", {
    headers: { apikey: config.env.SUPABASE_ANON_KEY, Authorization: header }
  }, "SESSION_UNAVAILABLE").catch(error => {
    if ([401, 403].includes(error.status)) throw new BillingError("AUTH_REQUIRED", 401);
    throw new BillingError("SESSION_UNAVAILABLE");
  });
  if (!UUID.test(user?.id || "")) throw new BillingError("AUTH_REQUIRED", 401);
  return user.id;
}

function rpc(config, name, body) {
  const key = config.env.SUPABASE_SERVICE_ROLE_KEY;
  return json(config.supabase + "/rest/v1/rpc/" + name, {
    method: "POST", headers: { apikey: key, Authorization: "Bearer " + key, "Content-Type": "application/json" },
    body: JSON.stringify(body)
  }, "BILLING_STORAGE_UNAVAILABLE").catch(() => { throw new BillingError("BILLING_STORAGE_UNAVAILABLE"); });
}

function providerRequest(config, path, body) {
  return json(config.provider.api + "/v3/" + path, {
    method: body ? "POST" : "GET", headers: {
      access_token: config.env.ASAAS_API_KEY, "Content-Type": "application/json", "User-Agent": "Papiragram"
    }, body: body && JSON.stringify(body)
  }, "ASAAS_UNAVAILABLE");
}

function input(req, bytes) {
  if (Number(req.headers?.["content-length"]) > bytes) throw new BillingError("INVALID_REQUEST", 413);
  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
    if (body && typeof body === "object" && !Array.isArray(body) && Buffer.byteLength(JSON.stringify(body)) <= bytes) return body;
  } catch (_) {}
  throw new BillingError("INVALID_REQUEST", 400);
}

function send(res, status, body) {
  res.setHeader("Cache-Control", "no-store");
  return res.status(status).json(body);
}

function failure(res, error) {
  const status = error instanceof BillingError ? error.status : 503;
  return send(res, status < 400 || status > 599 ? 503 : status, { code: error instanceof BillingError ? error.code : "BILLING_UNAVAILABLE" });
}

function returnLinks(config, order) {
  const url = new URL("/reels.html", config.app);
  url.searchParams.set("checkout", "return");
  url.searchParams.set("order", order);
  return { successUrl: url.href, cancelUrl: url.href, expiredUrl: url.href };
}

function checkoutPayload(config, order, cents, cycle, method, now = new Date()) {
  const monthly = cycle === "monthly";
  const pix = method === "pix";
  const dueDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(now);
  return {
    billingTypes: [pix ? "PIX" : "CREDIT_CARD"],
    chargeTypes: [monthly ? "RECURRENT" : pix ? "DETACHED" : "INSTALLMENT"],
    minutesToExpire: 30,
    externalReference: order,
    callback: returnLinks(config, order),
    items: [{ name: "Papiragram Pro " + (monthly ? "mensal" : "anual"), quantity: 1, value: cents / 100 }],
    ...(monthly ? { subscription: { cycle: "MONTHLY", nextDueDate: dueDate + " 00:00:00" } }
      : pix ? {} : { installment: { maxInstallmentCount: config.maxInstallments } })
  };
}

function checkoutLink(config, id, supplied) {
  if (!UUID.test(id || "")) throw new BillingError("INVALID_CHECKOUT");
  const link = supplied ? new URL(supplied) : new URL("/checkoutSession/show?id=" + id, config.provider.checkout);
  if (link.origin !== config.provider.checkout || link.username || link.password ||
    link.pathname !== "/checkoutSession/show" || link.searchParams.get("id") !== id) {
    throw new BillingError("INVALID_CHECKOUT");
  }
  return new URL("/checkoutSession/show?id=" + id, config.provider.checkout).href;
}

module.exports = { UUID, safeId, triggers, BillingError, settings, account, rpc, providerRequest,
  input, send, failure, checkoutPayload, checkoutLink };
