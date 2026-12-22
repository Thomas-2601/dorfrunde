// Dorf-Bingo: Passiert etwas von der Karte, tippt es jemand an – dann trinken alle.
import { esc, shuffle } from '../util.js';

const EVENTS = [
  'Jemand singt Schlager', 'Jemand schläft ein', 'Bierstreit am Tisch', 'Ein Hund läuft rum', 'Traktor oder Mofa knattert vorbei',
  'Getränk wird verschüttet', 'Jemand hält eine Rede', 'Schnaps wird verteilt', 'Jemand tanzt auf der Bank', 'Ein Kind weint',
  'Feuerwehrsirene heult', 'Handy wird gesucht', 'Wurst fällt runter', 'Jemand zieht die Schuhe aus', 'Jemand ruft „Noch ein Bier!“',
  'Toilette ist besetzt', '„Früher war alles besser“', 'Jemand verschwindet „kurz“', 'Gruppenfoto wird gemacht', 'Die Musik wird lauter',
  'Jemand jammert über den Ex', 'Jemand verliert seine Jacke', 'Der Bürgermeister wird erwähnt', 'Jemand umarmt alle', 'Jemand sagt „Ich muss morgen früh raus“',
  'Streit ums Parken', 'Jemand verspricht, nie wieder zu trinken', 'Zelt oder Bank wackelt', 'Jemand klaut Pommes', 'Jemand holt die Gitarre raus',
];
const LINES = [];
for (let i = 0; i < 5; i++) { LINES.push([0, 1, 2, 3, 4].map((j) => i * 5 + j), [0, 1, 2, 3, 4].map((j) => j * 5 + i)); }
LINES.push([0, 6, 12, 18, 24], [4, 8, 12, 16, 20]);

export default {
  id: 'bingo',
  name: 'Dorf-Bingo',
  emoji: '🎱',
  color: '#10b981',
  tagline: 'Passiert etwas von der Karte? Antippen – alle trinken.',
  phones: 'none',
  min: 2,
  max: 16,
  rules: [
    'Ihr teilt euch eine Bingo-Karte mit typischen Dorffest-Ereignissen.',
    'Passiert so etwas, tippt es jemand an. Jedes neue Feld = alle trinken 1.',
    'Wer eine Reihe voll macht (waagerecht, senkrecht, diagonal), verteilt 3 Schlücke.',
    'Falsch angetippt? Der Host kann ein Feld wieder lösen.',
  ],
  init(ctx) {
    const cells = shuffle(EVENTS).slice(0, 24);
    cells.splice(12, 0, '⭐ Gratis');
    const marked = Array(25).fill(false);
    marked[12] = true;
    return { ids: [...ctx.ids], cells, marked, done: [], last: null, phase: 'play' };
  },
  act(gs, a, ctx) {
    if (!gs.ids.includes(a.from) || a.type !== 'mark' || !(a.i >= 0 && a.i < 25) || a.i === 12) return;
    if (gs.marked[a.i]) {
      if (ctx.isHost(a.from)) gs.marked[a.i] = false, gs.done = gs.done.filter((l) => LINES[l].every((c) => gs.marked[c]));
      return;
    }
    gs.marked[a.i] = true;
    gs.ids.forEach((id) => ctx.drink(id, 1));
    const fresh = LINES.map((l, i) => i).filter((i) => !gs.done.includes(i) && LINES[i].every((c) => gs.marked[c]));
    gs.done.push(...fresh);
    gs.last = { text: gs.cells[a.i], by: a.from, bingo: fresh.length > 0 };
    if (gs.marked.every(Boolean)) gs.phase = 'end';
  },
  view(gs, ui) {
    const grid = gs.cells.map((t, i) => `<button class="bcell ${gs.marked[i] ? 'on' : ''}" ${i === 12 ? 'disabled' : `data-act="mark" data-p='{"i":${i}}'`}>${esc(t)}</button>`).join('');
    const l = gs.last;
    const msg = l ? (l.bingo ? `🎉 <b>BINGO!</b> ${esc(ui.name(l.by))} verteilt ${ui.u(3)}!` : `✔ „${esc(l.text)}“ – alle trinken ${ui.u(1)}.`) : 'Tippe ein Feld an, sobald es passiert.';
    return `<div class="card-stage"><div class="bingo">${grid}</div><p class="resmsg">${msg}</p><p class="muted">${gs.done.length} Reihen · ${gs.marked.filter(Boolean).length}/25 Felder</p>${gs.phase === 'end' ? '<h2>Volle Karte! 🏆</h2>' : ''}</div>`;
  },
};
