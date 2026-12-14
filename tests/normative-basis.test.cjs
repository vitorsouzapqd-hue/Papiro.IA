const assert = require("node:assert/strict");
const fs = require("node:fs");
const { test } = require("node:test");
const vm = require("node:vm");
const contracts = require("../core/papiragram-contracts.js");
const { extractShareContent } = require("../core/papiragram-share.js");
const { validateCard } = require("../factory/scripts/lib/domain-rules.cjs");

const basis = {
  kind: "lei",
  ref: "Art. 23, parágrafo único, CP",
  excerpt: "O agente, em qualquer das hipóteses deste artigo, responderá pelo **excesso doloso ou culposo**."
};
const question = {
  formato: "certo_errado",
  enunciado: "Julgue a assertiva sobre o excesso nas excludentes de ilicitude.",
  alternativas: [{ id: "C", texto: "Certo" }, { id: "E", texto: "Errado" }],
  gabarito: "C",
  comentario: "O excesso é punível.",
  ponto_chave: "Atenção ao excesso doloso ou culposo nas excludentes."
};

function validateFactory(payload, { style = "cebraspe", difficulty = 1 } = {}) {
  const card = {
    card_type: "question", primary_node_id: "node", cluster_id: "excludentes", sub_angle: "excesso",
    concept_key: "excesso", style, difficulty, trap_type: "conceito_direto", legal_refs: [basis.ref],
    content_payload: {
      cognitive_tier: contracts.COGNITIVE_TIERS[difficulty - 1],
      ...payload,
      commentary: {
        verdict: "A assertiva está **correta** ao punir qualquer forma de excesso na excludente.",
        legal_anchor: "Pela regra do art. 23, parágrafo único, do Código Penal, o agente que ultrapassa os limites da excludente responde tanto pelo excesso doloso quanto pelo excesso culposo.",
        trap_alert: "A banca tenta limitar a punição apenas ao excesso doloso para induzir erro.",
        distractors_note: "• **B:** restringe a punição apenas ao excesso doloso na conduta.\n• **C:** afasta a responsabilidade culposa no excesso.\n• **D:** exige reincidência específica do agente.\n• **E:** isenta o agente de qualquer responsabilidade penal."
      }
    }
  };
  const angle = { ...card, fact_ids: ["fact"] };
  const facts = new Map([["fact", { legal_ref: basis.ref, is_divergent: false }]]);
  return validateCard(card, angle, facts, { primary_node_id: "node", normative_conflicts: [] },
    { discipline_id: "penal", discipline_name: "Direito Penal" });
}

test("questões legadas e lotes sem base normativa continuam válidos", () => {
  const normalize = payload => contracts.normalizePayload("question", payload);
  assert.equal(Object.hasOwn(normalize(question), "normative_basis"), false);
  assert.equal(normalize({ ...question, normative_basis: null }).normative_basis, null);
  assert.equal(Object.hasOwn(validateFactory(question).content_payload, "normative_basis"), false);
  assert.equal(validateFactory({ ...question, normative_basis: null }).content_payload.normative_basis, null);
});

test("a Fábrica conserva a base e o comentário completo em questões C/E e de múltipla escolha", () => {
  const excerpt = "O agente responderá pelo (**excesso doloso**), ou pelo **excesso culposo**; aplica-se a regra.";
  const normative_basis = { ...basis, excerpt };
  const binary = validateFactory({ ...question, normative_basis });
  assert.deepEqual(binary.content_payload.normative_basis, normative_basis);
  const multiple = validateFactory({
    ...question, normative_basis, formato: "multipla_escolha", gabarito: "A",
    alternativas: Array.from("ABCDE", id => ({ id, texto: "Alternativa " + id }))
  }, { style: "fgv", difficulty: 3 });
  assert.deepEqual(multiple.content_payload.normative_basis, normative_basis);
  assert.ok(multiple.content_payload.comentario.length > 520);
  assert.deepEqual(multiple.qa_flags, []);
});

test("a Fábrica rejeita base normativa com enum, limites, placeholders ou destaques inválidos", () => {
  const invalid = [
    { kind: "artigo" }, { ref: "a".repeat(91) }, { ref: " " }, { ref: "N/A" }, { ref: "não se aplica" },
    { excerpt: "" }, { excerpt: "..." }, { excerpt: "**não se aplica**" },
    { excerpt: "**termo decisivo**" }, { excerpt: basis.excerpt + "x".repeat(501 - basis.excerpt.length) },
    { excerpt: "O agente responde pelo **excesso doloso ou culposo." },
    { excerpt: "A regra tem**como** exceção os **casos previstos**." },
    { excerpt: "A regra exige **os fundamentos**de fato." },
    { excerpt: "A locução **de uma regra aplicável a toda hipótese** resolve a questão." }
  ];
  for (const fields of invalid) {
    assert.throws(() => validateFactory({ ...question, normative_basis: { ...basis, ...fields } }),
      /normative_basis/, JSON.stringify(fields));
  }
});

function loadRenderers() {
  const document = {
    createElement(tag) {
      return {
        tag, tagName: tag.toUpperCase(), children: [], listeners: {}, dataset: {}, attributes: {},
        classList: { add() {}, remove() {}, toggle() {} },
        append(...nodes) { this.children.push(...nodes); },
        replaceChildren(...nodes) { this.children = nodes; },
        setAttribute(name, value) { this.attributes[name] = value; },
        addEventListener(event, listener) { this.listeners[event] = listener; },
        scrollIntoView() {},
        set innerHTML(_) { assert.fail("O componente deve montar o trecho com nós de texto."); }
      };
    },
    createElementNS(_namespace, tag) { return this.createElement(tag); },
    createTextNode(textContent) { return { textContent }; }
  };
  const window = {};
  const context = vm.createContext({ document, window, requestAnimationFrame() {} });
  for (const file of ["brand", "papiragram-core", "papiragram-ui-kit", "papiragram-cards"]) {
    vm.runInContext(fs.readFileSync("core/" + file + ".js", "utf8"), context);
  }
  return window.Papiragram;
}

test("a transcrição mantém HTML como texto e só converte o destaque em elemento", () => {
  const { normativeBasisBlock: render } = loadRenderers();
  assert.equal(render(undefined), null);
  assert.equal(render(null), null);
  const html = '<img src=x onerror="alert(1)">';
  const block = render({ ...basis, ref: html, excerpt: html + " **termo decisivo** <script>alert(2)</script>" });
  const [heading, quote] = block.children;
  assert.equal(heading.children[1].textContent, html);
  assert.equal(quote.tag, "blockquote");
  assert.deepEqual(quote.children.map(node => node.tag), [undefined, "strong", undefined]);
  assert.deepEqual(quote.children.map(node => node.textContent),
    [html + " ", "termo decisivo", " <script>alert(2)</script>"]);
});

test("240 caracteres ficam visíveis e 241 usam expansão nativa com rótulo contextual", () => {
  const { normativeBasisBlock: render } = loadRenderers();
  const excerpt = basis.excerpt.padEnd(240, "x");
  assert.equal(render({ ...basis, excerpt }).tag, "div");
  const long = { ...basis, kind: "sumula", excerpt: excerpt + "." };
  const details = render(long);
  assert.equal(details.tag, "details");
  assert.equal(details.open, false);
  const summary = details.children[0];
  assert.equal(summary.tag, "summary");
  const toggle = summary.children.at(-1);
  assert.equal(toggle.textContent, "Ver texto da súmula");
  details.open = true;
  details.listeners.toggle();
  assert.equal(toggle.textContent, "Ocultar texto da súmula");
  assert.equal(render(long, { expanded: true }).open, true);
});

test("o card do Feed só mostra a base após responder, entre comentário e macete", () => {
  const { cards } = loadRenderers();
  const { renderCard } = cards.createCardRenderer({ getProfile: () => null, getFeedSource: () => "explore" });
  const item = { card: { id: "questao", card_type: "question", content_payload: { ...question, normative_basis: basis } } };
  function find(node, predicate) {
    if (predicate(node)) return node;
    for (const child of node.children ?? []) {
      const match = find(child, predicate);
      if (match) return match;
    }
  }

  const slide = renderCard(item);
  const feedback = find(slide, node => node.className === "ig-comment");
  const commentButton = find(slide, node => node.attributes?.["aria-label"] === "Ver explicação");
  commentButton.listeners.click();
  assert.equal(feedback.hidden, false);
  assert.ok(!find(slide, node => node.className === "ig-normative-basis"));

  Object.assign(item, { resolved: true, chosen: "E", correct: false });
  item.syncUI();
  assert.deepEqual(feedback.children.slice(0, 4).map(node => node.className),
    ["ig-comment__verdict", "ig-car-text", "ig-normative-basis", "ig-comment__tip"]);
  assert.equal(feedback.children[0].children[0].textContent, "Atenção · Gabarito: Certo");
});

test("os dados da imagem compartilhada independem do gabarito e da base normativa", () => {
  const extract = content_payload => extractShareContent({ card: { card_type: "question", content_payload } });
  assert.deepEqual(extract(question), extract({ ...question, gabarito: "E", normative_basis: basis }));
});
