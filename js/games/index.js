// Spiele-Register. Neues Spiel = Datei anlegen + hier eintragen (siehe README).
import ampel from './ampel.js';
import nochnie from './nochnie.js';
import wuerdeeher from './wuerdeeher.js';
import wahrheitpflicht from './wahrheitpflicht.js';
import hoehertiefer from './hoehertiefer.js';
import kategorien from './kategorien.js';
import mafia from './mafia.js';
import busfahrer from './busfahrer.js';
import maexchen from './maexchen.js';
import luegner from './luegner.js';
import schnick from './schnick.js';
import simon from './simon.js';
import activity from './activity.js';
import quiz from './quiz.js';
import nichtlachen from './nichtlachen.js';
import farbchaos from './farbchaos.js';
import exduell from './exduell.js';
import sprachsalat from './sprachsalat.js';
import partyrad from './partyrad.js';
import rennen from './rennen.js';
import pferde from './pferde.js';
import partyfragen from './partyfragen.js';
import pyramide from './pyramide.js';
import werbinich from './werbinich.js';
import reimduell from './reimduell.js';
import paranoia from './paranoia.js';
import dorfkarten from './dorfkarten.js';
import tabu from './tabu.js';
import flasche from './flasche.js';
import bruell from './bruell.js';
import stirnraten from './stirnraten.js';
import bumm from './bumm.js';
import wuerfel from './wuerfel.js';
import kopfrechnen from './kopfrechnen.js';
import heimlich from './heimlich.js';
import gestaendnis from './gestaendnis.js';
import sortieren from './sortieren.js';
import songraten from './songraten.js';
import naeherdran from './naeherdran.js';
import mehrheit from './mehrheit.js';
import wahrfalsch from './wahrfalsch.js';
import zeit from './zeit.js';
import tipprennen from './tipprennen.js';
import koenig from './koenig.js';
import roulette from './roulette.js';
import bingo from './bingo.js';
import hausregeln from './hausregeln.js';

export const GAMES = [
  ampel, mafia, songraten, nichtlachen, partyfragen, paranoia, reimduell, werbinich, pyramide, rennen, pferde, sprachsalat, partyrad, farbchaos, exduell, dorfkarten, sortieren, bruell, stirnraten, bumm, wuerfel, kopfrechnen, heimlich, gestaendnis, tabu, flasche, zeit, tipprennen, naeherdran, mehrheit, wahrfalsch, quiz, wuerdeeher, luegner, maexchen, schnick,
  nochnie, wahrheitpflicht, kategorien, activity, simon, hoehertiefer, busfahrer, koenig, roulette, bingo, hausregeln,
];
export const getGame = (id) => GAMES.find((g) => g.id === id);

// Ideen, die noch nicht gebaut sind (werden in der Lobby als "Demnächst" angezeigt)
export const IDEAS = [
  { emoji: '📳', name: 'Shake-Roulette', text: 'Handys schütteln, das stärkste Zittern trinkt.' },
  { emoji: '🏘️', name: 'Dorf-Quiz', text: 'Eigene Fragen zum eigenen Dorf per Textdatei.' },
  { emoji: '🏆', name: 'Turnierbaum', text: 'Bierpong, Flip-Cup & Co.: Teams auslosen, Baum anzeigen, Sieger weiterschieben.' },
  { emoji: '🗞️', name: 'Aktuelle Fragen', text: 'Wöchentlich neue Quiz- und Fragekarten per Online-Feed.' },
];

/** Kategorien für den Filter in der Lobby */
export const CATS = [
  ['all', '🎮 Alle'],
  ['fast', '⚡ Tempo'],
  ['quiz', '🧠 Quiz & Raten'],
  ['party', '🎉 Party'],
  ['cards', '🃏 Karten & Würfel'],
  ['role', '🔪 Rollenspiel'],
];
const CAT_OF = {
  ampel: 'fast', farbchaos: 'fast', rennen: 'fast', reimduell: 'fast', pyramide: 'cards', werbinich: 'party', paranoia: 'party', pferde: 'cards', partyfragen: 'party', sprachsalat: 'quiz', exduell: 'fast', nichtlachen: 'party', bruell: 'fast', bumm: 'fast', kopfrechnen: 'fast', zeit: 'fast', tipprennen: 'fast', simon: 'fast', schnick: 'fast',
  songraten: 'quiz', stirnraten: 'quiz', tabu: 'quiz', dorfkarten: 'cards', flasche: 'party', gestaendnis: 'party', heimlich: 'party', naeherdran: 'quiz', wahrfalsch: 'quiz', quiz: 'quiz', kategorien: 'quiz', mehrheit: 'quiz',
  nochnie: 'party', sortieren: 'party', wuerdeeher: 'party', wahrheitpflicht: 'party', luegner: 'party', activity: 'party', hausregeln: 'party', bingo: 'party',
  maexchen: 'cards', wuerfel: 'cards', busfahrer: 'cards', hoehertiefer: 'cards', koenig: 'cards', roulette: 'cards',
  mafia: 'role',
};
export const catOf = (id) => CAT_OF[id] || 'party';
