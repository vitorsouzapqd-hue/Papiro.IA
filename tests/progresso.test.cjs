const assert = require("node:assert/strict");
const test = require("node:test");
const { groupByDiscipline, filterTopics, summarize } = require("../core/papiragram-progresso.js");

test("Progresso lista a taxonomia ativa na ordem canônica mesmo com proficiência parcial", () => {
  const nodes = [
    { id: "logic", name: "Raciocínio Lógico", level: 1, sort_order: 1 },
    { id: "probability", parent_id: "logic", name: "Probabilidade", level: 2, sort_order: 18 },
    { id: "propositions", parent_id: "logic", name: "Lógica proposicional", level: 2, sort_order: 14 },
    { id: "truth-table", parent_id: "propositions", name: "Tabela-verdade", level: 3, sort_order: 1 },
    { id: "sets", parent_id: "logic", name: "Conjuntos numéricos", level: 2, sort_order: 1 },
    { id: "old", parent_id: "logic", name: "Assunto arquivado", level: 2, sort_order: 2, is_active: false },
    { id: "math", name: "Matemática", level: 1, sort_order: 2 },
    { id: "fractions", parent_id: "math", name: "Frações", level: 2, sort_order: 1 }
  ];
  const snapshot = [{ id: "logic", topics: [
    { node_id: "old", proficiency_level: "dominado" },
    { node_id: "propositions", title: "Nome antigo", proficiency_level: "descoberta", total_attempts: 5, accuracy_pct: 40 }
  ] }];
  const [logic, math] = groupByDiscipline(nodes, snapshot, null);

  assert.deepEqual(logic.topics.map(topic => topic.node_id), ["sets", "propositions", "truth-table", "probability"]);
  assert.deepEqual(math.topics.map(topic => topic.proficiency_level), ["novo"]);
  assert.equal(logic.topics[1].title, "Lógica proposicional");
  assert.deepEqual(filterTopics(logic.topics, "started").map(topic => topic.node_id), ["propositions"]);
  const summary = summarize(logic.topics);
  assert.equal(summary.counts.novo, 3);
  assert.equal(summary.totalAttempts, 5);
  assert.equal(summary.precisionPct, 40);
  assert.deepEqual(groupByDiscipline(nodes, snapshot, ["math"]).map(group => group.id), ["math"]);
});
