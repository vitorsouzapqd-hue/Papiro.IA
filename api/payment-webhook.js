"use strict";

const { timingSafeEqual, createHash } = require("node:crypto");
const { UUID, safeId, BillingError, settings, rpc, providerRequest, input, send, failure } = require("../server/papiragram-billing.js");

const kinds = new Map([
  ["CHECKOUT_CREATED", "checkout_created"], ["CHECKOUT_PAID", "checkout_paid"],
  ["CHECKOUT_CANCELED", "checkout_canceled"], ["CHECKOUT_EXPIRED", "checkout_expired"],
  ["SUBSCRIPTION_CREATED", "subscription_created"], ["SUBSCRIPTION_DELETED", "subscription_canceled"],
  ["SUBSCRIPTION_INACTIVATED", "subscription_canceled"],
  ["PAYMENT_CONFIRMED", "paid"], ["PAYMENT_RECEIVED", "paid"], ["PAYMENT_OVERDUE", "late"],
  ["PAYMENT_REFUNDED", "reversed"], ["PAYMENT_PARTIALLY_REFUNDED", "reversed"],
  ["PAYMENT_CHARGEBACK_REQUESTED", "disputed"], ["PAYMENT_CHARGEBACK_DISPUTE", "disputed"]
]);
const hash = value => createHash("sha256").update(value).digest();
const cents = value => typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.round(value * 100) : null;
const reference = value => typeof value === "string" && UUID.test(value) ? value.toLowerCase() : null;

function eventTime(value) {
  const text = typeof value === "string" ? value : "";
  const local = /^\d{4}-\d\d-\d\d[ T]\d\d:\d\d:\d\d$/.test(text);
  if (!local && !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:?\d\d)$/.test(text)) return null;
  const time = Date.parse(local ? text.replace(" ", "T") + "-03:00" : text);
  return Number.isFinite(time) ? new Date(time).toISOString() : null;
}

async function normalize(config, body) {
  const kind = kinds.get(body.event);
  if (!kind) return null;
  const event = { id: safeId(body.id), kind, at: eventTime(body.dateCreated) };
  if (!event.id || !event.at) throw new BillingError("INVALID_EVENT", 400);
  if (kind.startsWith("checkout_")) {
    const c = body.checkout;
    if (!safeId(c?.id) || !reference(c?.externalReference)) return null;
    Object.assign(event, { reference: reference(c.externalReference), checkout: safeId(c.id),
      customer: safeId(c.customer), cents: Array.isArray(c.items) && c.items.length === 1 &&
        c.items[0].quantity === 1 ? cents(c.items[0].value) : null });
    if (kind === "checkout_paid" && (c.status !== "PAID" || !event.cents)) throw new BillingError("INVALID_EVENT", 400);
    return event;
  }
  if (kind.startsWith("subscription_")) {
    const s = body.subscription;
    if (!safeId(s?.id) || (kind === "subscription_created" && (!reference(s.externalReference) ||
      s.cycle !== "MONTHLY" || cents(s.value) !== 1990))) return null;
    return { ...event, reference: reference(s.externalReference), subscription: safeId(s.id),
      customer: safeId(s.customer), cents: cents(s.value) };
  }
  const p = body.payment;
  const charge = safeId(p?.id);
  if (!charge) throw new BillingError("INVALID_EVENT", 400);
  const subscription = safeId(p.subscription);
  const installment = safeId(p.installment);
  const checkout = safeId(p.checkoutSession) || safeId(p.checkout);
  let order = reference(p.externalReference);
  let amount = cents(p.originalValue) || cents(p.value);
  if (subscription && !order) {
    const detail = await providerRequest(config, "subscriptions/" + subscription).catch(error => {
      if (error.status === 404 && (kind === "reversed" || kind === "disputed")) return null;
      throw new BillingError("ASAAS_RECONCILIATION_UNAVAILABLE");
    });
    order = reference(detail?.externalReference);
  }
  if (installment) {
    const group = await providerRequest(config, "installments/" + installment + "/payments?limit=25");
    const payments = group?.data;
    if (!Array.isArray(payments) || group.hasMore || payments.length < 2 ||
      !payments.some(payment => payment.id === charge) ||
      payments.some(payment => payment.installment !== installment || payment.customer !== p.customer)) {
      throw new BillingError("ASAAS_RECONCILIATION_REQUIRED");
    }
    const values = payments.map(payment => cents(payment.originalValue) || cents(payment.value));
    amount = values.every(Boolean) ? values.reduce((sum, value) => sum + value, 0) : null;
    const references = [...new Set(payments.map(payment => reference(payment.externalReference)).filter(Boolean))];
    if (references.length > 1 || (order && references.length && references[0] !== order)) {
      throw new BillingError("ASAAS_RECONCILIATION_REQUIRED");
    }
    order ||= references[0] || null;
  }
  const due = p.originalDueDate || p.dueDate;
  if (typeof due !== "string" || !/^\d{4}-\d\d-\d\d$/.test(due)) throw new BillingError("INVALID_EVENT", 400);
  return { ...event, reference: order, checkout, charge, subscription, installment,
    billing: p.billingType === "PIX" ? "PIX" : p.billingType === "CREDIT_CARD" ? "CREDIT_CARD" : null,
    customer: safeId(p.customer), due, cents: amount };
}

module.exports = async function paymentWebhook(req, res) {
  if (req.method !== "POST") return send(res, 405, { code: "METHOD_NOT_ALLOWED" });
  try {
    const config = settings();
    const token = req.headers?.["asaas-access-token"];
    if (typeof token !== "string" || token.length > 512 || !timingSafeEqual(hash(token), hash(config.env.ASAAS_WEBHOOK_TOKEN))) {
      throw new BillingError("INVALID_WEBHOOK_TOKEN", 401);
    }
    const event = await normalize(config, input(req, 96 * 1024));
    if (!event) return send(res, 200, { received: true });
    const state = await rpc(config, "apply_papiragram_asaas_event", { p_environment: config.mode, p_event: event });
    const appearsRelated = event.reference || event.checkout ||
      ([1990,19990].includes(event.cents) && event.customer && ["PIX","CREDIT_CARD"].includes(event.billing));
    if (state === "mismatch" || (state === "unmatched" && appearsRelated)) {
      throw new BillingError("ASAAS_RECONCILIATION_REQUIRED");
    }
    return send(res, 200, { received: true });
  } catch (error) { return failure(res, error); }
};
module.exports.normalize = normalize;
