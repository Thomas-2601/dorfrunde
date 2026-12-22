// Sprach-Salat: Sprichwort-Lücken und Buchstabensalat im Wechsel. Wer es zuerst ruft, verteilt; keiner? Alle trinken.
import { esc, shuffle } from '../util.js';

const SPR = [
  ['Wer anderen eine Grube gräbt, …', 'fällt selbst hinein'], ['Der Apfel fällt nicht weit vom …', 'Stamm'], ['Ohne Fleiß kein …', 'Preis'], ['Aller Anfang ist …', 'schwer'],
  ['Morgenstund hat …', 'Gold im Mund'], ['Das Auge isst …', 'mit'], ['Wo gehobelt wird, da fallen …', 'Späne'], ['Übung macht den …', 'Meister'], ['Lügen haben kurze …', 'Beine'],
  ['Eine Hand wäscht die …', 'andere'], ['Hunde, die bellen, …', 'beißen nicht'], ['Kleinvieh macht auch …', 'Mist'], ['Wer nicht wagt, der nicht …', 'gewinnt'], ['Man soll den Tag nicht vor dem … loben', 'Abend'],
  ['In der Kürze liegt die …', 'Würze'], ['Der frühe Vogel fängt den …', 'Wurm'], ['Was ich nicht weiß, macht mich nicht …', 'heiß'], ['Wer zuletzt lacht, lacht …', 'am besten'],
  ['Ein gutes Gewissen ist ein sanftes …', 'Ruhekissen'], ['Wenn die Katze aus dem Haus ist, tanzen die …', 'Mäuse'], ['Ende gut, alles …', 'gut'], ['Stille Wasser sind …', 'tief'],
  ['Wer den Pfennig nicht ehrt, ist des … nicht wert', 'Talers'], ['Dem Glücklichen schlägt keine …', 'Stunde'], ['Bier auf Wein, das lass sein – Wein auf Bier, das rat’ ich …', 'dir'],
];
const WORDS = ['KARTOFFEL', 'FEUERWEHR', 'SCHUETZENFEST', 'TRAKTOR', 'BIERZELT', 'STAMMTISCH', 'DORFTEICH', 'SCHEUNE', 'HEUBODEN', 'KIRMES', 'MAIBAUM', 'SCHNAPSIDEE', 'KATERFRUEHSTUECK', 'PROSTMAHLZEIT', 'ZAPFHAHN', 'BRATWURST', 'GARTENZWERG', 'KUHSTALL', 'ERNTEDANK', 'LAGERFEUER'];

const scramble = (w) => { let s; let n = 0; do { s = shuffle([...w]).join(''); } while (s === w && ++n < 10); return s; };
function load(gs) {
  gs.round++;
  gs.kind = gs.round % 2 ? 'spr' : 'word';
  gs.item = gs.kind === 'spr' ? gs.sp.pop() : gs.wd.pop();
  gs.show = gs.kind === 'spr' ? gs.item[0] : scramble(gs.item);
  gs.answer = gs.kind === 'spr' ? gs.item[1] : gs.item;
  gs.phase = 'ask';
}

export default {
  id: 'sprachsalat',
  name: 'Sprach-Salat',
  emoji: '🥗',
  color: '#84cc16',
  tagline: 'Sprichwort ergänzen oder Buchstabensalat lösen – wer’s zuerst ruft.',
  phones: 'none',
  min: 2,
  max: 16,
  rules: [
    'Abwechselnd: ein Sprichwort mit Lücke oder ein Wort mit durcheinandergewürfelten Buchstaben.',
    'Wer die Lösung zuerst ruft und stimmt, verteilt 2 Schlücke.',
    'Weiß es keiner, trinken alle 1 – dann wird die Lösung aufgedeckt.',
  ],
  settings: [{ key: 'rounds', label: 'Runden', def: 8, options: [{ v: 4, l: '4' }, { v: 8, l: '8' }, { v: 12, l: '12' }] }],
  init(ctx) {
    const gs = { ids: [...ctx.ids], sp: shuffle(SPR), wd: shuffle(WORDS), round: 0, rounds: Number(ctx.opts.rounds) || 8, wins: {} };
    load(gs);
    return gs;
  },
  act(gs, a, ctx) {
    if (!ctx.isHost(a.from)) return;
    if (a.type === 'reveal' && gs.phase === 'ask') gs.phase = 'solved';
    else if (a.type === 'who' && gs.phase === 'solved') {
      if (a.pid === 'none') gs.ids.forEach((id) => ctx.drink(id, 1));
      else { gs.wins[a.pid] = (gs.wins[a.pid] || 0) + 1; gs.last = a.pid; }
      gs.res = a.pid;
      gs.phase = 'after';
    } else if (a.type === 'next' && gs.phase === 'after') { if (gs.round >= gs.rounds) gs.phase = 'end'; else load(gs); }
  },
  view(gs, ui) {
    const nm = (id) => esc(ui.name(id));
    if (gs.phase === 'end') {
      const rank = [...gs.ids].sort((a, b) => (gs.wins[b] || 0) - (gs.wins[a] || 0));
      return `<div class="center-col"><h2>🥗 Endstand</h2><ul class="rank">${rank.map((id, i) => `<li><span>${i === 0 ? '🏆 ' : ''}${nm(id)}</span><span>${gs.wins[id] || 0}×</span></li>`).join('')}</ul></div>`;
    }
    const tag = `<div class="turn-tag">${gs.kind === 'spr' ? 'Sprichwort' : 'Buchstabensalat'} ${gs.round}/${gs.rounds}</div>`;
    const card = `<div class="bigcard" style="--c:#84cc16"><p>${esc(gs.show)}</p></div>`;
    if (gs.phase === 'ask') return `<div class="card-stage">${tag}${card}<p class="muted">Rufen, was fehlt${gs.kind === 'word' ? ' bzw. das Wort' : ''}!</p>${ui.isHost ? '<button class="btn big" data-act="reveal">Lösung zeigen</button>' : '<p class="muted">Warte auf die Auflösung …</p>'}</div>`;
    const sol = `<div class="bigcard" style="--c:#22c55e"><small>${esc(gs.show)}</small><p>${esc(gs.answer)}</p></div>`;
    if (gs.phase === 'solved') return `<div class="card-stage">${tag}${sol}<h3>Wer war zuerst richtig?</h3><div class="chips">${gs.ids.map((id) => `<button class="chip" ${ui.isHost ? `data-act="who" data-p='${JSON.stringify({ pid: id })}'` : 'disabled'}>${nm(id)}</button>`).join('')}<button class="chip" ${ui.isHost ? `data-act="who" data-p='{"pid":"none"}'` : 'disabled'}>Keiner</button></div></div>`;
    return `<div class="card-stage">${tag}${sol}<p class="resmsg">${gs.res === 'none' ? `Keiner wusste es – alle trinken ${ui.u(1)}.` : `<b>${nm(gs.res)}</b> verteilt ${ui.u(2)}!`}</p>${ui.isHost ? `<button class="btn big" data-act="next">${gs.round >= gs.rounds ? 'Endstand' : 'Weiter'}</button>` : '<p class="muted">Warte …</p>'}</div>`;
  },
};
