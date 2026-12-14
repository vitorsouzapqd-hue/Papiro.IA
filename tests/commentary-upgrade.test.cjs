const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const test = require("node:test");
const { runInNewContext } = require("node:vm");
const contracts = require("../core/papiragram-contracts.js");
const { validateCard } = require("../factory/scripts/lib/domain-rules.cjs");

function makeQuestionCard(overrides = {}, payloadOverrides = {}) {
  const style = overrides.style || "fgv";
  const ce = style === "papiragram" || style === "cebraspe";
  const card = {
    card_type: "question",
    primary_node_id: "node-1",
    cluster_id: "atos",
    sub_angle: "convalidacao",
    concept_key: "convalidacao",
    style,
    difficulty: ce ? 1 : 2,
    trap_type: "troca_institutos",
    legal_refs: ["Art. 55 da Lei 9.784/99"],
    ...overrides,
    content_payload: {
      formato: ce ? "certo_errado" : "multipla_escolha",
      cognitive_tier: ce ? "memorizacao" : "atencao",
      enunciado: "Sobre a convalidação de atos administrativos, assinale a opção correta.",
      alternativas: ce
        ? [{ id: "C", texto: "Certo" }, { id: "E", texto: "Errado" }]
        : Array.from("ABCDE", id => ({ id, texto: "Alternativa " + id })),
      gabarito: ce ? "C" : "A",
      ponto_chave: "Só vícios sanáveis de forma ou competência não exclusiva admitem convalidação.",
      commentary: {
        verdict: "O ato com vício de **competência não exclusiva** pode ser convalidado pela Administração.",
        legal_anchor: "Conforme o art. 55 da Lei 9.784/99, a convalidação alcança defeitos sanáveis quando não houver lesão ao interesse público nem prejuízo a terceiros, operando efeitos retroativos.",
        trap_alert: "A banca costuma confundir vício de competência exclusiva com competência delegável.",
        ...(ce ? {} : {
          distractors_note: [
            "• **B:** erra ao incluir vício de finalidade, que é insanável.",
            "• **C:** erra ao exigir autorização judicial prévia para convalidar.",
            "• **D:** erra ao afirmar que o efeito da convalidação é apenas futuro.",
            "• **E:** erra ao permitir convalidação mesmo com prejuízo a terceiros."
          ].join("\n")
        })
      },
      ...payloadOverrides
    }
  };
  const angle = { ...card, fact_ids: ["f1"] };
  const facts = new Map([["f1", { legal_ref: "Art. 55 da Lei 9.784/99", is_divergent: false }]]);
  const dossier = { primary_node_id: "node-1", normative_conflicts: [] };
  const order = { discipline_id: "disc-1", discipline_name: "Direito Administrativo" };
  return validateCard(card, angle, facts, dossier, order);
}

test("domain-rules monta comentario sem ** duplo em verdict e separa blocos com \\n\\n", () => {
  const result = makeQuestionCard();
  const { comentario } = result.content_payload;
  assert.ok(!comentario.startsWith("****"), "Não deve envolver verdict inteiro em **");
  assert.match(comentario, /^O ato com vício de \*\*competência não exclusiva\*\*/);
  assert.equal(comentario.split("\n\n").length, 4);
  assert.ok(comentario.includes("• **B:**"));
  assert.ok(comentario.includes("• **E:**"));
});

test("domain-rules rejeita comentário curto, inchado, falta de ponto_chave e distrator sem refutação", () => {
  assert.throws(
    () => makeQuestionCard({ style: "cebraspe" }, {
      commentary: {
        verdict: "Curto demais.",
        legal_anchor: "Regra longa o suficiente para passar o piso mínimo de cento e dez caracteres sem qualquer problema técnico.",
        trap_alert: "A banca inverte o conceito para confundir o candidato na prova."
      }
    }),
    /verdict deve ter pelo menos 40 caracteres/
  );

  assert.throws(
    () => makeQuestionCard({ style: "cebraspe" }, { ponto_chave: "Curto." }),
    /ponto_chave/
  );

  assert.throws(
    () => makeQuestionCard({ style: "cebraspe" }, { ponto_chave: "A".repeat(131) }),
    /30 e 130 caracteres/
  );

  assert.throws(
    () => makeQuestionCard({ style: "cebraspe" }, { ponto_chave: "Regra com **negrito** não é permitida no macete." }),
    /texto simples, sem marcação \*\*/
  );

  for (const invalidTip of [
    "Regra com *italico* não é permitida no macete curto.",
    "Regra com _sublinhado_ não é permitida no macete curto.",
    "Regra com `codigo` inline não é permitida no macete."
  ]) {
    assert.throws(
      () => makeQuestionCard({ style: "cebraspe" }, { ponto_chave: invalidTip }),
      /texto simples, sem marcação \*\*/
    );
  }

  for (const validTechTip of [
    "Use SELECT * FROM usuarios apenas quando todas as colunas forem necessárias.",
    "Prefira identificadores em snake_case nas tabelas do banco relacional."
  ]) {
    const okCard = makeQuestionCard({ style: "cebraspe" }, { ponto_chave: validTechTip });
    assert.equal(okCard.content_payload.ponto_chave, validTechTip);
  }

  // Rejeita texto inchado acima do teto (C/E > 560 e ME > 960)
  assert.throws(
    () => makeQuestionCard({ style: "cebraspe" }, {
      commentary: {
        verdict: "O ato com vício de **competência não exclusiva** pode ser convalidado.",
        legal_anchor: "Regra jurídica detalhada sobre convalidação de atos administrativos. ".repeat(8).trim(),
        trap_alert: "A banca costuma confundir vício de competência exclusiva com competência delegável."
      }
    }),
    /fora da faixa/
  );

  assert.throws(
    () => makeQuestionCard({ style: "fgv" }, {
      commentary: {
        verdict: "O ato com vício de **competência não exclusiva** pode ser convalidado.",
        legal_anchor: "Conforme o art. 55 da Lei 9.784/99, a convalidação alcança defeitos sanáveis quando não houver lesão ao interesse público.",
        trap_alert: "A banca costuma confundir vício de competência exclusiva com competência delegável.",
        distractors_note: [
          "• **B:** " + "erra na finalidade e no objeto do ato administrativo praticado. ".repeat(4),
          "• **C:** " + "erra ao exigir decisão judicial prévia para convalidar o ato. ".repeat(4),
          "• **D:** " + "erra ao negar efeito retroativo à convalidação administrativa. ".repeat(4),
          "• **E:** " + "erra ao permitir convalidação mesmo com prejuízo a terceiros. ".repeat(4)
        ].join("\n")
      }
    }),
    /fora da faixa/
  );

  assert.throws(
    () => makeQuestionCard({ style: "fgv" }, {
      commentary: {
        verdict: "O ato com vício de **competência não exclusiva** pode ser convalidado.",
        legal_anchor: "Conforme o art. 55 da Lei 9.784/99, a convalidação alcança defeitos sanáveis quando não houver lesão ao interesse público nem prejuízo a terceiros.",
        trap_alert: "A banca costuma confundir vício de competência exclusiva com competência delegável.",
        distractors_note: "• **B:** erra na finalidade e no objeto do ato administrativo praticado.\n• **C:** erra ao exigir decisão judicial prévia para convalidar.\n• **D:** erra ao negar efeito retroativo à convalidação."
      }
    }),
    /faltando: E/
  );

  // Aceita formatos alternativos de citação e questão de 5 alternativas até 960 chars
  const accepted = makeQuestionCard({ style: "fcc" }, {
    commentary: {
      verdict: "O ato com vício de **competência não exclusiva** pode ser convalidado.",
      legal_anchor: "Conforme o art. 55 da Lei 9.784/99, a convalidação alcança defeitos sanáveis quando não houver lesão ao interesse público nem prejuízo a terceiros.",
      trap_alert: "A banca costuma confundir vício de competência exclusiva com competência delegável.",
      distractors_note: "B) erra na finalidade do ato praticado.\nC - erra ao exigir autorização judicial prévia.\nAlternativa D erra ao negar efeito retroativo.\nLetra E erra ao ignorar o prejuízo a terceiros."
    }
  });
  assert.ok(accepted.content_payload.comentario.length >= 430 && accepted.content_payload.comentario.length <= 960);

  const nearCeiling = makeQuestionCard({ style: "fgv" }, {
    commentary: {
      verdict: "O ato com vício de **competência não exclusiva** pode ser convalidado pela Administração pública.",
      legal_anchor: "Conforme o art. 55 da Lei 9.784/99, a convalidação alcança defeitos sanáveis de forma ou competência quando não houver lesão ao interesse público nem prejuízo a terceiros.",
      trap_alert: "A banca costuma confundir vício de competência exclusiva com competência delegável para induzir o candidato ao erro.",
      distractors_note: [
        "• **B:** erra ao incluir vício de finalidade e de motivo, que são sempre insanáveis na lei.",
        "• **C:** erra ao exigir autorização judicial prévia para que a autoridade convalide o ato.",
        "• **D:** erra ao afirmar que o efeito da convalidação é prospectivo e nunca retroativo.",
        "• **E:** erra ao permitir convalidação mesmo quando há lesão direta a terceiros de boa-fé."
      ].join("\n")
    }
  });
  assert.ok(nearCeiling.content_payload.comentario.length <= 960);
});

test("contracts preserva leitura de cards legados curtos enquanto studio-import bloqueia comentário < 80 chars", () => {
  const legacy = {
    id: "9917755d-974f-40bb-a85d-c357b214eaa4",
    card_type: "question",
    status: "aprovado",
    content_payload: {
      formato: "certo_errado",
      enunciado: "Assertiva legada.",
      alternativas: [{ id: "C", texto: "Certo" }, { id: "E", texto: "Errado" }],
      gabarito: "C",
      comentario: "Curto."
    }
  };
  const normalized = contracts.normalizeApprovedCard(legacy);
  assert.equal(normalized.content_payload.comentario, "Curto.");

  const controls = new Map();
  const makeNode = (tag = "div") => {
    const children = [];
    return {
      tag, textContent: "", children, value: "", disabled: false, events: {},
      append(...n) { children.push(...n); },
      replaceChildren(...n) { children.splice(0, children.length, ...n); },
      addEventListener(k, fn) { this.events[k] = fn; }
    };
  };
  const ui = {
    control(id) {
      if (!controls.has(id)) controls.set(id, makeNode());
      return controls.get(id);
    },
    el: (tag, text) => { const n = makeNode(tag); n.textContent = text || ""; return n; },
    button(label, click) { const b = makeNode("button"); b.textContent = label; b.events.click = click; return b; },
    notice(host, text) { host.replaceChildren(ui.el("p", text)); },
    number: String, toast() {}, types: { question: "Questão" }, refreshCatalog() {},
    client: { async importCards() {} }
  };
  const window = { Papiragram: {}, mhPapiragramContracts: contracts, crypto: { randomUUID: () => legacy.id } };
  runInNewContext(readFileSync(join(__dirname, "../core/papiragram-studio-import.js"), "utf8"), { window });
  window.Papiragram.studioImport.init(ui);

  controls.get("json-input").value = JSON.stringify([legacy]);
  controls.get("validate-btn").events.click();
  assert.equal(controls.get("save-batch-btn").disabled, true);
  assert.match(controls.get("import-report").children[1].children[0].textContent, /80 caracteres/);
});

test("studio-factory-form inclui legal_anchor entre verdict e trap_alert", () => {
  const window = { Papiragram: {}, mhPapiragramContracts: { COGNITIVE_TIERS: ["memorizacao", "atencao", "caso_concreto"] } };
  runInNewContext(readFileSync(join(__dirname, "../core/papiragram-studio-factory-form.js"), "utf8"), { window });
  const labels = [];
  const form = window.Papiragram.studioFactoryForm.createEditForm({
    card_type: "question",
    is_gold_example: false,
    content_payload: {
      formato: "certo_errado",
      cognitive_tier: "memorizacao",
      enunciado: "Enunciado",
      alternativas: [{ id: "C", texto: "Certo" }, { id: "E", texto: "Errado" }],
      gabarito: "C",
      ponto_chave: "Macete",
      commentary: { verdict: "V", legal_anchor: "L", trap_alert: "T" }
    }
  }, {
    el: (tag) => ({ tag, rows: 1, value: "" }),
    field: (label, input) => { labels.push(label); return { label, input }; },
    select: (_vals, val) => ({ value: val }),
    number: String
  });
  const vIdx = labels.indexOf("Veredito");
  const lIdx = labels.indexOf("Fundamento / Regra da matéria");
  const tIdx = labels.indexOf("Pegadinha");
  assert.ok(vIdx >= 0 && lIdx === vIdx + 1 && tIdx === lIdx + 1);
  form.fields[lIdx].input.value = "Regra da matéria atualizada";
  assert.deepEqual(JSON.parse(JSON.stringify(form.read().patch)), { commentary: { legal_anchor: "Regra da matéria atualizada" } });
});

test("parser KaTeX ignora moeda R$/US$ (simples e múltipla) e preserva fórmulas reais", () => {
  const single = makeQuestionCard({ style: "cebraspe" }, {
    enunciado: "O servidor exigiu R$ 5.000,00 para não autuar o estabelecimento."
  });
  const multi = makeQuestionCard({ style: "cebraspe" }, {
    enunciado: "O valor passou de R$ 5.000,00 para R$ 10.000,00 (equivalente a US$ 2.000,00).",
    commentary: {
      verdict: "A cobrança de **R$ 5.000,00** até **R$ 10.000,00** configura exigência ilícita.",
      legal_anchor: "Conforme o art. 316 do CP, exigir vantagem de R$ 5.000,00 ou R$ 10.000,00 consuma o delito formalmente, com fórmula de cálculo $x^2$ preservada.",
      trap_alert: "A banca tenta confundir concussão de R$ 5.000,00 com corrupção passiva."
    }
  });
  assert.ok(single.content_payload.enunciado.includes("R$ 5.000,00"));
  assert.ok(multi.content_payload.comentario.includes("$x^2$"));

  const createEl = (tag) => ({
    tag, tagName: tag.toUpperCase(), children: [], dataset: {}, className: "",
    classList: { add() {} },
    append(...n) { this.children.push(...n); }
  });
  const document = {
    createElement: createEl,
    createElementNS: (_ns, tag) => createEl(tag),
    createTextNode: (textContent) => ({ textContent })
  };
  const window = {};
  const ctx = { document, window, requestAnimationFrame() {} };
  runInNewContext(readFileSync(join(__dirname, "../core/brand.js"), "utf8"), ctx);
  runInNewContext(readFileSync(join(__dirname, "../core/papiragram-core.js"), "utf8"), ctx);

  const box = document.createElement("div");
  window.Papiragram.appendRichText(box, multi.content_payload.comentario);
  const mathNodes = [];
  const collectText = (node) => {
    if (!node) return "";
    if (node.dataset?.math) mathNodes.push(node.dataset.math);
    if (typeof node.textContent === "string" && !node.tag) return node.textContent;
    const inner = (node.children || []).map(collectText).join("");
    return inner || node.textContent || "";
  };
  const rendered = collectText(box);
  assert.deepEqual(mathNodes, ["x^2"]);
  assert.ok(rendered.includes("R$ 5.000,00"));
  assert.ok(rendered.includes("R$ 10.000,00"));
});
