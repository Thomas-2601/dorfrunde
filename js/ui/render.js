// Wählt je nach Zustand den Bildschirm (Start, Lobby, Spiel) und zeichnet ihn nur bei Änderungen neu.
import { $ } from '../util.js';
import { S } from './state.js';
import { tone, TONES } from '../sound.js';
import { homeHtml, lobbyHtml, gameHtml } from './views.js';

export function render() {
  let html;
  if (!S.role) html = homeHtml();
  else if (S.snap?.gameId) html = gameHtml();
  else html = lobbyHtml();
  if (html !== S.lastHtml) {
    $('#screen').innerHTML = html;
    S.lastHtml = html;
    const lit = document.querySelector('#screen .pad.lit'); // Merk-Meister: Ton zur leuchtenden Farbe
    if (lit) tone(TONES[Number(lit.dataset.tone)] || 330);
  }
}
