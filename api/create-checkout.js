"use strict";

const { UUID, triggers, BillingError, settings, account, rpc, providerRequest,
  input, send, failure, checkoutPayload, checkoutLink } = require("../server/papiragram-billing.js");

module.exports = async function createCheckout(req, res) {
  if (req.method !== "POST") return send(res, 405, { code: "METHOD_NOT_ALLOWED" });
  try {
    const config = settings();
    const { cycle, method, trigger, view } = input(req, 1024);
    if (!(cycle === "monthly" && method === "card" || cycle === "annual" && ["pix", "card"].includes(method)) ||
      !triggers.has(trigger) || (view != null && !UUID.test(view))) throw new BillingError("INVALID_REQUEST", 400);
    const user = await account(config, req.headers?.authorization);
    const reservation = await rpc(config, "reserve_papiragram_checkout", {
      p_user: user, p_environment: config.mode, p_cycle: cycle, p_method: method, p_trigger: trigger, p_view: view || null
    });
    if (reservation?.checkout_id) return send(res, 200, { url: checkoutLink(config, reservation.checkout_id) });
    if (reservation?.code) throw new BillingError(reservation.code, 409);
    if (!UUID.test(reservation?.order || "")) throw new BillingError("BILLING_STORAGE_UNAVAILABLE");

    const attach = (checkout, refused = false) => rpc(config, "attach_papiragram_checkout", {
      p_order: reservation.order, p_environment: config.mode, p_checkout: checkout, p_refused: refused
    });
    let checkout;
    try {
      checkout = await providerRequest(config, "checkouts",
        checkoutPayload(config, reservation.order, reservation.cents, cycle, method));
    } catch (error) {
      if ([400, 401, 403, 422].includes(error.status)) await attach(null, true);
      throw new BillingError("ASAAS_UNAVAILABLE");
    }
    const url = checkoutLink(config, checkout.id, checkout.link);
    if (!await attach(checkout.id)) throw new BillingError("BILLING_STORAGE_UNAVAILABLE");
    return send(res, 200, { url });
  } catch (error) { return failure(res, error); }
};
