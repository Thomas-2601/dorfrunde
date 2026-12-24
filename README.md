# 🍻 Dorfrunde

Saufspiele-Sammlung als **PWA** (installierbar, offlinefähig). Ein Handy hostet die Runde, alle anderen steigen per **QR-Code** oder 4-stelligem Code mit ihrem eigenen Handy ein. Es gibt keinen eigenen Server: Spieldaten laufen per WebRTC direkt zwischen den Handys (Vermittlung über den kostenlosen PeerJS-Broker).

## Spiele (47)
Ampel-Reaktion · Dorf-Mafia · Song-Raten (Spotify) · Sortier-Challenge · Lautstärke-Duell (Mikrofon) · Stirnraten · Tabu · Dorf-Karten · Flaschendrehen · Bumm! · Nicht lachen! · Farb-Chaos · Ex-Duell · Sprach-Salat · Party-Fragen · Paranoia · Reim-Duell · Wer bin ich? · Kartenpyramide · Traktor-Rennen · Pferderennen · Trink-Würfel · Kopfrechnen-Duell · Heimliche Aufgabe · Wer hat es getan? · Zeit schätzen · Tipp-Rennen · Näher dran · Mehrheit gewinnt · Wahr oder Falsch · Quiz · Wer würde eher …? · Lügner · Mäxchen · Schnick-Schnack-Schnuck · Ich hab noch nie · Wahrheit oder Pflicht · Kategorien-Kette · Activity · Merk-Meister · Höher oder Tiefer · Busfahrer · Königsbecher · Prost-Roulette · Dorf-Bingo · Hausregeln – plus Regelbuch mit Klassikern. Ideen für mehr: [docs/SPIELIDEEN.md](docs/SPIELIDEEN.md).

## Spielweisen
- **Ein Handy für alle:** Jedes Spiel läuft auf einem Handy. Bei geheimen Eingaben (Abstimmung, Rolle, Würfel) fragt die App „Gib das Handy an …“ (Hotseat). Reaktionsspiele (Ampel, Zeit, Tipp-Rennen) laufen dann „nacheinander“.
- **Viele Handys:** Alle verbinden sich per QR-Code, jeder sieht nur seine eigenen Geheimnisse. Gemischt geht auch: manche mit Handy, manche am Host-Handy.
- **Optionen vor dem Spiel:** Einheit (Schlücke/Punkte), Schärfe der Karten, **Schluck-Härte** (Zahm ×½, Normal, Hart ×2, Wahnsinn ×3), 🎲 Zufallsspiel, 🎡 Glücksrad (Spiele, Wer trinkt?, Strafen), 🎉 Spielemix (zufällige Kurzrunden, ⏭ zum nächsten).
- **Ampel:** „Alle parallel“ (eigene Handys) oder „Nacheinander“ (ein Handy), „Automatisch“ wählt je nach Mitspielern.

- **Pause:** ⏸ oben stoppt das Spiel für alle (Timer halten an, Musik pausiert); „Weiter spielen“ setzt es mit Restzeit fort.
- **Lautstärke-Duell** wertet den Ton nur live auf dem Gerät aus; es wird nichts aufgenommen oder gesendet.

## Spotify für Song-Raten (optional)
Ohne Spotify zeigt die App Titel/Link, der DJ (Host) spielt ab. Mit Spotify steuert die App die Wiedergabe selbst:
1. Spotify **Premium** nötig. Auf developer.spotify.com/dashboard eine App anlegen, als *Redirect URI* die Adresse der Dorfrunde eintragen (steht im Spotify-Fenster der App, z. B. `https://<user>.github.io/<repo>/`).
2. Client-ID in der App unter 🎵 Spotify eintragen und anmelden (OAuth PKCE, kein Server, Tokens bleiben im Browser).
3. Die App sucht die Songs per Titel/Interpret und spielt sie über den Browser (Chrome/Desktop/Android) oder ein aktives Spotify-Gerät (iPhone: Spotify-App öffnen und einmal einen Song starten).
Hinweis: Spotify-Apps im „Development Mode“ erlauben nur freigegebene Nutzer (max. 25). **Diese Anbindung konnte hier nicht gegen Spotify getestet werden.**

## Aufbau
- `js/app.js` – Einstieg, Events. `js/ui/` – `state` (Zustand, Sheets), `views` (Start/Lobby/Spielrahmen), `sheets` (Fenster), `session` (Host/Client/Netz), `commands` (alle `data-do`-Befehle), `render`.
- `js/room.js` – Spiellogik des Raums (ohne DOM/Netz, testbar). `js/net.js` – PeerJS. `js/spotify.js` – Spotify.
- `js/games/` – ein Spiel pro Datei, registriert in `index.js` (inkl. Kategorien für den Lobby-Filter).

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
`ui` (in `view`): `me`, `isHost`, `name(id)`, `u(n)`, `local` (nur lokaler Zustand dieses Handys), `vibrate(ms)`. Buttons: `data-act="typ"`, Parameter als `data-p='{"x":1}'`; `data-key`/`data-num` für den Ziffernblock (`keypad()` in `games/kit.js`), `data-count` für lokale Tipp-Zähler, `ui.send`/`ui.later` für eigene Timer, `pending(gs)` + `hotseat: true` für Ein-Handy-Weitergabe, `seq: true` für Nacheinander-Modus, `fx(gs, st, api)` für Nebenwirkungen auf dem Host (Musik), `data-fast` für Reaktionsspiele (löst bei Berührung aus und liefert `ms` ab `ui.local.t0`).

## Hinweis
Ab 18. Trinken ist freiwillig; in der Lobby lässt sich auf „Punkte“ umstellen.

Vendored: [PeerJS](https://peerjs.com) 1.5.5 (MIT), [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) 2.0.4 (MIT).
