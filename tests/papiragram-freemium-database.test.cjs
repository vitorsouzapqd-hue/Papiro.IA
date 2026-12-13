const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const pglite = process.env.PAPIRO_ACHIEVEMENTS_PGLITE;

const root = path.join(__dirname, "..");
const read = file => readFileSync(path.join(root, file), "utf8");
const migrations = [
  "20261212003500_papiragram_achievements.sql",
  "20261211020000_busca_modo_foco.sql",
  "20261211040000_papiragram_intercala_materias_feed.sql",
  "20261212233000_papiragram_access.sql",
  "20261212233100_papiragram_access_rpcs.sql",
  "20261212233200_papiragram_asaas.sql",
  "20261212233300_papiragram_first_card.sql",
  "20261212233400_papiragram_funnel.sql"
];
const fixtures = `
  alter table auth.users add column created_at timestamptz not null default now();
  alter table auth.users add column email_confirmed_at timestamptz;
  create table public.exam_templates (id uuid primary key, is_active boolean default true);
  create table public.exam_template_nodes (template_id uuid, node_id uuid, priority_order integer, editorial_tier text);
  create table public.user_active_nodes (user_id uuid, node_id uuid, template_id uuid, created_at timestamptz default now());
  create function public.update_onboarding_preferences(p_exam_template_id uuid, p_daily_goal smallint, p_tz text)
  returns jsonb language sql as $$
    update public.papiragram_profiles set active_exam_template_id = p_exam_template_id, daily_goal = p_daily_goal
    where user_id = auth.uid() returning '{"success":true}'::jsonb;
  $$;
  create function public.get_user_analytics_dashboard(p_days integer, p_tz text)
  returns jsonb language plpgsql security definer as $$
  declare v_user_id uuid := auth.uid(); v_profile record;
  begin
    select
    is_pro,
    timezone into v_profile from public.papiragram_profiles where user_id=v_user_id;
    return jsonb_build_object('is_pro',v_profile.is_pro);
  end;
  $$;
  alter table public.user_saved_cards enable row level security;
  create policy saved_self on public.user_saved_cards for select to authenticated using (user_id=auth.uid());
`;

test("freemium, vigência e funil no Postgres local", { skip: !pglite }, async () => {
  const { PGlite } = require(pglite);
  const db = new PGlite();
  const one = async (sql, params) => (await db.query(sql, params)).rows[0]?.value;
  const user = randomUUID();
  const legacy = randomUUID();
  const buyer = randomUUID();
  const role = async (name = "postgres", id = "") => {
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [id]);
    await db.exec("set role " + name);
  };
  const answer = (card, event = randomUUID(), option = "a", source = "for_you", context = {}) => one(
    "select public.submit_card_answer($1,$2,null,1800,$3,'UTC',$4,false,null,$5) value",
    [card, source, option, event, context]
  );
  const access = () => one("select public.get_papiragram_access() value");
  const save = (card, saved = true) => one("select public.set_papiragram_card_saved($1,$2,null) value",[card,saved]);
  const apply = (event) => one("select public.apply_papiragram_asaas_event('production',$1) value", [event]);
  try {
    await db.exec(read("tests/fixtures/achievement-database.sql"));
    await db.exec(fixtures);
    await db.query("insert into auth.users(id,created_at) values ($1,now()-interval '30 days')", [legacy]);
    await db.query("insert into public.papiragram_profiles(user_id,is_pro) values ($1,true)", [legacy]);
    await db.exec("set check_function_bodies = true");
    for (const name of migrations) await db.exec(read("supabase/migrations/" + name));

    await db.query("insert into auth.users(id,email_confirmed_at) values ($1,now()),($2,now())", [user,buyer]);
    await db.query("insert into public.papiragram_profiles(user_id) values ($1),($2)", [user,buyer]);
    const cards = [];
    for (let i = 0; i < 18; i++) {
      const id = randomUUID();
      await db.query("insert into public.feed_cards(id,card_type,status,difficulty_tier,content_payload) values ($1,'question','aprovado','letra_lei',$2)",
        [id,{ formato:"multipla_escolha",enunciado:"Questão", alternativas:[{id:"a"},{id:"b"}], gabarito:"a" }]);
      cards.push(id);
    }
    await role("anon");
    for (const sql of ["select public.get_papiragram_access()", "select public.get_for_you_queue()",
      "select public.search_focus_cards()", "select public.get_papiragram_first_card()"]) {
      await assert.rejects(db.exec(sql), {code:"42501"});
    }
    await role("authenticated", legacy);
    assert.equal((await access()).plan, "pro");
    assert.equal((await access()).onboarding_required, false);
    await role("authenticated", user);
    assert.equal((await access()).onboarding_required, true);
    assert.equal((await one("select public.complete_papiragram_onboarding(null,'{}',true,'UTC') value")).onboarding_required, false);
    await one("select public.complete_papiragram_onboarding(null,ARRAY['FCC'],false,'UTC')");
    await assert.rejects(db.exec("update public.papiragram_profiles set is_pro=true"), {code:"42501"});
    await assert.rejects(db.query("insert into public.user_saved_cards(user_id,card_id) values ($1,$2)",[user,cards[0]]), {code:"42501"});
    await assert.rejects(db.exec("select * from papiragram_private.v_funnel_daily"), {code:"42501"});
    await assert.rejects(db.exec("select public.apply_papiragram_asaas_event('production','{}')"), {code:"42501"});
    assert.equal(await one("select public.record_papiragram_funnel('checkout_completed',gen_random_uuid(),'{}') value"), false);

    await role();
    await db.exec("update papiragram_private.access_policy set enforce_freemium=true");
    await role("authenticated", user);
    assert.equal((await access()).remaining, 15);
    assert.equal((await one("select public.get_explore_feed('errors') value")).trigger, "virada_de_chave");
    assert.equal((await one("select public.get_explore_feed('saved') value")).trigger, "caderno_cirurgico");
    assert.equal((await one("select public.get_explore_feed('light_review') value")).success, true);
    assert.equal((await one("select public.get_focus_catalog_counts() value")).code, "PRO_REQUIRED");
    assert.equal((await answer(cards[0],randomUUID(),"bad")).code, "INVALID_OPTION");
    assert.equal((await answer(cards[0],randomUUID(),"a","weekend_challenge")).code, "INVALID_CHALLENGE");

    const event = randomUUID();
    const receipt = await answer(cards[0], event);
    assert.equal(receipt.daily_remaining, 14);
    for (const card of cards.slice(1, 14)) assert.equal((await answer(card)).success, true);
    const race = await Promise.all([answer(cards[14]), answer(cards[15])]);
    assert.equal(race.filter(result => result.success).length, 1);
    assert.equal(race.filter(result => result.code === "DAILY_LIMIT_REACHED").length, 1);
    assert.equal((await access()).remaining, 0);
    assert.equal((await access()).confirmed_cards, 3);

    for (const card of cards.slice(0, 9)) assert.equal((await save(card)).success, true);
    const saves = await Promise.all([save(cards[9]), save(cards[10])]);
    assert.equal(saves.filter(result => result.success).length, 1);
    assert.equal(saves.filter(result => result.code === "SAVED_LIMIT_REACHED").length, 1);
    assert.equal((await save(cards[0])).success, true);

    await role();
    await db.exec("update papiragram_private.daily_card_usage set usage_day=usage_day-1");
    await role("authenticated", user);
    assert.equal((await access()).remaining, 15);
    const replay = await answer(cards[0], event, "b", "explore");
    assert.deepEqual(replay, { ...receipt, idempotent_replay:true });
    assert.equal((await access()).remaining, 15);
    assert.equal((await one("select public.submit_card_answer($1,'for_you',true,1000,'a','UTC',gen_random_uuid()) value",[cards[16]])).success,true);
    await role("authenticated", buyer);
    assert.equal((await answer(cards[0],randomUUID(),"a","for_you",{challenge:receipt.interaction_id})).success,true);
    assert.equal((await access()).remaining,15);

    await role("authenticated", legacy);
    for (const card of cards.slice(0,11)) assert.equal((await save(card)).success, true);
    assert.equal((await answer(cards[0])).success, true);
    await role();
    await db.query("update papiragram_private.user_subscriptions set status='reversed' where user_id=$1",[legacy]);
    await role("authenticated", legacy);
    assert.equal((await access()).plan,"free");
    assert.equal((await one("select public.get_user_analytics_dashboard(30,'UTC') value")).is_pro,false);
    assert.equal((await access()).saved_count,11);
    assert.equal((await save(cards[12])).code,"SAVED_LIMIT_REACHED");
    assert.equal((await save(cards[0],false)).success,true);
    assert.equal((await access()).saved_count,10);

    await role("authenticated", buyer);
    const view = randomUUID();
    assert.equal(await one("select public.record_papiragram_funnel('paywall_viewed',$1,$2) value",[view,{trigger:"settings",view}]),true);
    await role("service_role");
    const reserve = () => one("select public.reserve_papiragram_checkout($1,'production','monthly','card','settings',$2) value",[buyer,view]);
    const { order, cents } = await reserve();
    assert.equal(cents,1990);
    assert.equal((await reserve()).code,"CHECKOUT_ALREADY_OPEN");
    const checkout = randomUUID();
    assert.equal(await one("select public.attach_papiragram_checkout($1,'production',$2,false) value",[order,checkout]),true);
    assert.equal((await reserve()).checkout_id,checkout);
    const at = new Date().toISOString();
    const due = new Intl.DateTimeFormat("sv-SE",{timeZone:"America/Sao_Paulo"}).format(new Date());
    const base = { at,due,reference:order,customer:"cus_1",subscription:"sub_1",charge:"pay_1",billing:"CREDIT_CARD",cents };
    assert.equal(await apply({ ...base,id:"evt_amount",kind:"paid",cents:2000 }),"mismatch");
    assert.equal(await apply({ ...base,id:"evt_paid",kind:"paid" }),"accepted");
    assert.equal(await apply({ ...base,id:"evt_paid",kind:"paid" }),"duplicate");
    assert.equal(await apply({ ...base,id:"evt_received",kind:"paid" }),"accepted");
    await role("authenticated", buyer);
    assert.equal((await access()).plan,"pro");
    assert.equal((await one("select public.get_papiragram_checkout_status($1) value",[order])).state,"paid");
    await role("authenticated", user);
    assert.equal(await one("select public.get_papiragram_checkout_status($1) value",[order]),null);
    await role("service_role");
    assert.equal(await apply({ ...base,id:"evt_late",kind:"late" }),"accepted");
    assert.equal(await apply({ ...base,id:"evt_canceled",kind:"subscription_canceled" }),"accepted");
    await role("authenticated", buyer);
    assert.equal((await access()).plan,"pro");
    await role("service_role");
    assert.equal(await apply({ ...base,id:"evt_refund",kind:"reversed" }),"accepted");
    assert.equal(await apply({ ...base,id:"evt_old_paid",kind:"paid" }),"accepted");
    await role("authenticated", buyer);
    assert.equal((await access()).plan,"free");
    await role();
    assert.equal(await one("select count(*)::int value from papiragram_private.analytics_events where event_name='onboarding_completed'"),1);
    assert.equal(await one("select count(*)::int value from papiragram_private.analytics_events where event_name='daily_limit_reached'"),1);
    assert.equal(await one("select count(*)::int value from papiragram_private.analytics_events where event_name='checkout_completed'"),1);
    assert.equal(Number(await one("select paid_accounts_7d value from papiragram_private.v_paywall_conversion_by_trigger where trigger='settings'")),1);

    await role("service_role");
    const annual = await one("select public.reserve_papiragram_checkout($1,'production','annual','pix','settings',null) value",[buyer]);
    const annualPayment = { at, due, reference:annual.order, charge:"pay_annual", customer:"cus_1",
      billing:"PIX", cents:19990 };
    assert.equal(await apply({ ...annualPayment,id:"evt_annual_paid",kind:"paid" }),"accepted");
    await role("authenticated", buyer);
    assert.equal((await access()).plan,"pro");
    await role("service_role");
    assert.equal(await apply({ ...base,id:"evt_refund_old_month_again",kind:"reversed" }),"accepted");
    await role("authenticated", buyer);
    assert.equal((await access()).plan,"pro");
    await role();
    assert.equal(await one("select count(*)::int value from papiragram_private.analytics_events where event_name='checkout_completed'"),2);
  } finally { await db.close(); }
});

test("Postgres nativo bloqueia a última resposta e o último salvo entre duas conexões",
  { skip: !process.env.PAPIRO_NATIVE_POSTGRES }, async () => {
    const work = process.env.PAPIRO_NATIVE_POSTGRES;
    const { pathToFileURL } = require("node:url");
    const entry = path.join(work,"node_modules","embedded-postgres","dist","index.js");
    const { default: EmbeddedPostgres } = await import(pathToFileURL(entry).href);
    const { Client } = require(path.join(work,"node_modules","pg"));
    const password = randomUUID();
    const port = Number(process.env.PAPIRO_NATIVE_POSTGRES_PORT || 15439);
    const pg = new EmbeddedPostgres({ databaseDir:path.join(work,"cluster-"+randomUUID()), user:"postgres",
      password, port, persistent:false, initdbFlags:["--no-sync","--locale=C"],
      postgresFlags:["-h","127.0.0.1","-c","fsync=off"], onLog:()=>{}, onError:()=>{} });
    const clients = [];
    try {
      await pg.initialise();
      await pg.start();
      for (let i=0; i<3; i++) {
        const client = new Client({ host:"127.0.0.1", port, database:"postgres", user:"postgres", password });
        await client.connect();
        clients.push(client);
      }
      const [owner,a,b] = clients;
      await owner.query(read("tests/fixtures/achievement-database.sql"));
      await owner.query(fixtures);
      await owner.query("set check_function_bodies=true");
      for (const name of migrations) await owner.query(read("supabase/migrations/"+name));
      const user = randomUUID();
      const cards = Array.from({length:16}, () => randomUUID());
      await owner.query("insert into auth.users(id) values ($1)",[user]);
      await owner.query("insert into public.papiragram_profiles(user_id) values ($1)",[user]);
      await owner.query("update papiragram_private.access_policy set enforce_freemium=true");
      await owner.query(`insert into public.feed_cards(id,card_type,status,content_payload)
        select id,'question','aprovado','{"formato":"multipla_escolha","alternativas":[{"id":"a"}],"gabarito":"a"}'
        from unnest($1::uuid[]) id`,[cards]);
      await owner.query(`insert into papiragram_private.daily_card_usage(user_id,usage_day,card_id)
        select $1,papiragram_private.sao_paulo_day(clock_timestamp()),id from unnest($2::uuid[]) id`,[user,cards.slice(0,14)]);
      await owner.query(`insert into public.user_saved_cards(user_id,card_id)
        select $1,id from unnest($2::uuid[]) id`,[user,cards.slice(0,9)]);
      for (const client of [a,b]) {
        await client.query("select set_config('request.jwt.claim.sub',$1,false)",[user]);
        await client.query("set role authenticated");
      }
      async function race(sql, code) {
        await a.query("begin");
        let locked = false;
        const first = await a.query(sql,[cards[14]]);
        const pending = b.query(sql,[cards[15]]);
        try {
          for (let i=0; i<50 && !locked; i++) {
            const activity = await owner.query("select wait_event_type from pg_stat_activity where pid=$1",[b.processID]);
            locked = activity.rows[0]?.wait_event_type === "Lock";
            if (!locked) await new Promise(resolve => setTimeout(resolve,20));
          }
        } finally { await a.query("commit"); }
        assert.equal((await pending).rows[0].value.code,code);
        assert.equal(first.rows[0].value.success,true);
        assert.equal(locked,true);
      }
      await race("select public.submit_card_answer($1,'for_you',true,1000,'a','UTC',gen_random_uuid()) value",
        "DAILY_LIMIT_REACHED");
      await race("select public.set_papiragram_card_saved($1,true,null) value","SAVED_LIMIT_REACHED");
    } finally {
      await Promise.all(clients.map(client => client.end()));
      await pg.stop().catch(() => {});
    }
  });
