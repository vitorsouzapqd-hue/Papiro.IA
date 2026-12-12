
const assert = require("node:assert/strict");
const test = require("node:test");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const pglite = process.env.PAPIRO_ACHIEVEMENTS_PGLITE;
const { randomUUID } = require("node:crypto");

test("migration de conquistas no Postgres local", { skip: !pglite }, async () => {
  const { PGlite } = require(pglite);
  const db = new PGlite();
  try {
    await db.exec(readFileSync(path.join(__dirname, "fixtures", "achievement-database.sql"), "utf8"));
    await db.exec("set check_function_bodies = true; alter table auth.users add column created_at timestamptz default now() - interval '10 days'");
    const oldAccount = randomUUID();
    const user = randomUUID();
    const other = randomUUID();
    const admin = randomUUID();
    for (const id of [oldAccount, user, other, admin]) await db.query("insert into auth.users (id) values ($1)", [id]);
    await db.query("insert into public.papiragram_profiles (user_id, is_pro, total_xp, weekly_xp, timezone) values ($1, true, 100, 22, 'UTC')", [oldAccount]);
    const insertCard = async (tier, board, type = "question") => {
      const id = randomUUID();
      await db.query("insert into public.feed_cards (id, card_type, status, difficulty_tier, content_payload) values ($1,$2,'aprovado',$3,$4)", [id, type, tier, {
        enunciado: "A lei é clara.", formato: "multipla_escolha", banca: board, alternativas: [{id:"a"},{id:"b"}], gabarito: "a"
      }]);
      return id;
    };
    const fcc = await insertCard("fcc_outras", "Padrão FCC");
    await db.query("insert into public.user_card_interactions (user_id,card_id,is_correct,answered_at,feed_source) values ($1,$2,true,now()- interval '2 days','for_you')", [oldAccount,fcc]);
    await db.exec(readFileSync(path.join(__dirname, "../supabase/migrations/20261212003500_papiragram_achievements.sql"), "utf8"));
    const one = async (sql, params) => (await db.query(sql,params)).rows[0]?.value;
    const fccAccount = randomUUID();
    await db.query("insert into auth.users(id) values ($1)", [fccAccount]);
    await db.query("insert into public.papiragram_profiles(user_id) values ($1)", [fccAccount]);
    await db.query("insert into papiragram_private.achievement_state(user_id, fcc) values ($1,65)", [fccAccount]);
    assert.equal((await one("select papiragram_private.achievement_credit($1,'answer','{\"fcc\":65}') value", [fccAccount])).achievement_xp, 150);
    const fccMigration = readFileSync(path.join(__dirname, "../supabase/migrations/20261212200504_papiragram_achievement_fcc_targets.sql"), "utf8");
    await db.exec(fccMigration);
    await db.exec(fccMigration);
    assert.equal(await one("select total_xp value from public.papiragram_profiles where user_id=$1", [fccAccount]), 735);
    assert.equal(await one("select count(*)::int value from papiragram_private.achievement_unlocks where user_id=$1", [fccAccount]), 7);
    const act = async id => {
      await db.exec("reset role");
      await db.query("select set_config('request.jwt.claim.sub', $1, false)",[id]);
      await db.exec("set role authenticated");
    };
    for (const id of [user, admin]) await db.query("insert into public.papiragram_profiles (user_id, is_pro, daily_goal,timezone,is_admin) values ($1,true,5,'UTC',$2)",[id,id===admin]);
    await act(other);
    await assert.rejects(db.query("insert into public.papiragram_profiles(user_id,is_admin) values ($1,true)", [other]), { code:"42501" });
    await assert.rejects(db.query("insert into public.papiragram_profiles(user_id,total_xp,weekly_xp) values ($1,99,99)", [other]), { code:"42501" });
    await db.query("insert into public.papiragram_profiles(user_id,display_name) values ($1,'Estudante')", [other]);
    await assert.rejects(db.exec("update public.papiragram_profiles set total_xp=999, is_admin=true"), { code:"42501" });
    await assert.rejects(db.exec("update public.papiragram_profiles set weekly_xp=999"), { code:"42501" });
    await db.exec("update public.papiragram_profiles set display_name='Estudante B', is_league_private=true");
    assert.equal((await one("select public.get_papiragram_achievements() value")).unlocks.length,0);
    await db.exec("reset role");
    assert.equal(await one("select papiragram_private.backfill_achievements(1) value"),1);
    assert.equal(await one("select papiragram_private.backfill_achievements(1) value"),0);
    await act(oldAccount);
    const historical = await one("select public.get_papiragram_achievements() value");
    assert.equal(historical.total_xp,100);
    assert.equal(historical.metrics.fcc,1);
    assert.deepEqual(historical.unlocks.map(({xp,historical})=>[xp,historical]), [[0,true]]);
    await db.exec("reset role");
    const hard = await insertCard("fgv", "VUNESP");
    const carousel = await insertCard("letra_lei",null,"carousel");
    const easy = await insertCard("letra_lei","Papiragram");
    const ambiguous = await insertCard("fcc_outras",null);
    const combo = [await insertCard("fgv","FGV"),await insertCard("cebraspe","CEBRASPE")];
    await act(user);
    const session = randomUUID();
    const run = (card, event, option, time, source="for_you", context={}) => one(
      "select public.submit_card_answer($1,$2,null,1800,$3,'UTC',$4,false,$5,$6) value",
      [card,source,option,event,time,{session,filter:session,mode:"mix",...context}]
    );
    const now = Date.now();
    const at = seconds => new Date(now+seconds*1000).toISOString();
    const event = randomUUID();
    const first = await run(hard,event,"a",at(-120));
    assert.equal(first.success,true);
    assert.equal(first.is_correct,true);
    assert.equal(first.achievement_xp,30);
    assert.equal(first.total_xp,40);
    assert.equal(first.weekly_xp,10);
    assert.equal(first.coins_awarded,2);
    assert.equal(first.achievement_metrics.fgv,0);
    assert.equal(first.achievement_metrics.n3,1);
    assert.deepEqual(first.new_achievements.map(x=>x.achievement_id),["cards_1","n3_1"]);
    const replay = await run(hard,event,"b",at(-120));
    assert.equal(replay.idempotent_replay,true);
    assert.equal(replay.total_xp,40);
    assert.deepEqual(replay.new_achievements,[]);
    const shareFact = { id: randomUUID(), type: "share", at: at(-116), session,
      subject: hard, method: "native", answer: event };
    const send = facts => one("select public.record_papiragram_achievement_events($1) value",[JSON.stringify(facts)]);
    const shared = await send([shareFact, shareFact]);
    assert.equal(shared.achievement_metrics.shared,1);
    assert.ok(shared.new_achievements.some(x=>x.achievement_id==="secret_share_n3"));
    assert.deepEqual((await send([shareFact])).new_achievements,[]);
    const wrong = await run(fcc,randomUUID(),"b",at(-100));
    assert.equal(wrong.is_correct,false);
    const recovery = await run(fcc,randomUUID(),"a",at(-96));
    assert.equal(recovery.achievement_metrics.recover,1);
    assert.equal(recovery.achievement_metrics.fcc,1);
    assert.deepEqual(recovery.new_achievements.map(x=>x.achievement_id),["recover_1"]);
    const repeated = await run(fcc,randomUUID(),"a",at(-92));
    assert.equal(repeated.achievement_metrics.correct,2);
    assert.equal(repeated.achievement_metrics.combo,1);
    const unlabeled = await run(ambiguous,randomUUID(),"a",at(-88));
    assert.equal(unlabeled.achievement_metrics.fcc,1);
    const share = await one("select public.record_papiragram_achievement_events($1) value",[
      JSON.stringify([{id:randomUUID(),type:"carousel",at:at(-83),session,subject:carousel}])
    ]);
    assert.equal(share.achievement_metrics.theory,1);
    const focused = await run(easy,randomUUID(),"a",at(-80));
    assert.ok(focused.new_achievements.some(x=>x.achievement_id==="secret_carousel_next"));
    const failId = randomUUID();
    await run(combo[0],failId,"b",at(-75));
    const save = await one("select public.set_papiragram_card_saved($1,true,$2) value",[combo[0],failId]);
    assert.deepEqual(save.new_achievements.map(x=>x.achievement_id).sort(),["secret_save_error","saved_1"].sort());
    await one("select public.set_papiragram_card_saved($1,false,null) value",[combo[0]]);
    const saveAgain = await one("select public.set_papiragram_card_saved($1,true,$2) value",[combo[0],failId]);
    assert.equal(saveAgain.achievement_metrics.saved,1);
    assert.deepEqual(saveAgain.new_achievements,[]);
    await assert.rejects(db.query("select public.resolve_papiragram_card_report($1,'corrigido')", [randomUUID()]), {code:"42501"});
    await assert.rejects(db.exec("select * from papiragram_private.achievement_unlocks"), {code:"42501"});
    await db.exec("reset role");
    const report = randomUUID();
    await db.query("insert into public.card_reports(id,card_id,reporter_key,user_id,reason,card_snapshot) values ($1,$2,'reporter',$3,'gabarito_errado','{}')",[report,hard,user]);
    await act(admin);
    assert.equal((await one("select public.resolve_papiragram_card_report($1,'corrigido') value",[report])).changed,true);
    assert.equal((await one("select public.resolve_papiragram_card_report($1,'corrigido') value",[report])).changed,false);
    await act(user);
    const final = await one("select public.get_papiragram_achievements() value");
    assert.equal(final.unlocks.find(x=>x.achievement_id==="secret_report").xp,120);
    await act(other);
    assert.equal((await one("select public.get_papiragram_achievements() value")).unlocks.length,0);

    await db.exec("reset role");
    const clock = (at, zone) => one("select to_char(papiragram_private.achievement_local($1,$2),'YYYY-MM-DD HH24:MI') value", [at, zone]);
    assert.equal(await clock("2026-12-12T03:30:00Z", "America/Manaus"),"2026-12-11 23:30");
    assert.equal(await clock("2026-12-12T03:30:00Z", "America/Sao_Paulo"),"2026-12-12 00:30");
    assert.equal(await clock("2026-12-12T03:30:00Z", "EST"),null);
    const daily = (date, time, target = 2, card = randomUUID()) => one(
      "select papiragram_private.achievement_daily($1,$2,$3,$4,$5,$6,null,null) value",
      [user, card, date + "T" + time + ":00Z", date, date + "T" + time + ":00", target]
    );
    const dailyCard = randomUUID();
    await daily("2026-12-10","05:00",2,dailyCard);
    assert.equal((await daily("2026-12-10","06:00",2,dailyCard)).early_goal,undefined);
    await daily("2026-12-05","05:00");
    assert.equal((await daily("2026-12-05","07:59",5)).early_goal,1);
    assert.equal((await daily("2026-12-06","23:29")).late_goal,undefined);
    const weekend = await daily("2026-12-06","23:30");
    assert.equal(weekend.late_goal,1);
    assert.equal(weekend.weekend,1);
    assert.equal((await daily("2026-12-06","00:01")).late_goal,1);
    await daily("2026-12-07","07:00");
    assert.equal((await daily("2026-12-07","08:00")).early_goal,0);
    await daily("2026-12-08","23:28");
    assert.equal((await daily("2026-12-08","23:29")).late_goal,0);
    for (const time of ["04:59","05:00","05:10","06:15","06:45","06:59","07:00"]) {
      const flags = await daily("2026-12-09",time,15);
      assert.equal(flags.early, Number(time >= "06:59"));
    }

    await act(other);
    const repeatedId = randomUUID();
    const responses = await Promise.all([
      run(combo[1], repeatedId, "a", at(-40)),
      run(combo[1], repeatedId, "a", at(-40))
    ]);
    assert.equal(responses.filter(response => response.idempotent_replay).length,1);
    assert.equal(responses[0].total_xp, responses[1].total_xp);

    await act(other);
    const previousOther = await one("select public.get_papiragram_achievements() value");
    await db.exec("reset role");
    const demoUser = randomUUID();
    const seed = readFileSync(path.join(__dirname, "../supabase/seeds/papiragram-demo-achievements.sql"), "utf8");
    await db.exec("alter table auth.users add column email text, add column raw_app_meta_data jsonb");
    await db.query("insert into auth.users (id, email, raw_app_meta_data) values ($1, 'teste@teste.com', '{}')", [demoUser]);
    await db.query("insert into public.papiragram_profiles (user_id) values ($1)", [demoUser]);
    await assert.rejects(db.exec(seed), /local_demo_seed/);
    await db.exec("set papiragram.local_demo_seed = 'on'");
    await assert.rejects(db.exec(seed), { code: "P0002" });
    await db.query("update auth.users set raw_app_meta_data = $1 where id = $2", [{ papiragram_demo_v1: true }, demoUser]);
    await db.exec(seed);
    await act(demoUser);
    const seeded = await one("select public.get_papiragram_achievements() value");
    const trails = ["shared_1", "saved_2", "fcc_3", "fgv_4", "combo_5", "correct_6", "cards_7"];
    for (const id of trails) {
      const metric = id.slice(0, -2);
      assert.equal(seeded.unlocks.filter(row => row.achievement_id.startsWith(metric + "_")).at(-1).achievement_id, id);
    }
    assert.deepEqual(seeded.unlocks.filter(row => row.achievement_id.startsWith("secret_"))
      .map(row => row.achievement_id).sort(), ["secret_cebraspe_run", "secret_chaos", "secret_double_goal",
        "secret_early", "secret_early_goal", "secret_filter_run", "secret_saved_review", "secret_weekend"]);
    await db.exec("reset role");
    await db.exec(seed);
    await act(demoUser);
    assert.deepEqual(await one("select public.get_papiragram_achievements() value"), seeded);
    await act(other);
    assert.deepEqual(await one("select public.get_papiragram_achievements() value"), previousOther);
    await db.exec("reset role");

    await db.exec(readFileSync(path.join(__dirname, "fixtures", "achievement-coverage.sql"), "utf8"));
    const coverage = await one("select public.get_papiragram_achievements() value");
    const catalog = require("../core/papiragram-achievements-catalog.js");
    assert.deepEqual(coverage.unlocks.map(row => row.achievement_id).sort(), catalog.entries.map(entry => entry.id).sort());
    assert.equal(coverage.total_xp, catalog.entries.reduce((total, entry) => total + entry.xp, 0));
    assert.ok(coverage.unlocks.every(row => !row.historical && row.xp === catalog.byId[row.achievement_id].xp));

    const rollbackUser = randomUUID();
    await db.query("insert into auth.users (id) values ($1)", [rollbackUser]);
    await db.query("insert into public.papiragram_profiles (user_id, timezone) values ($1,'UTC')", [rollbackUser]);
    await db.exec("create function public.test_fail_credit() returns trigger language plpgsql as $body$ begin raise exception 'test rollback'; end; $body$;" +
      "create trigger test_fail_credit before update of total_xp on public.papiragram_profiles " +
      "for each row when (new.total_xp >= 15) execute function public.test_fail_credit();");
    await act(rollbackUser);
    await assert.rejects(run(easy,randomUUID(),"a",at(-10)), /test rollback/);
    assert.equal((await one("select public.get_papiragram_achievements() value")).total_xp,0);
    assert.deepEqual((await one("select public.get_papiragram_achievements() value")).unlocks,[]);
    await db.exec("reset role");
    assert.equal(await one("select count(*)::int value from public.user_card_interactions where user_id=$1",[rollbackUser]),0);

  } finally { await db.close(); }
});
