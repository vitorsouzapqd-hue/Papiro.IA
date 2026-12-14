const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const test = require("node:test");
const { checkoutPayload, checkoutLink, settings, triggers } = require("../server/papiragram-billing.js");
const { normalize } = require("../api/payment-webhook.js");

const config = settings({
  PAPIRAGRAM_ASAAS_MODE:"sandbox",
  PAPIRAGRAM_APP_ORIGIN:"https://papiro.example",
  SUPABASE_URL:"https://database.example",
  SUPABASE_ANON_KEY:"public-test-key",
  SUPABASE_SERVICE_ROLE_KEY:"server-test-key",
  ASAAS_API_KEY:"asaas-test-key",
  ASAAS_WEBHOOK_TOKEN:"webhook-test-key",
  PAPIRAGRAM_ASAAS_MAX_INSTALLMENTS:"3"
});

test("checkout hospedado separa Pix, cartão parcelado e assinatura", () => {
  const id = randomUUID();
  const when = new Date("2026-12-13T01:45:00Z");
  const annualPix = checkoutPayload(config,id,19990,"annual","pix",when);
  const annualCard = checkoutPayload(config,id,19990,"annual","card",when);
  const monthly = checkoutPayload(config,id,1990,"monthly","card",when);
  assert.deepEqual(annualPix.chargeTypes,["DETACHED"]);
  assert.deepEqual(annualPix.billingTypes,["PIX"]);
  assert.deepEqual(annualCard.chargeTypes,["INSTALLMENT"]);
  assert.deepEqual(annualCard.installment,{maxInstallmentCount:3});
  assert.deepEqual(monthly.chargeTypes,["RECURRENT"]);
  assert.deepEqual(monthly.subscription,{cycle:"MONTHLY",nextDueDate:"2026-12-12 00:00:00"});
  assert.equal(monthly.items[0].value,19.9);
  assert.equal(annualPix.items[0].value,199.9);
  assert.equal(new URL(annualPix.callback.successUrl).searchParams.get("order"),id);
  assert.ok(checkoutLink(config,id).startsWith("https://sandbox.asaas.com/checkoutSession/show"));
  assert.throws(() => checkoutLink(config,id,"https://externo.example/checkoutSession/show?id="+id));
  assert.throws(() => settings({}),{code:"CHECKOUT_UNCONFIGURED"});
});

test("normalização conserva somente os campos usados para conciliar", async () => {
  const id = randomUUID();
  const checkout = randomUUID();
  const event = await normalize(config,{
    id:"evt_checkout&418",
    event:"CHECKOUT_PAID",
    dateCreated:"2026-12-12 19:45:00",
    checkout:{id:checkout,status:"PAID",customer:"cus_test",externalReference:id,
      items:[{quantity:1,value:199.90}],customerData:{cpfCnpj:"descartar",email:"descartar"}}
  });
  assert.deepEqual(event,{id:"evt_checkout&418",kind:"checkout_paid",at:"2026-12-12T22:45:00.000Z",
    reference:id,checkout,customer:"cus_test",cents:19990});
  const refund = await normalize(config,{
    id:"evt_refund",event:"PAYMENT_REFUNDED",dateCreated:"2026-12-13 10:00:00",
    payment:{id:"pay_test",originalDueDate:"2026-12-12",value:199.90,externalReference:id,
      customer:"cus_test",billingType:"PIX",creditCardToken:"descartar"}
  });
  assert.equal(refund.kind,"reversed");
  assert.equal(refund.due,"2026-12-12");
  assert.equal(refund.cents,19990);
  assert.equal("creditCardToken" in refund,false);
});

test("billing aceita os gatilhos de simulado e compartilhamento além dos gatilhos padrão", () => {
  for (const trigger of [
    "daily_limit", "filter", "virada_de_chave", "caderno_cirurgico",
    "settings", "simulado", "shared_mock_exam", "shared_mock_exam_result"
  ]) {
    assert.equal(triggers.has(trigger), true, "trigger ausente: " + trigger);
  }
});
