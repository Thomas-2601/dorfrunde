// Spiele-Register. Neues Spiel = Datei anlegen + hier eintragen (siehe README).
import ampel from './ampel.js';
import nochnie from './nochnie.js';
import wuerdeeher from './wuerdeeher.js';
import wahrheitpflicht from './wahrheitpflicht.js';
import hoehertiefer from './hoehertiefer.js';
import kategorien from './kategorien.js';
import mafia from './mafia.js';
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
  ampel, mafia, zeit, tipprennen, naeherdran, mehrheit, wahrfalsch, wuerdeeher,
  nochnie, wahrheitpflicht, kategorien, hoehertiefer, koenig, roulette, bingo, hausregeln,
];
export const getGame = (id) => GAMES.find((g) => g.id === id);

// Ideen, die noch nicht gebaut sind (werden in der Lobby als "Demnächst" angezeigt)
export const IDEAS = [
  { emoji: '🚌', name: 'Busfahrer', text: 'Kartenpyramide, Bluffen und Verlieren – der Verlierer fährt den Bus.' },
  { emoji: '🤥', name: 'Lügner', text: 'Aussage erzählen, die anderen stimmen ab: Wahrheit oder Lüge?' },
  { emoji: '🕵️', name: 'Wer bin ich?', text: 'Name auf der Stirn, Ja/Nein-Fragen, Schluck bei jedem Nein.' },
  { emoji: '🎯', name: 'Heimliche Aufgabe', text: 'Geheime Aufgaben auf dem Handy – wer sie schafft, verteilt.' },
  { emoji: '📳', name: 'Shake-Roulette', text: 'Handys schütteln, das stärkste Zittern trinkt.' },
  { emoji: '🎲', name: 'Mäxchen', text: 'Würfeln und bluffen, wie am Stammtisch.' },
  { emoji: '❓', name: 'Wer hat es getan?', text: 'Anonyme Geständnisse sammeln und raten, von wem sie sind.' },
  { emoji: '🏘️', name: 'Dorf-Quiz', text: 'Eigene Fragen zum eigenen Dorf per Textdatei.' },
];
