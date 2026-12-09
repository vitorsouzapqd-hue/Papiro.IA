(function () {
  "use strict";

  const app = document.getElementById("pg-leagues");
  if (!app) return;
  const api = window.mhPapiragramApi;
  const { element, button, httpsUrl } = window.mhPapiragramUi;
  const picker = app.querySelector("#pg-league-picker");
  const ranking = app.querySelector("#pg-league-ranking");
  const status = app.querySelector("#pg-league-status");
  const challenge = app.querySelector("#pg-weekend-challenge");
  const format = value => Number(value ?? 0).toLocaleString("pt-BR");
  const PAGE = 25;
  let profile;
  let selection = 0;
  let tournament;

  function isWeekendOpen(now = new Date(), timeZone) {
    const date = new Intl.DateTimeFormat("en-US", {
      weekday: "short", hour: "numeric", hourCycle: "h23", timeZone: timeZone || undefined
    }).formatToParts(now);
    const day = date.find(part => part.type === "weekday").value;
    const hour = Number(date.find(part => part.type === "hour").value);
    return day === "Sat" || (day === "Fri" && hour >= 18) || (day === "Sun" && hour < 22);
  }

  function rankingRow(member, position) {
    const row = element("li", null, "pg-league-row");
    row.value = position;
    const privateMember = member.is_private && member.user_id !== profile.user_id;
    const avatar = privateMember ? null : httpsUrl(member.avatar_url);
    const portrait = element("span", null, "pg-league-avatar");
    if (!privateMember && member.equipped_frame) {
      portrait.classList.add("is-framed");
      portrait.title = member.equipped_frame === "frame_gold" ? "Moldura dourada" : member.equipped_frame;
    }
    if (avatar) {
      const photo = element("img");
      photo.src = avatar.href;
      photo.alt = "";
      photo.referrerPolicy = "no-referrer";
      portrait.append(photo);
    } else {
      portrait.setAttribute("aria-hidden", "true");
      portrait.textContent = privateMember ? "?" : (member.display_name?.trim()[0] || "P").toUpperCase();
    }
    const user = element("div");
    user.append(element("strong", privateMember ? "Participante privado" : (member.display_name || "Concurseiro")));
    if (!privateMember) {
      const titles = { title_concurseiro_raiz: "Concurseiro Raiz", title_terror_banca: "Terror da Banca" };
      const title = Object.hasOwn(titles, member.equipped_title) ? titles[member.equipped_title] : member.equipped_title;
      for (const label of [title, member.equipped_badge]) {
        if (label) user.append(element("small", label));
      }
    }
    row.append(portrait, user, element("strong", format(member.weekly_xp) + " XP"));
    return row;
  }

  async function loadRanking(leagueId, offset = 0, token = ++selection) {
    if (!leagueId) return;
    if (offset === 0) ranking.replaceChildren();
    status.textContent = "Buscando ranking…";
    try {
      const rows = await api.listLeagueLeaderboard({ leagueId, limit: PAGE, offset });
      if (token !== selection) return;
      status.textContent = "";
      const old = ranking.querySelector("button");
      if (old) old.remove();
      let list = ranking.querySelector("ol");
      if (!list) {
        list = element("ol", null, "pg-league-ranking");
        ranking.append(list);
      }
      rows.forEach((row, index) => list.append(rankingRow(row, offset + index + 1)));
      if (rows.length === PAGE) ranking.append(button("Mostrar mais participantes", event => {
        event.currentTarget.disabled = true;
        loadRanking(leagueId, offset + PAGE, token);
      }));
      if (offset === 0 && !rows.length) status.textContent = "Essa liga ainda está sem participantes no ranking.";
    } catch (error) {
      if (token !== selection) return;
      status.textContent = "O ranking não carregou. Tenta de novo.";
      ranking.querySelector("button")?.remove();
      ranking.append(button("Recarregar ranking", event => {
        event.currentTarget.disabled = true;
        loadRanking(leagueId, offset, token);
      }));
    }
  }

  function showChallenge() {
    const open = isWeekendOpen(new Date(), profile.timezone);
    challenge.replaceChildren(element("h2", "Desafio de fim de semana"));
    if (!open) return challenge.append(element("p", "De sexta às 18h até domingo às 22h, no fuso do seu perfil."));
    challenge.append(element("p", "Cebraspe desconta um ponto por erro. FGV dá 90 segundos por questão."));
    challenge.append(button("Jogar Cebraspe", () => begin("cebraspe"), true), button("Jogar FGV", () => begin("fgv")));
  }

  async function begin(mode) {
    if (tournament || !isWeekendOpen(new Date(), profile.timezone)) return;
    const run = tournament = { mode, answers: 0, right: 0, xp: 0, pending: false };
    challenge.replaceChildren(element("h2", "Montando o desafio…"));
    try {
      const format = mode === "cebraspe" ? "certo_errado" : "multipla_escolha";
      run.cards = [];
      for (let offset = 0; run.cards.length < 10; offset += 25) {
        const page = await api.listApprovedCards({ cardType: "question", difficultyTier: mode, limit: 25, offset });
        run.cards.push(...page.filter(card => card.content_payload.formato === format));
        if (page.length < 25) break;
      }
      if (run.cards.length < 10) throw new Error("Ainda não há 10 questões aprovadas nesse modo.");
      renderQuestion(run);
    } catch (error) {
      tournament = null;
      showChallenge();
      challenge.append(element("p", error.message));
    }
  }

  function finalize(run, closed = false) {
    clearInterval(run.timer);
    tournament = null;
    const points = run.mode === "cebraspe" ? run.right - (run.answers - run.right) : run.right;
    challenge.replaceChildren(element("h2", closed ? "O horário do desafio acabou" : "Desafio concluído"),
      element("p", format(run.right) + "/" + format(run.answers) + " acertos · " + format(points) + " pontos · " + format(run.xp) + " XP"),
      button("Voltar aos modos", showChallenge));
    if (!closed) document.dispatchEvent(new CustomEvent("papiragram:weekend-completed", {
      detail: { mode: run.mode, correct: run.right, points, prizeEligible: points > 0 }
    }));
  }

  function renderQuestion(run) {
    if (!isWeekendOpen(new Date(), profile.timezone)) return finalize(run, true);
    const card = run.cards[run.answers];
    const payload = card.content_payload;
    const clock = element("p");
    clock.setAttribute("role", "timer");
    const feedback = element("p");
    feedback.setAttribute("role", "status");
    const actions = element("div", null, "pg-official-options");
    challenge.replaceChildren(element("h2", "Questão " + (run.answers + 1) + " de 10"),
      clock, element("p", payload.enunciado), actions, feedback);
    const began = performance.now();
    let committed = false;
    function countdown() {
      const elapsed = performance.now() - began;
      clock.textContent = Math.max(0, Math.ceil((90000 - elapsed) / 1000)) + " s";
      if (elapsed >= 90000 && !run.pending && !committed) {
        clearInterval(run.timer);
        send(null);
      }
    }
    async function send(optionId) {
      if (run.pending || committed || tournament !== run) return;
      if (!isWeekendOpen(new Date(), profile.timezone)) return finalize(run, true);
      run.pending = true;
      const elapsed = Math.floor(performance.now() - began);
      if (run.mode === "fgv" && elapsed >= 90000) optionId = null;
      const correct = optionId === payload.gabarito;
      [...actions.children].forEach(action => { action.disabled = true; });
      try {
        const result = await api.submitCardAnswer({ cardId: card.id, feedSource: "weekend_challenge",
          optionId, isCorrect: correct, elapsedMs: elapsed });
        if (!result.success) {
          if (["PRO_REQUIRED", "TRIAL_LIMIT_REACHED", "OUT_OF_LIVES"].includes(result.code)) {
            document.dispatchEvent(new CustomEvent("papiragram:access-blocked", {
              detail: { code: result.code, feedSource: "weekend_challenge", result }
            }));
          }
          throw new Error(result.error || "A resposta não foi confirmada.");
        }
        committed = true;
        clearInterval(run.timer);
        run.answers++;
        run.right += Number(correct);
        run.xp += result.xp_awarded || 0;
        document.dispatchEvent(new CustomEvent("papiragram:question-recorded", { detail: { feedSource: "weekend_challenge" } }));
        feedback.textContent = (optionId === null ? "Tempo esgotado. " : correct ? "Acertou. " : "Errou. ") + payload.comentario;
        challenge.append(button(run.answers === 10 ? "Ver resultado" : "Próxima questão",
          () => run.answers === 10 ? finalize(run) : renderQuestion(run), true));
      } catch (error) {
        feedback.textContent = error.message || "A conexão travou. Tenta registrar de novo.";
        actions.replaceChildren(button("Tentar registrar de novo", () => send(optionId), true));
      } finally { run.pending = false; }
    }
    for (const option of payload.alternativas) actions.append(button(option.texto, () => send(option.id)));
    if (run.mode === "fgv") {
      countdown();
      run.timer = setInterval(countdown, 250);
    }
  }

  async function start() {
    status.textContent = "Buscando ligas…";
    try {
      const [user, leagues, memberships] = await Promise.all([api.getProfile(), api.listLeagues(), api.listLeagueMemberships()]);
      if (!user) throw new Error("Seu perfil ainda não apareceu.");
      profile = user;
      showChallenge();
      picker.replaceChildren();
      for (const league of leagues) {
        const option = element("option", league.name);
        option.value = league.id;
        picker.append(option);
      }
      const mine = memberships.find(member => leagues.some(league => league.id === member.league_id));
      if (mine) picker.value = mine.league_id;
      picker.disabled = !leagues.length;
      if (leagues.length) await loadRanking(picker.value);
      else status.textContent = "Nenhuma liga está disponível agora.";
    } catch (error) {
      status.textContent = error.code === "AUTH_REQUIRED" ? "Entre na conta para ver as ligas." : error.message;
      ranking.replaceChildren(button(error.code === "AUTH_REQUIRED" ? "Entrar na conta" : "Tentar de novo",
        error.code === "AUTH_REQUIRED" ? window.mhSync.openPanel : start, true));
    }
  }

  picker.addEventListener("change", () => loadRanking(picker.value));
  document.addEventListener("mh-auth-changed", start);
  window.addEventListener("pagehide", () => clearInterval(tournament?.timer), { once: true });
  start();
})();
