// Dorf-Mafia: Werwolf-artig, die App ist der Spielleiter. Rollen sind geheim und nur auf dem eigenen Handy sichtbar.
import { esc, shuffle } from '../util.js';

const ROLE = {
  mafia: { e: '🔪', n: 'Mafioso', d: 'Du gehörst zur Dorf-Mafia. Wählt nachts gemeinsam ein Opfer und lasst euch tagsüber nicht erwischen.' },
  doc: { e: '💉', n: 'Doktor', d: 'Jede Nacht darfst du einen Menschen (auch dich) beschützen. Wird er angegriffen, überlebt er.' },
  sheriff: { e: '🕵️', n: 'Kommissar', d: 'Jede Nacht prüfst du eine Person: Mafia oder nicht? Nutze dein Wissen vorsichtig.' },
  villager: { e: '🧑‍🌾', n: 'Dorfbewohner', d: 'Du hast keine Spezialfähigkeit. Beobachte, diskutiere und finde die Mafia per Abstimmung.' },
};
const aliveIds = (gs) => gs.ids.filter((id) => gs.alive[id]);
const mafiaAlive = (gs) => aliveIds(gs).filter((id) => gs.roles[id] === 'mafia');

function deal(ids) {
  const n = ids.length;
  const list = Array(n <= 6 ? 1 : n <= 10 ? 2 : 3).fill('mafia');
  if (n >= 5) list.push('doc');
  if (n >= 6) list.push('sheriff');
  while (list.length < n) list.push('villager');
  const sh = shuffle(list);
  return Object.fromEntries(ids.map((id, i) => [id, sh[i]]));
}
function fresh(ctx) {
  const ids = [...ctx.ids];
  return { ids, roles: deal(ids), alive: Object.fromEntries(ids.map((id) => [id, true])), phase: 'reveal', day: 0, ready: {}, night: {}, inspections: [], votes: {}, last: null, vres: null, winner: null };
}
function startNight(gs, ctx) {
  gs.day++;
  gs.phase = 'night';
  // Jeder lebende Spieler muss in der Nacht "etwas tun" (auch Dorfbewohner: Attrappe) – so verrät die Wartezeit keine Rolle
  gs.night = { kills: {}, save: null, inspect: null, acted: {} };
}
function nightComplete(gs, ctx) {
  return aliveIds(gs).filter((id) => ctx.online(id)).every((id) => gs.night.acted[id]);
}
function checkWin(gs, ctx) {
  const m = mafiaAlive(gs).length;
  const o = aliveIds(gs).length - m;
  gs.winner = m === 0 ? 'village' : m >= o ? 'mafia' : null;
  if (!gs.winner) return false;
  gs.phase = 'end';
  for (const id of gs.ids) if ((gs.roles[id] === 'mafia') !== (gs.winner === 'mafia')) { ctx.drink(id, 3); }
  return true;
}
function resolveNight(gs, ctx) {
  const counts = {};
  for (const t of Object.values(gs.night.kills)) counts[t] = (counts[t] || 0) + 1;
  const max = Math.max(0, ...Object.values(counts));
  const top = Object.keys(counts).filter((k) => counts[k] === max);
  const victim = top.length ? ctx.pick(top) : null;
  const saved = !!victim && victim === gs.night.save;
  gs.last = { day: gs.day, victim: saved ? null : victim, saved };
  if (gs.last.victim) { gs.alive[victim] = false; ctx.drink(victim, 2); }
  gs.phase = 'dawn';
  checkWin(gs, ctx);
}
function resolveVote(gs, ctx) {
  const counts = {};
  for (const t of Object.values(gs.votes)) if (t !== 'none') counts[t] = (counts[t] || 0) + 1;
  const max = Math.max(0, ...Object.values(counts));
  const top = Object.keys(counts).filter((k) => counts[k] === max);
  const out = top.length === 1 ? top[0] : null;
  const wrong = [];
  if (out) {
    gs.alive[out] = false;
    ctx.drink(out, 2);
    if (gs.roles[out] !== 'mafia') for (const [v, t] of Object.entries(gs.votes)) if (t === out) { wrong.push(v); ctx.drink(v, 1); }
  }
  gs.vres = { out, counts, votes: { ...gs.votes }, wrong };
  gs.phase = 'vresult';
  checkWin(gs, ctx);
}

export default {
  id: 'mafia',
  name: 'Dorf-Mafia',
  emoji: '🔪',
  color: '#dc2626',
  tagline: 'Geheime Rollen auf dem Handy: Dorf gegen Mafia. Die App ist der Spielleiter.',
  phones: 'optional',
  hotseat: true,
  min: 4,
  max: 16,
  rules: [
    'Jeder bekommt heimlich eine Rolle: Mafia, Doktor, Kommissar oder Dorfbewohner. Schau nur auf dein eigenes Handy!',
    'Nachts wählt die Mafia ein Opfer, der Doktor schützt jemanden, der Kommissar prüft jemanden. Alle anderen tippen zur Tarnung irgendeinen Namen an.',
    'Mit nur einem Handy wird es in der Nacht und bei der Abstimmung reihum weitergegeben – die App sagt, an wen.',
    'Morgens erfahrt ihr, wer gestorben ist. Diskutiert laut: Wer ist die Mafia?',
    'Dann stimmt ihr ab. Wer die meisten Stimmen hat, scheidet aus (bei Gleichstand niemand).',
    'Dorf gewinnt, wenn die Mafia raus ist. Mafia gewinnt, wenn sie so viele ist wie der Rest.',
    'Getrunken wird: Wer ausscheidet trinkt 2, wer einen Unschuldigen mit rausgewählt hat trinkt 1, das Verlierer-Team trinkt am Ende 3.',
    'Tote reden nicht mehr mit – dürfen aber alle Rollen sehen. Ab 5 Spielern gibt es den Doktor, ab 6 den Kommissar.',
  ],
  init(ctx) { return fresh(ctx); },

  act(gs, a, ctx) {
    const alive = (id) => gs.alive[id];
    const host = ctx.isHost(a.from);
    if (a.type === 'skip' && host) { // Host erzwingt den nächsten Schritt (z. B. wenn jemand AFK ist)
      if (gs.phase === 'reveal') startNight(gs, ctx);
      else if (gs.phase === 'night') resolveNight(gs, ctx);
      else if (gs.phase === 'vote' && Object.keys(gs.votes).length) resolveVote(gs, ctx);
      return;
    }
    if (!gs.ids.includes(a.from)) return;
    const role = gs.roles[a.from];
    switch (a.type) {
      case 'ready':
        if (gs.phase !== 'reveal') return;
        gs.ready[a.from] = 1;
        if (gs.ids.filter((id) => ctx.online(id)).every((id) => gs.ready[id])) startNight(gs, ctx);
        break;
      case 'kill':
        if (gs.phase !== 'night' || role !== 'mafia' || !alive(a.from) || !alive(a.to) || gs.roles[a.to] === 'mafia') return;
        gs.night.kills[a.from] = a.to;
        gs.night.acted[a.from] = 1;
        if (nightComplete(gs, ctx)) resolveNight(gs, ctx);
        break;
      case 'save':
        if (gs.phase !== 'night' || role !== 'doc' || !alive(a.from) || !alive(a.to)) return;
        gs.night.save = a.to;
        gs.night.acted[a.from] = 1;
        if (nightComplete(gs, ctx)) resolveNight(gs, ctx);
        break;
      case 'inspect':
        if (gs.phase !== 'night' || role !== 'sheriff' || !alive(a.from) || !alive(a.to) || a.to === a.from || gs.night.inspect !== null) return;
        gs.night.inspect = a.to;
        gs.inspections.push({ day: gs.day, pid: a.to, mafia: gs.roles[a.to] === 'mafia' });
        break; // fertig erst nach "ack" (Ergebnis wurde gelesen)
      case 'ack': // Dorfbewohner-Attrappe bzw. Kommissar hat das Ergebnis gelesen
        if (gs.phase !== 'night' || !alive(a.from)) return;
        if (role === 'sheriff' && gs.night.inspect === null) return;
        if (role === 'mafia' || role === 'doc') return;
        gs.night.acted[a.from] = 1;
        if (nightComplete(gs, ctx)) resolveNight(gs, ctx);
        break;
      case 'next':
        if (!host) return;
        if (gs.phase === 'dawn') { gs.phase = 'vote'; gs.votes = {}; }
        else if (gs.phase === 'vresult') startNight(gs, ctx);
        else if (gs.phase === 'end') Object.assign(gs, fresh(ctx));
        break;
      case 'vote':
        if (gs.phase !== 'vote' || !alive(a.from) || a.from in gs.votes) return;
        if (a.to !== 'none' && !alive(a.to)) return;
        gs.votes[a.from] = a.to;
        if (aliveIds(gs).filter((id) => ctx.online(id)).every((id) => id in gs.votes)) resolveVote(gs, ctx);
        break;
    }
  },

  // Wessen geheime Eingabe gerade gebraucht wird (Handy-Weitergabe bei einem Handy)
  pending(gs, ctx) {
    if (gs.phase === 'reveal') return gs.ids.filter((id) => !gs.ready[id]);
    if (gs.phase === 'night') return aliveIds(gs).filter((id) => !gs.night.acted[id]);
    if (gs.phase === 'vote') return aliveIds(gs).filter((id) => !(id in gs.votes));
    return [];
  },

  // Pro-Spieler-Sicht: jeder sieht nur, was seine Rolle wissen darf
  pub(gs, ctx, v) {
    const inGame = gs.ids.includes(v);
    const mine = gs.roles[v];
    const god = gs.phase === 'end' || (inGame && !gs.alive[v]);
    const roles = {};
    for (const id of gs.ids) if (god || id === v || !gs.alive[id] || (mine === 'mafia' && gs.roles[id] === 'mafia')) roles[id] = gs.roles[id];
    let night = {};
    if (god) night = gs.night;
    else if (mine === 'mafia') night = { kills: gs.night.kills };
    else if (mine === 'doc') night = { save: gs.night.save };
    else if (mine === 'sheriff') night = { inspect: gs.night.inspect };
    if (!god) night = { ...night, acted: { [v]: gs.night.acted?.[v] } };
    const voting = gs.phase === 'vote';
    return {
      ...gs, roles, night, myRole: mine || null, god,
      inspections: mine === 'sheriff' || god ? gs.inspections : [],
      votes: voting && !god ? (v in gs.votes ? { [v]: gs.votes[v] } : {}) : gs.votes,
      nvoted: Object.keys(gs.votes).length,
    };
  },

  view(gs, ui) {
    const nm = (id) => esc(ui.name(id));
    const me = ui.me;
    const inGame = gs.ids.includes(me);
    const iAlive = inGame && gs.alive[me];
    const role = gs.myRole;
    const R = (id) => ROLE[gs.roles[id]];
    const nextBtn = (txt) => (ui.isHost ? `<button class="btn big" data-act="next">${txt}</button>` : '<p class="muted">Warte auf den Host …</p>');
    const skipBtn = (txt) => (ui.isHost ? `<button class="btn" data-act="skip">${txt}</button>` : '');
    const pick = (ids, act, cur, extra = '') => `<div class="chips">${ids.map((id) => `<button class="chip ${cur === id ? 'on' : ''}" data-act="${act}" data-p='${JSON.stringify({ to: id })}'>${nm(id)}</button>`).join('')}${extra}</div>`;
    const strip = `<div class="strip">${gs.ids.map((id) => `<span class="${gs.alive[id] ? '' : 'dead'}">${gs.alive[id] ? '' : '💀 '}${nm(id)}${gs.roles[id] && !gs.alive[id] ? ` ${R(id).e}` : ''}</span>`).join('')}</div>`;
    const alive = aliveIds(gs);
    const spec = !iAlive && inGame ? '<p class="muted">💀 Du bist raus – du siehst alle Rollen, aber verrate nichts!</p>' : '';
    let body;

    if (gs.phase === 'reveal') {
      const mates = role === 'mafia' ? gs.ids.filter((id) => gs.roles[id] === 'mafia' && id !== me) : [];
      body = !inGame ? '<p class="muted">Du schaust nur zu.</p>' : `<div class="bigcard" style="--c:${role === 'mafia' ? '#dc2626' : '#2563eb'}"><small>Deine Rolle – geheim!</small><p>${ROLE[role].e} ${ROLE[role].n}</p><span>${ROLE[role].d}</span>${mates.length ? `<span>Deine Komplizen: <b>${mates.map(nm).join(', ')}</b></span>` : ''}</div>
        ${gs.ready[me] ? `<p class="muted">✔ Bereit – warte auf die anderen (${Object.keys(gs.ready).length}/${gs.ids.length})</p>` : '<button class="btn big" data-act="ready">Verstanden – Handy sperren!</button>'}`;
      body += skipBtn('Start erzwingen');
    } else if (gs.phase === 'night') {
      const targets = alive.filter((id) => id !== me);
      let inner;
      const decoy = () => `<h3>🌙 Wen verdächtigst du?</h3><p class="muted">Nur zur Tarnung – dein Tipp ändert nichts. So sieht keiner, wer eine Rolle hat.</p>${pick(targets, 'ack', null)}`;
      if (!iAlive) inner = `<p class="muted">Die Nacht läuft … ${gs.night.kills ? `Mafia-Wahl: ${Object.values(gs.night.kills).map(nm).join(', ') || '–'}` : ''}</p>`;
      else if (gs.night.acted?.[me]) inner = `<p class="muted">✔ Fertig – warte auf die anderen … 😴</p>`;
      else if (role === 'mafia') inner = `<h3>🔪 Wen schaltet ihr aus?</h3><p class="muted">Mehrheit der Mafia entscheidet. Komplizen: ${gs.ids.filter((i) => gs.roles[i] === 'mafia' && i !== me).map(nm).join(', ') || 'keine'}</p>${pick(alive.filter((id) => gs.roles[id] !== 'mafia'), 'kill', gs.night.kills[me])}<p class="muted">${Object.entries(gs.night.kills).map(([k, t]) => `${nm(k)} → ${nm(t)}`).join(' · ')}</p>`;
      else if (role === 'doc') inner = `<h3>💉 Wen beschützt du?</h3>${pick(alive, 'save', gs.night.save)}`;
      else if (role === 'sheriff') {
        const last = gs.inspections.find((i) => i.day === gs.day);
        inner = last ? `<h3>🕵️ Ergebnis</h3><div class="bigcard" style="--c:${last.mafia ? '#dc2626' : '#16a34a'}"><p>${nm(last.pid)} ist ${last.mafia ? 'MAFIA!' : 'unschuldig.'}</p></div><button class="btn big" data-act="ack">Gelesen – Handy weitergeben</button>` : `<h3>🕵️ Wen prüfst du?</h3>${pick(targets, 'inspect', null)}`;
      } else inner = decoy();
      body = `<div class="night"><div class="moon">🌙</div><h2>Nacht ${gs.day}</h2>${inner}</div>${skipBtn('Nacht beenden (erzwingen)')}`;
    } else if (gs.phase === 'dawn') {
      const l = gs.last;
      body = `<div class="bigcard" style="--c:${l.victim ? '#dc2626' : '#16a34a'}"><small>☀️ Tag ${l.day}</small><p>${l.victim ? `${nm(l.victim)} wurde in der Nacht getötet – ${R(l.victim).e} ${R(l.victim).n}.` : 'Niemand ist gestorben. Das Dorf hatte Glück!'}</p>${l.victim ? `<span>${nm(l.victim)} trinkt ${ui.u(2)}.</span>` : ''}</div>
        <p class="muted">Diskutiert jetzt laut: Wer ist verdächtig?</p>${gs.winner ? '' : nextBtn('Zur Abstimmung')}`;
    } else if (gs.phase === 'vote') {
      const mineV = gs.votes[me];
      body = `<h2>🗳️ Abstimmung</h2>${!iAlive ? '<p class="muted">Nur Lebende stimmen ab.</p>' : mineV ? `<p class="muted">✔ Stimme abgegeben – ${gs.nvoted}/${alive.length}</p>` : pick(alive, 'vote', null, `<button class="chip" data-act="vote" data-p='{"to":"none"}'>🙅 Enthaltung</button>`)}
        <p class="muted">${gs.nvoted}/${alive.length} haben gewählt</p>${ui.isHost && gs.nvoted ? '<button class="btn" data-act="skip">Jetzt auszählen</button>' : ''}`;
    } else if (gs.phase === 'vresult') {
      const v = gs.vres;
      const rows = Object.entries(v.counts).sort((a, b) => b[1] - a[1]).map(([id, c]) => `<li class="${id === v.out ? 'bad' : ''}"><span>${nm(id)}</span><span>${c} Stimme(n)</span></li>`).join('');
      body = `<div class="bigcard" style="--c:${v.out ? (gs.roles[v.out] === 'mafia' ? '#16a34a' : '#dc2626') : '#64748b'}"><small>Ergebnis</small><p>${v.out ? `${nm(v.out)} fliegt raus – ${R(v.out).e} ${R(v.out).n}!` : 'Gleichstand – niemand fliegt raus.'}</p>${v.out ? `<span>${nm(v.out)} trinkt ${ui.u(2)}.${v.wrong.length ? ` Fehlurteil! ${v.wrong.map(nm).join(', ')} trinken je ${ui.u(1)}.` : ''}</span>` : ''}</div><ul class="rank">${rows}</ul>${gs.winner ? '' : nextBtn('Weiter zur Nacht')}`;
    } else {
      body = `<div class="bigcard" style="--c:${gs.winner === 'mafia' ? '#dc2626' : '#16a34a'}"><small>Spielende</small><p>${gs.winner === 'mafia' ? '🔪 Die Mafia gewinnt!' : '🏡 Das Dorf gewinnt!'}</p><span>Das Verlierer-Team trinkt je ${ui.u(3)}.</span></div>
        <ul class="rank">${gs.ids.map((id) => `<li class="${(gs.roles[id] === 'mafia') === (gs.winner === 'mafia') ? 'good' : 'bad'}"><span>${R(id).e} ${nm(id)}</span><span>${R(id).n}</span></li>`).join('')}</ul>${nextBtn('Nochmal spielen')}`;
    }
    return `<div class="card-stage">${gs.phase === 'reveal' ? '' : strip}${spec}${body}</div>`;
  },
};
