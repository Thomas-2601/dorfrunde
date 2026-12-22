// Song-Raten: Bekannte Partylieder (Ballermann, Schlager, Après-Ski, Disco, Mitgröl-Hits) erkennen. Der Host ist DJ (Spotify spielt auf seinem Handy) – oder spielt den Song selbst ab.
import { esc, shuffle } from '../util.js';
import { waitHost } from './kit.js';

// t = Titel, a = Interpret, d = Jahrzehnt, g = Hinweis
export const SONGS = [
  { t: 'Atemlos durch die Nacht', a: 'Helene Fischer', d: '10er', g: '🇩🇪 Schlager-Pop' },
  { t: 'Layla', a: 'DJ Robin & Schürze', d: '20er', g: '🇩🇪 Ballermann' },
  { t: 'Ein Hoch auf uns', a: 'Andreas Bourani', d: '10er', g: '🇩🇪 Pop' },
  { t: '99 Luftballons', a: 'Nena', d: '80er', g: '🇩🇪 Neue Deutsche Welle' },
  { t: 'Skandal im Sperrbezirk', a: 'Spider Murphy Gang', d: '80er', g: '🇩🇪 Rock' },
  { t: 'Major Tom (Völlig losgelöst)', a: 'Peter Schilling', d: '80er', g: '🇩🇪 Pop' },
  { t: 'Verdammt, ich lieb\' dich', a: 'Matthias Reim', d: '90er', g: '🇩🇪 Schlager-Rock' },
  { t: 'Westerland', a: 'Die Ärzte', d: '80er', g: '🇩🇪 Punkrock' },
  { t: 'Ein Bett im Kornfeld', a: 'Jürgen Drews', d: '70er', g: '🇩🇪 Schlager' },
  { t: 'Tage wie diese', a: 'Die Toten Hosen', d: '10er', g: '🇩🇪 Rock' },
  { t: 'Cordula Grün', a: 'Josh.', d: '10er', g: '🇩🇪 Mundart-Pop' },
  { t: 'Griechischer Wein', a: 'Udo Jürgens', d: '70er', g: '🇩🇪 Schlager' },
  { t: 'Ich war noch niemals in New York', a: 'Udo Jürgens', d: '80er', g: '🇩🇪 Schlager' },
  { t: 'Anton aus Tirol', a: 'DJ Ötzi', d: '90er', g: '🇦🇹 Party' },
  { t: 'Fiesta Mexicana', a: 'Rex Gildo', d: '70er', g: '🇩🇪 Schlager' },
  { t: 'Dancing Queen', a: 'ABBA', d: '70er', g: '🇸🇪 Disco' },
  { t: 'Mamma Mia', a: 'ABBA', d: '70er', g: '🇸🇪 Disco' },
  { t: 'Don\'t Stop Believin\'', a: 'Journey', d: '80er', g: 'Rock' },
  { t: 'Sweet Caroline', a: 'Neil Diamond', d: '60er', g: 'Pop' },
  { t: 'Mr. Brightside', a: 'The Killers', d: '00er', g: 'Indie-Rock' },
  { t: 'Bohemian Rhapsody', a: 'Queen', d: '70er', g: 'Rock' },
  { t: 'Livin\' on a Prayer', a: 'Bon Jovi', d: '80er', g: 'Rock' },
  { t: 'Sweet Dreams (Are Made of This)', a: 'Eurythmics', d: '80er', g: 'Synth-Pop' },
  { t: 'Billie Jean', a: 'Michael Jackson', d: '80er', g: 'Pop' },
  { t: 'Wannabe', a: 'Spice Girls', d: '90er', g: 'Pop' },
  { t: 'I Want It That Way', a: 'Backstreet Boys', d: '90er', g: 'Pop' },
  { t: '...Baby One More Time', a: 'Britney Spears', d: '90er', g: 'Pop' },
  { t: 'Macarena', a: 'Los del Río', d: '90er', g: 'Latin-Party' },
  { t: 'Gangnam Style', a: 'PSY', d: '10er', g: 'K-Pop' },
  { t: 'Uptown Funk', a: 'Mark Ronson', d: '10er', g: 'Funk-Pop' },
  { t: 'Shape of You', a: 'Ed Sheeran', d: '10er', g: 'Pop' },
  { t: 'Despacito', a: 'Luis Fonsi', d: '10er', g: 'Latin-Pop' },
  { t: 'Happy', a: 'Pharrell Williams', d: '10er', g: 'Soul-Pop' },
  { t: 'Stayin\' Alive', a: 'Bee Gees', d: '70er', g: 'Disco' },
  { t: 'Take On Me', a: 'a-ha', d: '80er', g: 'Synth-Pop' },
  { t: 'Girls Just Want to Have Fun', a: 'Cyndi Lauper', d: '80er', g: 'Pop' },
  { t: 'Africa', a: 'Toto', d: '80er', g: 'Pop-Rock' },
  { t: 'Eye of the Tiger', a: 'Survivor', d: '80er', g: 'Rock' },
  { t: 'Highway to Hell', a: 'AC/DC', d: '70er', g: 'Hard Rock' },
  { t: 'Seven Nation Army', a: 'The White Stripes', d: '00er', g: 'Rock' },
  { t: 'Sandstorm', a: 'Darude', d: '90er', g: 'Trance' },
  { t: 'Barbie Girl', a: 'Aqua', d: '90er', g: 'Dance-Pop' },
  { t: 'What Is Love', a: 'Haddaway', d: '90er', g: 'Eurodance' },
  { t: 'Rhythm Is a Dancer', a: 'Snap!', d: '90er', g: 'Eurodance' },
  { t: 'Alors on danse', a: 'Stromae', d: '00er', g: 'Dance' },
  { t: 'Shake It Off', a: 'Taylor Swift', d: '10er', g: 'Pop' },
  { t: 'Can\'t Stop the Feeling!', a: 'Justin Timberlake', d: '10er', g: 'Pop' },
  { t: 'Hulapalu', a: 'Andreas Gabalier', d: '10er', g: '🇦🇹 Volks-Rock' },
  { t: 'Zehn nackte Friseusen', a: 'Mickie Krause', d: '00er', g: '🇩🇪 Ballermann' },
  { t: 'Mama Laudaaa', a: 'Ikke Hüftgold', d: '10er', g: '🇩🇪 Ballermann' },
  { t: 'Hey Baby', a: 'DJ Ötzi', d: '00er', g: '🇦🇹 Party' },
  { t: 'Ein Stern (der deinen Namen trägt)', a: 'DJ Ötzi & Nik P.', d: '00er', g: '🇦🇹 Party-Schlager' },
  { t: 'Ich will Spaß', a: 'Markus', d: '80er', g: '🇩🇪 Neue Deutsche Welle' },
  { t: 'Rock Me Amadeus', a: 'Falco', d: '80er', g: '🇦🇹 Pop' },
  { t: 'Fürstenfeld', a: 'S.T.S.', d: '80er', g: '🇦🇹 Austropop' },
  { t: 'Live Is Life', a: 'Opus', d: '80er', g: '🇦🇹 Pop-Rock' },
  { t: 'The Final Countdown', a: 'Europe', d: '80er', g: '🇸🇪 Hard Rock' },
  { t: 'I Will Survive', a: 'Gloria Gaynor', d: '70er', g: 'Disco' },
  { t: 'Y.M.C.A.', a: 'Village People', d: '70er', g: 'Disco' },
  { t: 'Rasputin', a: 'Boney M.', d: '70er', g: 'Disco' },
  { t: 'Daddy Cool', a: 'Boney M.', d: '70er', g: 'Disco' },
  { t: 'Gimme! Gimme! Gimme!', a: 'ABBA', d: '70er', g: 'Disco' },
  { t: 'Mambo No. 5', a: 'Lou Bega', d: '90er', g: 'Latin-Party' },
  { t: 'Cotton Eye Joe', a: 'Rednex', d: '90er', g: 'Party-Country' },
  { t: 'Dragostea Din Tei', a: 'O-Zone', d: '00er', g: 'Eurodance' },
  { t: 'Ein Kompliment', a: 'Sportfreunde Stiller', d: '00er', g: '🇩🇪 Rock' },
  { t: 'Looking for Freedom', a: 'David Hasselhoff', d: '80er', g: 'Pop' },
  { t: 'We Are the Champions', a: 'Queen', d: '70er', g: 'Rock' },
  { t: "Don't Stop Me Now", a: 'Queen', d: '70er', g: 'Rock' },
  { t: 'Waka Waka (This Time for Africa)', a: 'Shakira', d: '10er', g: 'Latin-Pop' },
  { t: "Hips Don't Lie", a: 'Shakira', d: '00er', g: 'Latin-Pop' },
  { t: 'Poker Face', a: 'Lady Gaga', d: '00er', g: 'Dance-Pop' },
  { t: 'Wake Me Up', a: 'Avicii', d: '10er', g: 'EDM' },
  { t: 'Cheerleader', a: 'OMI', d: '10er', g: 'Pop-Reggae' },
  { t: 'Sweet Home Alabama', a: 'Lynyrd Skynyrd', d: '70er', g: 'Southern Rock' },
  { t: 'Bamboleo', a: 'Gipsy Kings', d: '80er', g: 'Latin-Party' },
  { t: 'Sieben Tage lang', a: 'Bots', d: '80er', g: '🇩🇪 Mundart-Rock' },
  { t: 'Handwerker', a: 'Mickie Krause & Julian Sommer', d: '20er', g: '🇩🇪 Ballermann' },
  { t: 'Oberteil', a: 'Isi Glück & Marc Eggers', d: '20er', g: '🇩🇪 Ballermann' },
  { t: 'Nur noch einen Tag', a: 'Lorenz Büffel', d: '20er', g: '🇩🇪 Ballermann' },
  { t: 'Fliegerlied (So ein schöner Tag)', a: 'Donikkl', d: '00er', g: '🇩🇪 Party/Après-Ski' },
  { t: 'Ham kummst', a: 'Seiler und Speer', d: '10er', g: '🇦🇹 Mundart-Party' },
  { t: 'Joana', a: 'Roland Kaiser', d: '80er', g: '🇩🇪 Schlager' },
  { t: 'Wellerman', a: 'Nathan Evans', d: '20er', g: 'Shanty-Party' },
  { t: 'Yeah!', a: 'Usher feat. Lil Jon & Ludacris', d: '00er', g: 'Club/R&B' },
  { t: 'I Gotta Feeling', a: 'The Black Eyed Peas', d: '00er', g: 'Dance-Pop' },
  { t: 'Hey Ya!', a: 'OutKast', d: '00er', g: 'Funk-Hip-Hop' },
  { t: 'Party Rock Anthem', a: 'LMFAO', d: '10er', g: 'Electro-Party' },
  { t: 'Sexy and I Know It', a: 'LMFAO', d: '10er', g: 'Electro-Party' },
  { t: 'Get Lucky', a: 'Daft Punk', d: '10er', g: 'Disco-Funk' },
  { t: 'Timber', a: 'Pitbull feat. Ke$ha', d: '10er', g: 'Dance-Pop' },
  { t: 'Shut Up and Dance', a: 'WALK THE MOON', d: '10er', g: 'Pop-Rock' },
  { t: 'Low', a: 'Flo Rida feat. T-Pain', d: '00er', g: 'Club/Hip-Hop' },
  { t: 'Tik Tok', a: 'Kesha', d: '10er', g: 'Electro-Pop' },
  { t: 'Blurred Lines', a: 'Robin Thicke', d: '10er', g: 'Pop/R&B' },
  { t: 'Lean On', a: 'Major Lazer & DJ Snake', d: '10er', g: 'EDM' },
  { t: 'Bad Romance', a: 'Lady Gaga', d: '00er', g: 'Dance-Pop' },
  { t: 'Dynamite', a: 'Taio Cruz', d: '10er', g: 'Dance-Pop' },
  { t: 'Raise Your Glass', a: 'P!nk', d: '10er', g: 'Pop-Rock' },
  { t: 'Moves Like Jagger', a: 'Maroon 5', d: '10er', g: 'Pop' },
  { t: 'In Da Club', a: '50 Cent', d: '00er', g: 'Hip-Hop' },
  { t: 'Hot in Herre', a: 'Nelly', d: '00er', g: 'Hip-Hop/R&B' },
  { t: 'Ice Ice Baby', a: 'Vanilla Ice', d: '90er', g: 'Hip-Hop' },
  { t: "U Can't Touch This", a: 'MC Hammer', d: '90er', g: 'Hip-Hop' },
  { t: 'We Like to Party!', a: 'Vengaboys', d: '90er', g: 'Eurodance' },
  { t: 'Rhythm of the Night', a: 'Corona', d: '90er', g: 'Eurodance' },
  { t: 'No Limit', a: '2 Unlimited', d: '90er', g: 'Eurodance' },
  { t: 'Mr. Vain', a: 'Culture Beat', d: '90er', g: 'Eurodance' },
  { t: "Everybody (Backstreet's Back)", a: 'Backstreet Boys', d: '90er', g: 'Pop' },
  { t: 'Like a G6', a: 'Far East Movement', d: '10er', g: 'Electro-Hip-Hop' },
  { t: 'Tretboot', a: 'Zipfelbube & Almklausi feat. Magic Marco', d: '20er', g: '🇩🇪 Ballermann 2025' },
  { t: 'Partyradikal', a: 'Mia Julia, Noisetime & Stevio', d: '20er', g: '🇩🇪 Ballermann 2025' },
  { t: 'Mon Amour', a: 'Tobee', d: '20er', g: '🇩🇪 Ballermann 2025' },
  { t: 'Zwei Alkohol', a: 'Mickie Krause & Marc Eggers', d: '20er', g: '🇩🇪 Ballermann 2025' },
  { t: 'Welcome2Mallorca', a: 'Julian Benz', d: '20er', g: '🇩🇪 Ballermann 2025' },
  { t: 'Daydrinking', a: 'Tobee', d: '20er', g: '🇩🇪 Ballermann 2025' },
  { t: 'Wenn die Sonne scheint', a: 'Emanuel Bento & Mia Julia', d: '20er', g: '🇩🇪 Ballermann 2025' },
  { t: 'Lampen an', a: 'Frenzy', d: '20er', g: '🇩🇪 Ballermann 2025' },
];

const wordsOf = (t) => t.replace(/\(.*?\)/g, '').trim().split(/\s+/).length;
/** Hinweise werden nach und nach freigegeben, vom groben zum feinen */
const hintList = (s) => [`Jahrzehnt: ${s.d}`, `Stil: ${s.g}`, `Der Titel hat ${wordsOf(s.t)} Wort${wordsOf(s.t) === 1 ? '' : 'e'}`, `Interpret beginnt mit „${s.a[0]}“`, `Titel beginnt mit „${s.t[0]}“`];
const MAXHINT = 5;
function load(gs) {
  gs.round++;
  gs.song = gs.deck[(gs.round - 1) % gs.deck.length];
  gs.buzzed = null;
  gs.locked = {};
  gs.res = null;
  gs.playId++;
  gs.phase = 'play';
}
// Kurze Verlierer-Songs (laufen ca. 6 Sekunden, nur mit Spotify)
const LOSER = [['Another One Bites the Dust', 'Queen'], ['Hit the Road Jack', 'Ray Charles'], ['Bye Bye Bye', '*NSYNC'], ['Highway to Hell', 'AC/DC']];
const query = (s) => ({ fielded: `track:${s.t} artist:${s.a}`, plain: `${s.t} ${s.a}` });

export default {
  id: 'songraten',
  name: 'Song-Raten',
  emoji: '🎵',
  color: '#1db954',
  tagline: 'Partylieder erkennen – der Host ist DJ. Mit Spotify oder von Hand abgespielt.',
  phones: 'optional',
  mixable: false,
  min: 2,
  max: 16,
  rules: [
    'Der Host ist DJ: Ein bekannter Partysong läuft (über Spotify in der App oder per Link in Spotify).',
    'Wer den Song erkennt, drückt auf „BUZZ“ (ohne Handy ruft er laut).',
    'Der DJ schaut die Lösung an und tippt „Richtig“ oder „Falsch“. Richtig: +1 Punkt und 2 Schlücke verteilen. Falsch: 1 Schluck und raus für diesen Song.',
    'Kennt keiner den Song, trinken alle 1. Mit dem Hinweis-Button gibt der DJ nach und nach Jahrzehnt, Stil, Wortanzahl und Anfangsbuchstaben preis.',
    'Der DJ rät nicht mit – er kennt ja die Lösung!',
  ],
  settings: [
    { key: 'rounds', label: 'Songs', def: 8, options: [{ v: 5, l: '5' }, { v: 8, l: '8' }, { v: 12, l: '12' }, { v: 20, l: '20' }] },
    { key: 'pool', label: 'Songs', def: 'all', options: [{ v: 'all', l: 'Alle' }, { v: 'de', l: 'Ballermann & Schlager' }, { v: 'intl', l: 'Internationale Hits' }] },
    { key: 'loser', label: 'Verlierer-Song', def: 'on', options: [{ v: 'on', l: 'An' }, { v: 'off', l: 'Aus' }] },
    { key: 'dj', label: 'Musik', def: 'auto', options: [{ v: 'auto', l: 'Spotify wenn verbunden' }, { v: 'manual', l: 'Ich spiele selbst ab' }] },
  ],
  init(ctx) {
    const gs = { ids: [...ctx.ids], deck: shuffle(SONGS.filter((x) => ctx.opts.pool === 'de' ? /🇩🇪|🇦🇹/.test(x.g) : ctx.opts.pool === 'intl' ? !/🇩🇪|🇦🇹/.test(x.g) : true)), rounds: Number(ctx.opts.rounds) || 8, dj: ctx.opts.dj, round: 0, playId: 0, scores: {}, hint: 0, wrongs: 0, loser: ctx.opts.loser !== 'off' };
    load(gs);
    return gs;
  },
  act(gs, a, ctx) {
    const host = ctx.isHost(a.from);
    if (a.type === 'buzz' && gs.phase === 'play') {
      if (!gs.ids.includes(a.from) || a.from === ctx.hostId || gs.locked[a.from]) return;
      gs.buzzed = a.from;
      gs.phase = 'guess';
    } else if (!host) return;
    else if (a.type === 'award' && (gs.phase === 'play' || gs.phase === 'guess') && gs.ids.includes(a.pid || gs.buzzed)) {
      const w = a.pid || gs.buzzed;
      gs.scores[w] = (gs.scores[w] || 0) + 1;
      gs.res = { winner: w };
      gs.phase = 'reveal';
    } else if (a.type === 'wrong' && gs.phase === 'guess') {
      ctx.drink(gs.buzzed, 1);
      gs.wrongs++;
      gs.locked[gs.buzzed] = 1;
      gs.buzzed = null;
      gs.phase = gs.ids.filter((id) => id !== ctx.hostId && !gs.locked[id]).length ? 'play' : 'reveal';
      if (gs.phase === 'reveal') gs.res = { winner: null };
    } else if (a.type === 'giveup' && (gs.phase === 'play' || gs.phase === 'guess')) {
      gs.ids.forEach((id) => ctx.drink(id, 1));
      gs.res = { winner: null };
      gs.phase = 'reveal';
    } else if (a.type === 'replay' && gs.phase !== 'reveal') gs.playId++;
    else if (a.type === 'hint') gs.hint = Math.min(MAXHINT, (gs.hint || 0) + 1);
    else if (a.type === 'next' && gs.phase === 'reveal') {
      gs.hint = 0;
      if (gs.round >= gs.rounds) gs.phase = 'end';
      else load(gs);
    }
  },
  // Lösung nur dem Host (DJ) schicken, bis sie aufgedeckt wird
  pub(gs, ctx, v) {
    const base = { ...gs, deck: [], hintTexts: hintList(gs.song).slice(0, gs.hint || 0) };
    return v === ctx.hostId || gs.phase === 'reveal' || gs.phase === 'end' ? base : { ...base, song: {} };
  },
  /** Wird vom Host-Handy nach jeder Änderung aufgerufen (Musik steuern) */
  fx(gs, st, api) {
    if (gs.phase === 'end') { if (!st.stopped) { st.stopped = true; if (api.sp.ready()) api.sp.pause().catch(() => {}); } return; }
    const spOn = gs.dj !== 'manual' && api.sp.ready();
    // Lustige Töne: falsch geraten, Siegerfanfare, Verlierer-Song wenn keiner den Song kannte
    if (gs.wrongs !== st.wrongs) { st.wrongs = gs.wrongs; if (gs.wrongs && gs.loser) api.sfx.sad(); }
    if (gs.phase === 'reveal' && st.reveal !== gs.round) {
      st.reveal = gs.round;
      if (gs.res?.winner) { api.sfx.fanfare(); if (spOn && st.paused) { st.paused = false; api.sp.resume().catch(() => {}); } }
      else if (gs.loser) {
        if (spOn) {
          const [t, a] = LOSER[Math.floor(Math.random() * LOSER.length)];
          api.sp.playQuery({ fielded: `track:${t} artist:${a}`, plain: `${t} ${a}` }).then(() => { clearTimeout(st.tm); st.tm = setTimeout(() => api.sp.pause().catch(() => {}), 6000); }).catch(() => api.sfx.sad());
        } else api.sfx.sad();
      }
      return;
    }
    if (!spOn) return;
    if (gs.playId !== st.playId) {
      clearTimeout(st.tm);
      st.playId = gs.playId;
      st.paused = false;
      api.status('⏳ Song wird gestartet …');
      api.sp.playQuery(query(gs.song)).then((tr) => tr && api.status('🎧 Läuft')).catch((e) => { api.status('⚠️ ' + api.sp.friendly(e)); });
    } else if (gs.phase === 'guess' && !st.paused) { st.paused = true; api.sp.pause().catch(() => {}); }
    else if (gs.phase !== 'guess' && gs.phase !== 'reveal' && st.paused) { st.paused = false; api.sp.resume().catch(() => {}); }
  },
  view(gs, ui) {
    const nm = (id) => `<b>${esc(ui.name(id))}</b>`;
    if (gs.phase === 'end') {
      const rank = [...gs.ids].sort((a, b) => (gs.scores[b] || 0) - (gs.scores[a] || 0));
      return `<div class="center-col"><h2>🎵 Endstand</h2><ul class="rank">${rank.map((id, i) => `<li class="${i === 0 ? 'good' : ''}"><span>${i === 0 ? '🏆 ' : ''}${esc(ui.name(id))}</span><span>${gs.scores[id] || 0} Punkte</span></li>`).join('')}</ul></div>`;
    }
    const s = gs.song;
    const tag = `<div class="turn-tag">Song ${gs.round}/${gs.rounds}</div>`;
    const hint = (gs.hintTexts || []).length ? `<ul class="hints">${gs.hintTexts.map((h) => `<li>💡 ${esc(h)}</li>`).join('')}</ul>` : '';
    if (gs.phase === 'reveal') {
      const w = gs.res.winner;
      return `<div class="card-stage">${tag}<div class="bigcard" style="--c:#1db954"><small>${esc(s.d)} · ${esc(s.g)}</small><p>${esc(s.t)}</p><span>${esc(s.a)}</span></div>
        <p class="resmsg">${w ? `🎉 ${nm(w)} hat es erkannt und verteilt ${ui.u(2)}!` : `Keiner hat es erkannt – alle trinken ${ui.u(1)}.`}</p>${ui.isHost ? '<button class="btn big" data-act="next">' + (gs.round >= gs.rounds ? 'Endstand' : 'Nächster Song') + '</button>' : waitHost}</div>`;
    }
    if (!ui.isHost) {
      const me = ui.me;
      const can = gs.phase === 'play' && gs.ids.includes(me) && !gs.locked[me];
      return `<div class="card-stage">${tag}<div class="vinyl ${gs.phase === 'play' ? 'spin' : ''}">🎵</div>${gs.phase === 'guess' ? `<h2>${nm(gs.buzzed)} darf raten!</h2>` : '<h3>Erkennst du den Song?</h3>'}
        <button class="btn big buzz" ${can ? 'data-act="buzz" data-fast' : 'disabled'}>${gs.locked[me] ? 'Für diesen Song raus' : gs.phase === 'guess' ? 'Warte …' : 'BUZZ!'}</button>${hint}</div>`;
    }
    // DJ-Ansicht
    const peek = !!ui.local.peek;
    const q = encodeURIComponent(`${s.t} ${s.a}`);
    const musicLine = gs.dj === 'manual' || !ui.spReady ? `<a class="btn" target="_blank" rel="noopener" href="https://open.spotify.com/search/${q}">▶ In Spotify suchen &amp; abspielen</a>` : `<p class="muted">${esc(ui.spStatus || '🎧 Spotify')}</p><button class="btn" data-do="spPlay">▶ Song neu starten</button>`;
    return `<div class="card-stage">${tag}<div class="vinyl ${gs.phase === 'play' ? 'spin' : ''}">🎧</div><h3>Du bist DJ</h3>
      ${gs.phase === 'guess' ? `<h2>${nm(gs.buzzed)} rät!</h2>` : '<p class="muted">Warte auf den Buzzer oder Zuruf …</p>'}
      <button class="btn" data-do="peek">${peek ? `🙈 ${esc(s.t)} – ${esc(s.a)}` : '👁 Lösung ansehen (nur du!)'}</button>${musicLine}
      ${gs.phase === 'guess' ? '<div class="row2"><button class="btn big" data-act="award">✔ Richtig</button><button class="btn big alt" data-act="wrong">✘ Falsch</button></div>' : `<div class="chips">${gs.ids.filter((id) => id !== ui.hostId && !gs.locked[id]).map((id) => `<button class="chip" data-act="award" data-p='${JSON.stringify({ pid: id })}'>✔ ${esc(ui.name(id))}</button>`).join('')}</div>`}
      <div class="row2"><button class="btn" data-act="replay">🔁 Nochmal</button><button class="btn" data-act="hint" ${(gs.hint || 0) >= MAXHINT ? 'disabled' : ''}>💡 Hinweis ${(gs.hint || 0)}/${MAXHINT}</button></div>${hint}
      <button class="btn alt" data-act="giveup">Keiner weiß es</button></div>`;
  },
};
