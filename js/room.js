// Raum = Wahrheit des Spiels. Läuft NUR auf dem Host-Handy (oder im Offline-Modus).
// Kein DOM, kein Netz -> in Node testbar.
import { GAMES, getGame } from './games/index.js';
import { shuffle, pick, rnd, uid, unitText } from './util.js';

export const DEFAULT_SETTINGS = { unit: 'Schluck', level: 2, intensity: 1 };
/** Härte-Faktor auf Mengen anwenden (0 bleibt 0, sonst mindestens 1) */
export const scaleN = (n, k = 1) => (n <= 0 ? 0 : Math.max(1, Math.round(n * k)));
export const INTENSITIES = [[0.5, '😇 Zahm'], [1, '🍺 Normal'], [2, '🔥 Hart'], [3, '☠️ Wahnsinn']];
export const MAX_PLAYERS = 16;
export const COLORS = ['#ef4444', '#3b82f6', '#22c55e', '#eab308', '#a855f7', '#f97316', '#06b6d4', '#ec4899', '#84cc16', '#14b8a6', '#f43f5e', '#6366f1', '#d97706', '#10b981', '#8b5cf6', '#64748b'];

export class Room {
  constructor({ code = '', settings = {}, timers = { set: (f, ms) => setTimeout(f, ms), clear: (t) => clearTimeout(t) }, now = () => Date.now() } = {}) {
    this.code = code;
    this.players = []; // {id,name,phone,online,host}
    this.hostId = null;
    this.sips = {};
    this.settings = { ...DEFAULT_SETTINGS, ...settings };
    this.gameId = null;
    this.gs = null;
    this.opts = {};
    this.gp = []; // Spieler-IDs, die beim Start des Spiels dabei waren
    this.run = 0;
    this.mix = null; // {queue:[ids], i}
    this.party = null; // {n, i, hist:[ids]}
    this.partyEnded = false;
    this.seq = 0;
    this._subs = new Set();
    this._timers = new Map(); // Timer-Handle -> {at, name, data}
    this.paused = false;
    this._frozen = [];
    this._t = timers;
    this.now = now;
  }

  subscribe(fn) {
    this._subs.add(fn);
    return () => this._subs.delete(fn);
  }
  emit() {
    this.seq++;
    for (const fn of this._subs) fn(this);
  }

  // ---- Spieler ----
  _uniqueName(name) {
    name = String(name || '').trim().slice(0, 16) || 'Spieler';
    let n = name, i = 2;
    while (this.players.some((p) => p.name.toLowerCase() === n.toLowerCase())) n = `${name} ${i++}`;
    return n;
  }
  addPlayer({ name, phone = true, host = false, id = uid() }) {
    if (this.players.length >= MAX_PLAYERS) return null;
    const p = { id, name: this._uniqueName(name), phone, online: true, host, color: this._freeColor() };
    this.players.push(p);
    if (host) this.hostId = id;
    this.emit();
    return p;
  }
  _freeColor() { return COLORS.find((c) => !this.players.some((p) => p.color === c)) || COLORS[this.players.length % COLORS.length]; }
  /** Handy-Spieler tritt bei oder verbindet sich neu (gleiche id). */
  joinPhone({ id, name }) {
    const ex = id && this.players.find((p) => p.id === id && p.phone && !p.host);
    if (ex) {
      ex.online = true;
      this.emit();
      return ex;
    }
    return this.addPlayer({ name, phone: true });
  }
  setOnline(id, online) {
    const p = this.players.find((x) => x.id === id);
    if (p && !p.host && p.online !== online) {
      p.online = online;
      this.emit();
    }
  }
  removePlayer(id) {
    if (id === this.hostId) return;
    this.players = this.players.filter((p) => p.id !== id);
    this.emit();
  }
  setSettings(s) {
    Object.assign(this.settings, s);
    this.emit();
  }
  resetSips() {
    this.sips = {};
    this.emit();
  }

  // ---- Spiele ----
  /** Alle Spieler ohne Handy dürfen mit, wenn das Spiel Hotseat/nacheinander kann. */
  _allLocal(game, opts = {}) {
    if (game.hotseat) return true;
    if (!game.seq) return false;
    const mode = opts.mode ?? (game.settings || []).find((x) => x.key === 'mode')?.def;
    return mode === 'seq' || (mode === 'auto' && this.players.some((p) => !p.phone));
  }
  activePlayers(game, opts = {}) {
    const local = this._allLocal(game, opts);
    return this.players.filter((p) => p.online && (game.phones !== 'required' || p.phone || local));
  }
  canStart(id, opts = {}) {
    const g = getGame(id);
    if (!g) return { ok: false, reason: 'Unbekanntes Spiel' };
    const n = this.activePlayers(g, opts).length;
    if (n < g.min) {
      const why = g.phones === 'required' && !this._allLocal(g, opts) ? `Mindestens ${g.min} Spieler mit eigenem Handy nötig` : `Mindestens ${g.min} Spieler nötig`;
      return { ok: false, reason: why };
    }
    if (g.max && n > g.max) return { ok: false, reason: `Höchstens ${g.max} Spieler` };
    return { ok: true, n };
  }
  startGame(id, opts = {}) {
    const g = getGame(id);
    if (!g) return { ok: false, reason: 'Unbekanntes Spiel' };
    const full = { ...Object.fromEntries((g.settings || []).map((x) => [x.key, x.def])), ...opts };
    const chk = this.canStart(id, full);
    if (!chk.ok) return chk;
    this._clearTimers();
    this.paused = false;
    this.partyEnded = false;
    this.gameId = id;
    this.run++;
    this.opts = full;
    this.gp = this.activePlayers(g, full).map((p) => p.id);
    this.gs = g.init(this._ctx());
    this.emit();
    return { ok: true };
  }
  /** Zufälliges startbares Spiel (optional nur aus ids) */
  randomGame(ids = null) {
    const c = GAMES.filter((g) => !g.hidden &&  (!ids || ids.includes(g.id)) && g.id !== this.gameId && this.canStart(g.id).ok);
    return c.length ? pick(c).id : null;
  }
  startMix(count = 5) {
    const c = shuffle(GAMES.filter((g) => !g.hidden && g.mixable !== false && this.canStart(g.id).ok).map((g) => g.id)).slice(0, count);
    if (!c.length) return { ok: false, reason: 'Kein Spiel passt zur Spielerzahl' };
    this.mix = { queue: c, i: 0 };
    return this.nextMix();
  }
  nextMix() {
    if (!this.mix) return { ok: false };
    if (this.mix.i >= this.mix.queue.length) { this.stopGame(); return { ok: true, done: true }; }
    const id = this.mix.queue[this.mix.i++];
    const g = getGame(id);
    const opts = Object.fromEntries((g.settings || []).filter((x) => x.key === 'rounds').map((x) => [x.key, x.options[0].v]));
    const r = this.startGame(id, opts);
    return r.ok ? r : this.nextMix(); // nicht startbar -> überspringen
  }
  // ---- Party-Modus: Glücksrad -> Spiel oder Ereignis -> Glücksrad ... ----
  startParty(n = 12) {
    this.party = { n, i: 0, hist: [] };
    this.partyEnded = false;
    this.mix = null;
    return this.partyNext();
  }
  partyNext() {
    const P = this.party;
    if (!P) return { ok: false };
    if (P.i >= P.n) { this.party = null; this.partyEnded = true; this.stopGame(); return { ok: true, done: true }; }
    P.i++;
    const recent = P.hist.slice(-4);
    const cands = GAMES.filter((g) => !g.hidden && g.mixable !== false && !recent.includes(g.id) && this.canStart(g.id).ok);
    const nextGame = cands.length ? pick(cands).id : null;
    if (nextGame) P.hist.push(nextGame);
    let recap = null;
    if (P.mark) {
      recap = { game: P.markGame, d: Object.fromEntries(this.players.map((p) => [p.id, (this.sips[p.id] || 0) - (P.mark[p.id] || 0)])) };
      P.mark = null;
    }
    return this.startGame('partyrad', { nextGame, step: P.i, steps: P.n, recap });
  }
  _afterWheel() {
    const gs = this.gs;
    if (!this.party) return;
    if (gs.outcome.kind === 'game' && gs.nextGame) {
      const g = getGame(gs.nextGame);
      const opts = Object.fromEntries((g.settings || []).filter((x) => x.key === 'rounds').map((x) => [x.key, x.options[0].v]));
      const r = this.startGame(gs.nextGame, opts);
      if (!r.ok) this.partyNext();
      else { this.party.mark = { ...this.sips }; this.party.markGame = gs.nextGame; }
    } else this.partyNext();
  }
  /** Spieler, deren geheime Eingabe gerade gebraucht wird (für Ein-Handy-Weitergabe) */
  pendingIds() {
    const g = this.gameId && getGame(this.gameId);
    if (!g?.pending) return [];
    try { return g.pending(this.gs, this._ctx()) || []; } catch { return []; }
  }
  /** Gibt es Spieler ohne Handy im laufenden Spiel? */
  hasLocal() {
    return this.gp.some((id) => this.players.find((p) => p.id === id && !p.phone));
  }
  stopGame() {
    this.mix = null;
    if (!this.partyEnded) this.party = null;
    this.paused = false;
    this._clearTimers();
    this.gameId = null;
    this.gs = null;
    this.gp = [];
    this.emit();
  }
  /** Pause: Aktionen werden ignoriert, laufende Timer halten an und laufen mit der Restzeit weiter. */
  pause() {
    if (!this.gameId || this.paused) return;
    this.paused = true;
    const t = this.now();
    this._frozen = [...this._timers.values()].map((x) => ({ ...x, left: Math.max(0, x.at - t) }));
    for (const h of this._timers.keys()) this._t.clear(h);
    this._timers.clear();
    this.emit();
  }
  resume() {
    if (!this.paused) return;
    this.paused = false;
    const list = this._frozen;
    this._frozen = [];
    const ctx = this._ctx();
    for (const x of list) ctx.after(x.left, x.name, x.data);
    this.emit();
  }
  dispatch(from, action) {
    if (!this.gameId || this.paused || !action || typeof action !== 'object') return;
    if (!this.players.some((p) => p.id === from)) return;
    this._act({ ...action, from });
  }
  _act(a) {
    const g = getGame(this.gameId);
    try {
      g.act(this.gs, a, this._ctx());
    } catch (e) {
      console.error('Spiel-Fehler', e);
      return;
    }
    if (this.gameId === 'partyrad' && this.gs?.leave) { this._afterWheel(); return; }
    this.emit();
  }
  _clearTimers() {
    for (const t of this._timers.keys()) this._t.clear(t);
    this._timers.clear();
    this._frozen = [];
  }
  _ctx() {
    const room = this;
    return {
      players: this.gp.map((id) => this.players.find((p) => p.id === id)).filter(Boolean),
      ids: this.gp,
      hostId: this.hostId,
      settings: this.settings,
      opts: this.opts,
      now: () => this.now(),
      rnd, pick, shuffle,
      isHost: (id) => id === room.hostId,
      online: (id) => !!room.players.find((p) => p.id === id && p.online),
      name: (id) => room.players.find((p) => p.id === id)?.name ?? '?',
      k: room.settings.intensity || 1,
      n: (n) => scaleN(n, room.settings.intensity || 1),
      u: (n) => unitText(scaleN(n, room.settings.intensity || 1), room.settings.unit),
      drink(id, n = 1) {
        room.sips[id] = (room.sips[id] || 0) + scaleN(n, room.settings.intensity || 1);
      },
      after(ms, name, data = {}) {
        const run = room.run;
        const t = room._t.set(() => {
          room._timers.delete(t);
          if (room.run !== run || !room.gameId || room.paused) return; // veraltet (anderes Spiel)
          room._act({ type: 'timer', name, from: null, ...data });
        }, ms);
        room._timers.set(t, { at: room.now() + ms, name, data });
      },
    };
  }

  /** Schnappschuss für einen Spieler (viewer): Spiele mit pub() können Geheimes pro Spieler ausblenden. */
  snapshot(viewer = null) {
    const g = this.gameId && getGame(this.gameId);
    const gs = g ? (g.pub ? g.pub(this.gs, this._ctx(), viewer) : this.gs) : null;
    return JSON.parse(
      JSON.stringify({
        seq: this.seq, code: this.code, hostId: this.hostId, settings: this.settings,
        players: this.players, sips: this.sips, gameId: this.gameId, run: this.run,
        opts: this.opts, gp: this.gp, paused: this.paused, mix: this.mix ? { i: this.mix.i, n: this.mix.queue.length } : null, party: this.party ? { i: this.party.i, n: this.party.n } : null, partyEnded: this.partyEnded, gs,
      })
    );
  }

  // ---- Speichern/Wiederherstellen (Lobby-Daten, nicht das laufende Spiel) ----
  toSave() {
    return { code: this.code, players: this.players.map(({ id, name, phone, host, color }) => ({ id, name, phone, host, color })), sips: this.sips, settings: this.settings };
  }
  static restore(d, extra = {}) {
    const r = new Room({ code: d.code, settings: d.settings, ...extra });
    r.sips = d.sips || {};
    for (const p of d.players || []) {
      r.players.push({ ...p, color: p.color || r._freeColor(), online: p.host || !p.phone });
      if (p.host) r.hostId = p.id;
    }
    return r;
  }
}
