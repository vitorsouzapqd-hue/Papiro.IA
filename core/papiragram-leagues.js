(function () {
  "use strict";

  const app = document.getElementById("pg-leagues");
  if (!app) return;
  window.mhPapiragramUi.bindSubpageChrome?.();
  const api = window.mhPapiragramApi;
  const { element, button, httpsUrl, computeLevel } = window.mhPapiragramUi;
  const picker = app.querySelector("#pg-league-picker");
  const ranking = app.querySelector("#pg-league-ranking");
  const status = app.querySelector("#pg-league-status");
  const challenge = app.querySelector("#pg-weekend-challenge");
  const seasonStrip = app.querySelector("#pg-season-strip");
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

  function trophySvg() {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", "24");
    svg.setAttribute("height", "24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.8");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    ["M6 9H4.5a2.5 2.5 0 0 1 0-5H6", "M18 9h1.5a2.5 2.5 0 0 0 0-5H18", "M4 22h16", "M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22", "M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22", "M18 2H6v7a6 6 0 0 0 12 0V2Z"].forEach(d => {
      const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
      p.setAttribute("d", d);
      svg.append(p);
    });
    return svg;
  }

  function memberAvatar(member, isSelf) {
    const privateMember = member.is_private && !isSelf;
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
      if (!privateMember) portrait.classList.add("is-toned");
      portrait.setAttribute("aria-hidden", "true");
      portrait.textContent = privateMember ? "?" : (member.display_name?.trim()[0] || "P").toUpperCase();
    }
    return portrait;
  }

  function memberTitle(member, isSelf) {
    if (member.is_private && !isSelf) return "";
    const titles = { title_concurseiro_raiz: "Concurseiro Raiz", title_terror_banca: "Terror da Banca" };
    const title = Object.hasOwn(titles, member.equipped_title) ? titles[member.equipped_title] : member.equipped_title;
    return [title, member.equipped_badge].filter(Boolean).join(" · ");
  }

  function memberLevel(member) {
    if (!computeLevel) return "";
    return "Nv. " + format(computeLevel(member.total_xp ?? member.weekly_xp ?? 0).level);
  }

  function podiumSlot(member, position) {
    const isSelf = member.user_id === profile.user_id;
    const slot = element("div", null, "pg-podium-slot" + (isSelf ? " is-self" : ""));
    slot.dataset.pos = String(position);
    const nameLabel = member.is_private && !isSelf ? "Participante" : ((member.display_name || "Concurseiro") + (isSelf ? " (você)" : ""));
    slot.append(
      element("span", format(position) + "º", "pg-podium-badge"),
      memberAvatar(member, isSelf),
      element("strong", nameLabel, "pg-podium-name"),
      element("span", memberLevel(member) + " · " + format(member.weekly_xp) + " XP", "pg-podium-xp")
    );
    return slot;
  }

  function rankingRow(member, position, totalRows = 0, isBronze = true) {
    const isSelf = member.user_id === profile.user_id;
    const promoCut = Math.max(1, Math.floor(totalRows * 0.2));
    const relegCut = !isBronze && totalRows >= 4 ? Math.max(1, Math.floor(totalRows * 0.15)) : 0;
    const zoneClass = position <= promoCut ? " is-promo" : (relegCut && position > totalRows - relegCut ? " is-releg" : "");
    const row = element("li", null, "pg-league-row" + (isSelf ? " is-self" : "") + zoneClass);
    row.dataset.pos = String(position);
    const pos = element("span", format(position) + "º", "pg-league-pos");
    const portrait = memberAvatar(member, isSelf);
    const user = element("div", null, "pg-league-user");
    const privateMember = member.is_private && !isSelf;
    const nameLabel = privateMember ? "Participante privado" : ((member.display_name || "Concurseiro") + (isSelf ? " (você)" : ""));
    const nameLine = element("div", null, "pg-league-name-line");
    nameLine.append(element("strong", nameLabel), element("span", memberLevel(member), "pg-league-lvl"));
    user.append(nameLine);
    const sub = memberTitle(member, isSelf);
    if (sub) user.append(element("small", sub));
    row.append(pos, portrait, user, element("strong", format(member.weekly_xp) + " XP", "pg-league-xp"));
    return row;
  }

  function updateSeasonStrip(rows) {
    if (!seasonStrip) return;
    const now = new Date();
    const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const daysLeft = Math.max(1, lastDay - now.getDate());
    const idx = rows.findIndex(r => r.user_id === profile.user_id);
    const myRank = idx >= 0 ? (idx + 1) + "º de " + rows.length : "Sem pos.";
    const stat1 = element("div", null, "pg-season-stat");
    stat1.append(element("strong", myRank), element("span", "Posição"));
    const stat2 = element("div", null, "pg-season-stat");
    stat2.append(element("strong", format(profile.weekly_xp ?? profile.total_xp ?? 0) + " XP"), element("span", "Seu XP"));
    const stat3 = element("div", null, "pg-season-stat");
    stat3.append(element("strong", format(daysLeft) + (daysLeft === 1 ? " dia" : " dias")), element("span", "Restante"));
    seasonStrip.replaceChildren(stat1, stat2, stat3);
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
      if (offset === 0 && rows.length) {
        updateSeasonStrip(rows);
        if (rows.length >= 3) {
          const podium = element("div", null, "pg-podium");
          podium.append(podiumSlot(rows[0], 1), podiumSlot(rows[1], 2), podiumSlot(rows[2], 3));
          ranking.append(podium);
        }
      }
      let list = ranking.querySelector("ol");
      if (!list) {
        list = element("ol", null, "pg-league-ranking");
        ranking.append(list);
      }
      const startIndex = offset === 0 && rows.length >= 3 ? 3 : 0;
      const isBronze = /bronze/i.test(picker?.selectedOptions?.[0]?.textContent || "Bronze");
      rows.slice(startIndex).forEach((row, index) => list.append(rankingRow(row, offset + startIndex + index + 1, rows.length, isBronze)));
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
    const head = element("div", null, "pg-challenge-head");
    head.append(element("h2", "Desafio de fim de semana"),
      element("span", open ? "Aberto agora" : "Sex 18h · Dom 22h", "pg-challenge-pill" + (open ? " is-open" : "")));
    const modes = element("div", null, "pg-challenge-modes");
    const m1 = element("div", null, "pg-challenge-mode");
    m1.append(element("strong", "Padrão CEBRASPE"), element("span", "10 assertivas Certo/Errado. Erro desconta 1 ponto."));
    const m2 = element("div", null, "pg-challenge-mode");
    m2.append(element("strong", "Padrão FGV"), element("span", "10 questões com tempo limite de 90s por questão."));
    modes.append(m1, m2);
    if (!open) {
      challenge.replaceChildren(head, modes, element("p", "Volte na sexta a partir das 18h para pontuar em dobro no ranking."));
      return;
    }
    const actions = element("div", null, "pg-challenge-actions");
    const cebBtn = element("button", "Jogar Padrão CEBRASPE", "ig-demo-btn");
    cebBtn.type = "button";
    cebBtn.addEventListener("click", () => begin("cebraspe"));
    actions.append(cebBtn, button("Jogar Padrão FGV", () => begin("fgv")));
    challenge.replaceChildren(head, modes, actions);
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
          if (["PRO_REQUIRED", "TRIAL_LIMIT_REACHED"].includes(result.code)) {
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
      status.textContent = "";
      const isAuth = error.code === "AUTH_REQUIRED";
      const panel = element("div", null, "pg-empty-panel");
      const iconBox = element("div", null, "pg-empty-icon");
      iconBox.append(trophySvg());
      const title = element("h2", isAuth ? "Entre para disputar as ligas" : "Não foi possível carregar");
      const desc = element("p", isAuth ? "Suba de divisão resolvendo questões todo dia e enfrente o Desafio do Fim de Semana." : (error.message || "Falha ao buscar o ranking agora."));
      const cta = button(isAuth ? "Entrar na conta" : "Tentar de novo",
        isAuth ? window.mhSync.openPanel : start, true);
      cta.className = "ig-demo-btn";
      panel.append(iconBox, title, desc, cta);
      ranking.replaceChildren(panel);
    }
  }

  picker.addEventListener("change", () => loadRanking(picker.value));
  document.addEventListener("mh-auth-changed", start);
  window.addEventListener("pagehide", () => clearInterval(tournament?.timer), { once: true });
  start();
})();
