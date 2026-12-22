# 🍻 Dorfrunde

Saufspiele-Sammlung als **PWA** (installierbar, offlinefähig). Ein Handy hostet die Runde, alle anderen steigen per **QR-Code** oder 4-stelligem Code mit ihrem eigenen Handy ein. Es gibt keinen eigenen Server: Spieldaten laufen per WebRTC direkt zwischen den Handys (Vermittlung über den kostenlosen PeerJS-Broker).

## Spiele
16 Spiele: Ampel-Reaktion, Dorf-Mafia, Zeit schätzen, Tipp-Rennen, Näher dran, Mehrheit gewinnt, Wahr oder Falsch, Wer würde eher …?, Ich hab noch nie, Wahrheit oder Pflicht, Kategorien-Kette, Höher oder Tiefer, Königsbecher, Prost-Roulette, Dorf-Bingo, Hausregeln. Ideen für mehr: [docs/SPIELIDEEN.md](docs/SPIELIDEEN.md).

## Lokal starten
```
npm run serve      # http://localhost:5180
npm test           # Spiellogik-Tests (Node, keine Abhängigkeiten)
```
Kein Build-Schritt: reines ES-Modul-JavaScript.

## Veröffentlichen (GitHub Pages)
Push auf `main` → Workflow `.github/workflows/pages.yml` testet und deployt. Einmalig im Repo: *Settings → Pages → Source: GitHub Actions*.
Die App läuft unter `https://<user>.github.io/<repo>/`. PWA-Installation und Handy-Verbindungen brauchen HTTPS – das liefert Pages.

## So funktioniert es
- **Host** (`js/room.js`) hält den kompletten Spielzustand und ist die einzige Wahrheit. Er schickt nach jeder Änderung einen Schnappschuss an alle.
- **Clients** rendern nur und schicken Aktionen (`{type:'tap', …}`) an den Host.
- Geheimes (z. B. Stimmen, Ampel-Zeitplan) filtert die optionale `pub()`-Funktion des Spiels heraus, bevor der Schnappschuss rausgeht.
- Verbindung weg? Clients versuchen automatisch, mit derselben Spieler-ID wieder reinzukommen. Der Host hält per Wake-Lock den Bildschirm an. **Schläft das Host-Handy ein, pausiert die Runde.**
- Grenzen: Hinter manchen Mobilfunk-/Firmen-Netzen scheitert WebRTC ohne TURN-Server. Im selben WLAN klappt es praktisch immer.

## Neues Spiel hinzufügen
1. `js/games/meinspiel.js` anlegen und ein Objekt exportieren:
```js
export default {
  id: 'meinspiel', name: 'Mein Spiel', emoji: '🎲', color: '#22c55e', tagline: 'Kurzbeschreibung',
  phones: 'required' | 'optional' | 'none',   // required: nur Spieler mit Handy nehmen teil
  min: 2, max: 16,
  rules: ['Regel 1', 'Regel 2'],
  settings: [{ key: 'rounds', label: 'Runden', def: 5, options: [{ v: 5, l: '5' }] }],   // optional
  init(ctx) { return { ids: [...ctx.ids] /* JSON-Zustand */ }; },
  act(gs, a, ctx) { /* a = {type, from, …}; gs direkt ändern */ },
  pub(gs, ctx, viewerId) { return gs; },       // optional: Geheimes pro Spieler ausblenden
  view(gs, ui) { return `<div>HTML-String mit data-act="aktion"</div>`; },
};
```
2. In `js/games/index.js` importieren und in `GAMES` eintragen, Datei in `sw.js` (`SHELL`) ergänzen.
3. Tests in `test/games.test.mjs` erweitern.

`ctx`: `ids`, `opts`, `settings`, `drink(id, n)`, `after(ms, name, data)` (Timer → `act` mit `type:'timer'`), `isHost(id)`, `online(id)`, `u(n)`, `shuffle`, `pick`, `rnd`.
`ui` (in `view`): `me`, `isHost`, `name(id)`, `u(n)`, `local` (nur lokaler Zustand dieses Handys), `vibrate(ms)`. Buttons: `data-act="typ"`, Parameter als `data-p='{"x":1}'`; `data-key`/`data-num` für den Ziffernblock (`keypad()` in `games/kit.js`), `data-count` für lokale Tipp-Zähler, `ui.send`/`ui.later` für eigene Timer, `data-fast` für Reaktionsspiele (löst bei Berührung aus und liefert `ms` ab `ui.local.t0`).

## Hinweis
Ab 18. Trinken ist freiwillig; in der Lobby lässt sich auf „Punkte“ umstellen.

Vendored: [PeerJS](https://peerjs.com) 1.5.5 (MIT), [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) 2.0.4 (MIT).
