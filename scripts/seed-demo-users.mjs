import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import analytics from '../core/papiragram-analytics.js';

const { PROFICIENCY_CONFIG: config, classify } = analytics;
const dayMs = 86400000;
const template = '18b4829e-96a9-4544-8dd1-9e7032873e92';
const marker = 'papiragram_demo_v1';
const dailyGoal = 5;
const subjects = ['lingua-portuguesa', 'direito-constitucional', 'direito-administrativo', 'direito-penal', 'informatica', 'processo-civil'];
const offsets = [23, 21, 16, 15, 14, 13, 12, 11, 10, 9, 8, 5, 4, 3, 2, 1, 0];
const quotas = [9, 10, 12, 6, 8, 10, 9, 9, 11, 13, 15, 15, 16, 12, 14, 10, 16];
const assert = (ok, message) => { if (!ok) throw Error(message); };

function makePlan(groups, today, rotation = 0) {
  const [perito, dominado, consolidacao] = ['perito', 'dominado', 'consolidacao'].map(key => config.stages.find(stage => stage.key === key));
  const selected = [];
  const add = (label, count, qualifies, total, requiredDays, available, chooseWrong) => {
    for (let i = 0; i < count; i++) {
      const pool = groups[(selected.length + rotation) % groups.length];
      const topic = pool.find(t => !selected.some(s => s.topic.id === t.id) && qualifies(t));
      assert(topic, 'Catálogo insuficiente para ' + label + ' na matéria selecionada.');
      selected.push({ topic, label, total: typeof total === 'function' ? total(i) : total, requiredDays, available, chooseWrong: chooseWrong(i) });
    }
  };
  add('dominado', 1, t => t.cards.length * dominado.coverage / 100 <= dominado.attempts,
    dominado.attempts, [23, 21, 16], [23, 21, 16], () => false);
  add('perito', 1, t => t.cards.length * perito.coverage / 100 <= perito.attempts,
    perito.attempts, [23, 16, 11, 5, 0], offsets, () => false);
  add('dominado', 3, t => t.cards.length * dominado.coverage / 100 <= dominado.attempts,
    dominado.attempts, [5, 3, 1], offsets.slice(11), () => false);
  add('consolidacao', 8, () => true, consolidacao.attempts, [], offsets, () => false);
  add('descoberta', 14, () => true, i => 2 + i % 5, [], offsets, () => true);

  const days = new Map(offsets.map((day, i) => [day, { day, quota: quotas[i], events: [] }]));
  const schedule = (spec, day) => { days.get(day).events.push(spec); spec.assigned.push(day); };
  for (const spec of selected) {
    spec.assigned = [];
    for (const day of spec.requiredDays) schedule(spec, day);
  }
  for (const spec of selected) {
    while (spec.assigned.length < spec.total) {
      const options = spec.available.filter(day => days.get(day).events.length < 26);
      options.sort((a, b) => {
        const cost = day => days.get(day).events.length / days.get(day).quota +
          (spec.assigned.includes(day) && new Set(spec.assigned).size < 2 ? 1 : 0);
        return cost(a) - cost(b);
      });
      assert(options.length, 'Não foi possível distribuir as tentativas.');
      schedule(spec, options[0]);
    }
  }
  const localDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Manaus' }).format(today);
  const midnight = Date.parse(localDate + 'T00:00:00-04:00');
  const events = [];
  const visited = new Map();
  const errors = new Set();
  for (const { day, events: entries } of days.values()) {
    assert(entries.length >= 6 && entries.length <= 26, 'Volume diário fora do intervalo.');
    entries.sort((a,b) => a.topic.id.localeCompare(b.topic.id));
    entries.forEach((spec, i) => {
      const rows = visited.get(spec.topic.id) || [];
      const card = spec.topic.cards[rows.length % spec.topic.cards.length];
      const wrong = spec.chooseWrong && rows.length === spec.total - 1;
      if (wrong) errors.add(card.id);
      const windowMs = Math.min(20 * 3600000, day ? Infinity : today.getTime() - midnight);
      const elapsed = Math.floor(windowMs * (i + 1) / (entries.length + 1));
      const record = { day, card_id: card.id, node_id: spec.topic.id, is_correct: !wrong,
        selected_option: wrong ? card.wrong : card.answer, xp_earned: 0, feed_source: 'for_you',
        response_time_ms: 4200 + ((i * 7919 + day * 1031 + rotation * 1213) % 37000),
        answered_at: new Date(midnight - day * dayMs + elapsed).toISOString() };
      rows.push(record);
      visited.set(spec.topic.id, rows);
      events.push(record);
    });
  }
  assert(days.get(0).events.length >= 10, 'A meta de hoje não seria atingida.');
  const levels = { novo: groups.flat().length - selected.length };
  for (const spec of selected) {
    const rows = visited.get(spec.topic.id);
    const recent = rows.slice(-config.recentWindow);
    const metrics = { total_attempts: rows.length, distinct_days: new Set(rows.map(r => r.day)).size,
      span_days: rows[0].day - rows.at(-1).day, unique_coverage_pct: 100 * new Set(rows.map(r => r.card_id)).size / spec.topic.cards.length,
      recent_accuracy_pct: 100 * recent.filter(r => r.is_correct).length / recent.length };
    const actual = classify(metrics);
    assert(actual === spec.label, 'Proficiência inesperada: ' + spec.label + ' → ' + actual);
    levels[actual] = (levels[actual] || 0) + 1;
  }
  const correct = events.filter(row => row.is_correct);
  for (let i = 0; i < correct.length; i++) correct[i].xp_earned = Math.floor((i + 1) * 1500 / correct.length) - Math.floor(i * 1500 / correct.length);
  const saved = [...new Set(events.map(row => row.card_id))].filter(id => !errors.has(id)).slice(0, 14);
  assert(saved.length === 14 && errors.size === 14 && events.length >= 190 && events.length <= 240, 'Plano de estudo fora dos limites.');
  const weeklyXp = events.filter(row => row.day < 7).reduce((sum, row) => sum + row.xp_earned, 0);
  const todayCount = days.get(0).events.length;
  const game = analytics.buildGamificationData({
    profile: { total_xp: 1500, lifetime_questions_count: events.length, streak_count: 6 },
    snapshot: { summary: { best_streak: 9, cards_today: todayCount }, edital_overview: { proficiency_counts: levels } },
    dailyGoal, savedCount: saved.length, now: today
  });
  const achievements = game.achievements.filter(item => item.unlocked).map(item => item.id);
  assert(achievements.length === 5, 'Quantidade de conquistas inesperada.');
  return { events: events.map(({ day, ...row }) => row), saved, topics: selected.map(s => ({
    node_id: s.topic.id, discipline_id: s.topic.discipline, editorial_tier: s.requiredDays[0] === 23 ? 'P1' : 'P2'
  })), weeklyXp, todayCount, localDate, summary: { attempts: events.length, days: days.size, streak: 6, bestStreak: 9,
    saved: saved.length, unresolved: errors.size, reviews: 1, levels, xp: 1500, level: game.levelInfo.level, achievements } };
}

function fixture() {
  return subjects.map((_, s) => Array.from({ length: 8 }, (_, n) => ({
    id: s + '-' + n, discipline: String(s), cards: Array.from({ length: 9 }, (__, q) => ({
      id: s + '-' + n + '-' + q, answer: 'C', wrong: 'E'
    }))
  })));
}

function client() {
  const { SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key } = process.env;
  assert(url && key, 'Defina SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no ambiente.');
  const base = new URL(url);
  assert(base.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(base.hostname), 'Use HTTPS para enviar a credencial.');
  return async function request(path, { query = {}, method = 'GET', body, prefer } = {}) {
    const endpoint = new URL(path, base);
    endpoint.search = new URLSearchParams(query).toString();
    const headers = { apikey: key, Authorization: 'Bearer ' + key };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (prefer) headers.Prefer = prefer;
    const response = await fetch(endpoint, { method, headers, body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(30000) });
    assert(response.ok, method + ' ' + path + ' falhou (HTTP ' + response.status + '). Verifique permissões e configuração.');
    const text = await response.text();
    return text ? JSON.parse(text) : null;
  };
}

async function catalog(request) {
  const tree = await request('/rest/v1/taxonomy_nodes', { query: { level: 'eq.1', is_active: 'eq.true',
    slug: 'in.(' + subjects.join(',') + ')', select: 'id,slug' } });
  return Promise.all(subjects.map(async slug => {
    const discipline = tree.find(row => row.slug === slug)?.id;
    assert(discipline, 'Matéria ausente: ' + slug);
    const items = new Map();
    for (let offset = 0; ; offset += 200) {
      const cards = await request('/rest/v1/feed_cards', { query: { discipline_id: 'eq.' + discipline,
        card_type: 'eq.question', status: 'eq.aprovado', select: 'id,primary_node_id,content_payload', order: 'id.asc', limit: 200, offset } });
      for (const row of cards) {
        const p = row.content_payload;
        const answer = p?.gabarito;
        const wrong = p?.alternativas?.find(a => a.id !== answer)?.id;
        const id = row.primary_node_id;
        if (!id) continue;
        if (!items.has(id)) items.set(id, { id, discipline, cards: [], invalid: false });
        const topic = items.get(id);
        if (!answer || !wrong || !p.alternativas.some(a => a.id === answer)) topic.invalid = true;
        else topic.cards.push({ id: row.id, answer, wrong });
      }
      if (cards.length < 200) break;
    }
    const active = await request('/rest/v1/taxonomy_nodes', { query: { parent_id: 'eq.' + discipline,
      level: 'eq.2', is_active: 'eq.true', select: 'id', limit: 1000 } });
    const ids = new Set(active.map(row => row.id));
    return [...items.values()].filter(t => ids.has(t.id) && !t.invalid && t.cards.length >= 4)
      .sort((a,b) => a.cards.length - b.cards.length || a.id.localeCompare(b.id));
  }));
}

const studyTables = ['user_card_interactions', 'user_daily_stats', 'user_node_fsrs', 'user_active_nodes',
  'user_error_notebook', 'user_saved_cards', 'user_daily_quests', 'user_state'];
const rest = (request, table, options) => request('/rest/v1/' + table, options);

async function listTargetUsers(request, emails) {
  const targets = new Map();
  for (let page = 1; ; page++) {
    const { users } = await request('/auth/v1/admin/users', { query: { page, per_page: 100 } });
    for (const user of users) {
      const email = user.email?.toLowerCase();
      if (emails.includes(email)) targets.set(email, user);
    }
    if (users.length < 100 || targets.size === emails.length) return targets;
  }
}

async function configureTemplate(request, groups, plans) {
  const title = 'Papiragram · Ciclo de Demonstração';
  const existing = await rest(request, 'exam_templates', { query: { id: 'eq.' + template, select: 'title' } });
  assert(!existing.length || existing[0].title === title, 'Identificador do edital de demonstração em uso.');
  if (!existing.length) {
    await rest(request, 'exam_templates', { method: 'POST', body: {
      id: template, title, category: 'carreira', is_active: true,
      description: 'Ciclo com questões reais para contas de demonstração.'
    } });
  }
  const nodes = new Map();
  for (const topic of groups.flat()) nodes.set(topic.id, { node_id: topic.id, editorial_tier: 'P2' });
  const previous = await rest(request, 'exam_template_nodes', { query: { template_id: 'eq.' + template, editorial_tier: 'eq.P1', select: 'node_id' } });
  for (const row of previous) nodes.set(row.node_id, { ...row, editorial_tier: 'P1' });
  for (const plan of plans) for (const topic of plan.topics) {
    if (!nodes.has(topic.node_id) || topic.editorial_tier === 'P1') nodes.set(topic.node_id, topic);
  }
  await rest(request, 'exam_template_nodes', { method: 'POST', query: { on_conflict: 'template_id,node_id' },
    prefer: 'resolution=merge-duplicates,return=minimal', body: [...nodes.values()].map((row, i) => ({
      template_id: template, node_id: row.node_id, editorial_tier: row.editorial_tier, priority_order: i + 1
    })) });
}

async function populate(request, user, plan, email, password) {
  const userId = user.id;
  const query = { user_id: 'eq.' + userId };
  const profile = await rest(request, 'papiragram_profiles', { query: { ...query, select: 'is_admin' } });
  assert(!profile[0]?.is_admin, 'Conta administrativa. Nenhum reset é permitido.');
  await request('/auth/v1/admin/users/' + userId, { method: 'PUT', body: { password, email_confirm: true } });
  for (const table of studyTables) await rest(request, table, { query, method: 'DELETE' });

  const start = { user_id: userId, display_name: 'Demonstração · ' + email.split('@')[0],
    timezone: 'America/Manaus', active_exam_template_id: template, is_pro: true, streak_count: 0,
    lifetime_questions_count: 0, total_xp: 0, weekly_xp: 0, daily_questions_count: 0, daily_goal: dailyGoal,
    last_activity_date: null, last_goal_completed_date: null, current_combo: 0, current_combo_count: 0 };
  await rest(request, 'papiragram_profiles', { method: 'POST', query: { on_conflict: 'user_id' },
    prefer: 'resolution=merge-duplicates,return=minimal', body: start });
  await rest(request, 'user_active_nodes', { method: 'POST', body: plan.topics.map(({ node_id, discipline_id }) => ({
    user_id: userId, template_id: template, node_id, discipline_id
  })) });
  for (const row of plan.events) {
    await rest(request, 'user_card_interactions', { method: 'POST', body: { user_id: userId, ...row } });
  }
  await rest(request, 'user_saved_cards', { method: 'POST', body: plan.saved.map(card_id => ({ user_id: userId, card_id })) });
  await rest(request, 'papiragram_profiles', { query, method: 'PATCH', body: {
    total_xp: plan.summary.xp, weekly_xp: plan.weeklyXp, lifetime_questions_count: plan.events.length,
    daily_questions_count: plan.todayCount, streak_count: plan.summary.streak,
    last_activity_date: plan.localDate, last_goal_completed_date: plan.localDate
  } });
  const [attempts, days, errors, final] = await Promise.all([
    rest(request, 'user_card_interactions', { query: { ...query, select: 'id', limit: 241 } }),
    rest(request, 'user_daily_stats', { query: { ...query, select: 'stat_date', limit: 25 } }),
    rest(request, 'user_error_notebook', { query: { ...query, select: 'card_id', resolved_at: 'is.null' } }),
    rest(request, 'papiragram_profiles', { query: { ...query, select: 'is_pro,total_xp,streak_count' } })
  ]);
  assert(attempts.length === plan.events.length && days.length === plan.summary.days && errors.length === plan.summary.unresolved &&
    final[0]?.is_pro && final[0].total_xp === 1500 && final[0].streak_count === 6, 'Conferência do histórico falhou.');
}

async function main() {
  const { values } = parseArgs({ options: { email: { type: 'string', multiple: true }, password: { type: 'string' },
    'dry-run': { type: 'boolean' }, fixture: { type: 'boolean' }, 'catalog-stdin': { type: 'boolean' } } });
  const emails = (values.email || ['teste@teste.com']).map(email => email.trim().toLowerCase());
  assert(emails.length <= 3 && new Set(emails).size === emails.length &&
    emails.every(email => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)), 'Informe de um a três e-mails válidos e distintos.');
  const dry = values['dry-run'];
  assert((!values.fixture && !values['catalog-stdin']) || dry, 'Fixtures e catálogo por stdin servem apenas para dry-run.');
  const password = values.password || process.env.DEMO_PASSWORD;
  if (!dry) assert(password && password.length >= 6, 'Defina DEMO_PASSWORD ou --password com pelo menos 6 caracteres. A senha informada precisa atender à política do Supabase Auth.');
  const request = values.fixture || values['catalog-stdin'] ? null : client();
  const groups = values.fixture ? fixture() : values['catalog-stdin'] ? JSON.parse(readFileSync(0, 'utf8')) : await catalog(request);
  const today = new Date();
  const plans = emails.map((_, index) => makePlan(groups, today, index));
  if (dry) {
    console.log(JSON.stringify({ mode: values.fixture ? 'dry-run-fixture' : 'dry-run', accounts: emails.length, plans: plans.map(p => p.summary) }, null, 2));
    return;
  }
  const users = await listTargetUsers(request, emails);
  for (const user of users.values()) assert(user.app_metadata?.[marker] === true, 'Existe uma conta sem a marca administrada de demonstração. Nenhum reset foi executado.');
  const targets = [];
  for (const email of emails) {
    const existing = users.get(email);
    const created = existing || await request('/auth/v1/admin/users', { method: 'POST', body: {
      email, password, email_confirm: true, app_metadata: { [marker]: true }
    } });
    targets.push(created.user || created);
  }
  await configureTemplate(request, groups, plans);
  for (const [index, user] of targets.entries()) {
    assert(user.id, 'Resposta de criação sem identificador.');
    await populate(request, user, plans[index], emails[index], password);
    console.log(emails[index] + ': histórico verificado.');
  }
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
