// Spiele-Register. Neues Spiel = Datei anlegen + hier eintragen (siehe README).
import ampel from './ampel.js';
import nochnie from './nochnie.js';
import wuerdeeher from './wuerdeeher.js';
import wahrheitpflicht from './wahrheitpflicht.js';
import hoehertiefer from './hoehertiefer.js';
import kategorien from './kategorien.js';
import mafia from './mafia.js';

export const GAMES = [ampel, mafia, nochnie, wuerdeeher, wahrheitpflicht, kategorien, hoehertiefer];
export const getGame = (id) => GAMES.find((g) => g.id === id);

// Ideen, die noch nicht gebaut sind (werden in der Lobby als "Demnächst" angezeigt)
export const IDEAS = [
  { emoji: '👑', name: 'Königsbecher', text: 'Karten ziehen, jede Zahl = Regel. Digitaler Ring of Fire.' },
  { emoji: '🚌', name: 'Busfahrer', text: 'Kartenpyramide, Bluffen und Verlieren – der Verlierer fährt den Bus.' },
  { emoji: '🎯', name: 'Näher dran', text: 'Alle schätzen eine Zahl (Dorf-Quiz), der Entfernteste trinkt.' },
  { emoji: '🕵️', name: 'Wer bin ich?', text: 'Name auf der Stirn, Ja/Nein-Fragen, Schluck bei jedem Nein.' },
  { emoji: '⚡', name: 'Fingerduell', text: 'Zwei Spieler, wer zuerst auf Grün drückt, gewinnt.' },
  { emoji: '🧠', name: 'Wahr oder Falsch', text: 'Dorf-Quiz: Falsche Antworten kosten Schlücke.' },
  { emoji: '🎲', name: 'Würfelkönig', text: 'Reihum würfeln, besondere Zahlen lösen Aufgaben aus.' },
  { emoji: '📵', name: 'Handy-Tabu', text: 'Wer als Erster sein Handy anfasst, trinkt.' },
];
