// Party-Fragen: kurze, lustige Karten im Schnelldurchlauf. Jede Karte dauert ~20 Sekunden.
// Typen: who = alle zeigen auf eine Person, hands = wer zutrifft trinkt, either = Minderheit trinkt, dare = Mini-Aufgabe.
import { esc, shuffle } from '../util.js';
import { nextBtn } from './kit.js';

const CARDS = [
  ['who', 'Wer aus der Runde würde es am ehesten schaffen, auf einer Beerdigung zu lachen?'], ['who', 'Wer hat die peinlichste Playlist?'], ['who', 'Wer würde bei „Der Bachelor“ am schnellsten heulen?'],
  ['who', 'Wer kommt immer zu spät?'], ['who', 'Wer würde sich als Erster im Wald verlaufen?'], ['who', 'Wer würde einen Lottogewinn sofort verraten?'], ['who', 'Wer hat das größte Handy-Suchtproblem?'],
  ['who', 'Wer würde als Erster beim Fest einschlafen?'], ['who', 'Wer würde am ehesten für Geld eine Spinne essen?'], ['who', 'Wer kann am schlechtesten ein Geheimnis für sich behalten?'], ['who', 'Wer würde einen Krieg wegen eines Parkplatzes anfangen?'],
  ['who', 'Wer wäre der schlechteste Pilot?'], ['who', 'Wer würde als Erster seinen Ex anschreiben?'], ['who', 'Wer hat den komischsten Tanzstil?'], ['who', 'Wer würde am ehesten auf Mallorca bleiben und nie mehr zurückkommen?'],
  ['hands', 'Wer hat schon mal im Auto geschlafen, während er gefahren wurde? Wer es getan hat, trinkt.'], ['hands', 'Wer hat heute schon mal gegoogelt, wie man etwas schreibt? Wer ja sagt, trinkt.'], ['hands', 'Wer hat schon mal einen Namen vergessen und trotzdem so getan, als wüsste er ihn? Trinken!'],
  ['hands', 'Wer hat in den letzten 24 Stunden Kaffee getrunken? Wer ja sagt, trinkt.'], ['hands', 'Wer hat schon mal ein Geschenk weiterverschenkt? Wer ja sagt, trinkt.'], ['hands', 'Wer hat noch Mamas Waschmaschine benutzt? Wer ja sagt, trinkt.'],
  ['hands', 'Wer hat schon mal so getan, als wäre er krank? Alle Schwänzer trinken.'], ['hands', 'Wer hat ein Foto von seinem Essen gemacht? Wer ja sagt, trinkt.'], ['hands', 'Wer hat gerade mehr als 100 ungelesene Nachrichten? Trinken!'],
  ['hands', 'Wer ist schon mal bei einer Hochzeit ohne Einladung gewesen? Wer es getan hat, trinkt.'], ['hands', 'Wer singt unter der Dusche? Alle Sänger trinken.'], ['hands', 'Wer hat sich schon mal auf dem Dorffest übergeben? Wer ja sagt, trinkt.'],
  ['either', 'Nie wieder Pommes essen ODER nie wieder Pizza essen? Die Minderheit trinkt.'], ['either', 'Immer zu früh ODER immer zu spät? Die Minderheit trinkt.'], ['either', 'Ein Jahr ohne Handy ODER ein Jahr ohne Duschen? Die Minderheit trinkt.'],
  ['either', 'Lieber Hund ODER Katze? Die Minderheit trinkt.'], ['either', 'Immer barfuß laufen ODER immer Skischuhe tragen? Die Minderheit trinkt.'], ['either', 'Berühmt, aber unbeliebt ODER unbekannt, aber beliebt? Die Minderheit trinkt.'],
  ['either', 'Nie wieder Bier ODER nie wieder Wein? Die Minderheit trinkt.'], ['either', 'Im Lotto gewinnen, aber alle erfahren es ODER nichts gewinnen? Die Minderheit trinkt.'], ['either', 'Die Gedanken der anderen hören ODER unsichtbar sein? Die Minderheit trinkt.'],
  ['either', 'Immer auf Dorffesten ODER nie wieder auf Dorffesten? Die Minderheit trinkt.'], ['either', 'Ein Jahr nur Brot ODER ein Jahr nur Nudeln? Die Minderheit trinkt.'],
  ['dare', 'Du hast 10 Sekunden: Nenne 5 Biersorten! Schaffst du’s nicht, trinkst du.'], ['dare', 'Sprich den nächsten Satz wie ein Nachrichtensprecher. Wer zuerst lacht, trinkt.'], ['dare', 'Mach das Geräusch eines Traktors. Die Runde bewertet – Note unter 3: du trinkst.'],
  ['dare', 'Sag das Alphabet rückwärts ab Z, so weit du kommst. Weniger als 5 Buchstaben: trinken.'], ['dare', 'Imitiere eine Person aus der Runde. Wer sie errät, verteilt 2.'], ['dare', 'Erzähl in einem Satz deinen schlimmsten Urlaub. Die Runde stimmt ab: lustig? Sonst trinkst du.'],
  ['dare', 'Tausche mit dem Nachbarn ein Kleidungsstück für die nächste Runde. Verweigern kostet einen Schluck.'], ['dare', 'Sprich 30 Sekunden nur im Reim. Patzer = trinken.'], ['dare', 'Nenne in 15 Sekunden 6 Tiere mit B. Sonst trinkst du.'],
  ['who', 'Wer würde am ehesten bei einer Prüfung spicken?'], ['who', 'Wer sagt „ich bin gleich da“ und steht noch unter der Dusche?'], ['who', 'Wer würde als Erster verlieren, wenn alle schweigen müssen?'],
  ['hands', 'Wer hat schon mal einen Schluck aus der Flasche eines anderen genommen? Trinkt.'], ['either', 'Ein Leben lang Sommer ODER ein Leben lang Winter? Die Minderheit trinkt.'],
];
const ICON = { who: '👉', hands: '✋', either: '⚖️', dare: '🎯' };
const HOW = { who: 'Auf drei zeigen alle auf eine Person. Wer die meisten Finger bekommt, trinkt!', hands: 'Ehrlich sein!', either: 'Auf drei entscheidet jeder – Daumen hoch oder runter.', dare: 'Nur zu!' };

export default {
  id: 'partyfragen',
  name: 'Party-Fragen',
  emoji: '🎤',
  color: '#e11d48',
  tagline: 'Schnelle, freche Karten: Zeigen, Hände hoch, Entweder-Oder, Mini-Aufgaben.',
  phones: 'none',
  min: 2,
  max: 16,
  rules: [
    'Der Host liest die Karte laut vor. Dann machen alle mit.',
    '👉 Wer-Frage: auf drei zeigen alle – die Person mit den meisten Fingern tippst du an, sie trinkt.',
    '✋ Hände hoch: Wer zutrifft, trinkt. ⚖️ Entweder-Oder: Die Minderheit trinkt. 🎯 Aufgabe: Schafft ihr sie nicht, trinkt ihr.',
  ],
  settings: [{ key: 'rounds', label: 'Karten', def: 10, options: [{ v: 6, l: '6' }, { v: 10, l: '10' }, { v: 16, l: '16' }, { v: 25, l: '25' }] }],
  init(ctx) {
    const deck = shuffle(CARDS);
    return { ids: [...ctx.ids], deck, i: 0, rounds: Math.min(Number(ctx.opts.rounds) || 10, deck.length), hits: {} };
  },
  act(gs, a, ctx) {
    if (!ctx.isHost(a.from)) return;
    if (a.type === 'pick' && gs.deck[gs.i][0] === 'who' && gs.ids.includes(a.pid) && !gs.picked) { gs.picked = a.pid; ctx.drink(a.pid, 1); gs.hits[a.pid] = (gs.hits[a.pid] || 0) + 1; }
    else if (a.type === 'next') { gs.i++; gs.picked = null; if (gs.i >= gs.rounds) gs.phase = 'end'; }
  },
  view(gs, ui) {
    if (gs.phase === 'end') {
      const rank = [...gs.ids].sort((a, b) => (gs.hits[b] || 0) - (gs.hits[a] || 0));
      return `<div class="center-col"><h2>🎤 Geschafft!</h2><p class="muted">Am häufigsten getroffen:</p><ul class="rank">${rank.slice(0, 5).map((id, i) => `<li><span>${i === 0 ? '🎯 ' : ''}${esc(ui.name(id))}</span><span>${gs.hits[id] || 0}×</span></li>`).join('')}</ul></div>`;
    }
    const [type, text] = gs.deck[gs.i];
    const dot = (id) => `<i class="pdot" style="background:${ui.color ? ui.color(id) : '#888'}"></i>`;
    const pickRow = type === 'who' ? (gs.picked ? `<p class="resmsg"><b>${esc(ui.name(gs.picked))}</b> trinkt ${ui.u(1)}!</p>` : ui.isHost ? `<p class="muted">Wer hat die meisten Finger?</p><div class="chips">${gs.ids.map((id) => `<button class="chip" data-act="pick" data-p='${JSON.stringify({ pid: id })}'>${dot(id)}${esc(ui.name(id))}</button>`).join('')}</div>` : '') : '';
    return `<div class="card-stage"><div class="turn-tag">${gs.i + 1}/${gs.rounds}</div><div class="bigcard" style="--c:#e11d48"><small>${ICON[type]} ${esc(HOW[type])}</small><p>${esc(text)}</p></div>${pickRow}${nextBtn(ui, gs.i + 1 >= gs.rounds ? 'Fertig' : 'Nächste Karte')}</div>`;
  },
};
