// Netzwerk: Host-Handy ist der "Server", alle anderen verbinden sich per WebRTC (PeerJS).
// Vermittlung läuft über den kostenlosen PeerJS-Broker; Spieldaten gehen direkt von Handy zu Handy.
import { makeCode } from './util.js';

const PREFIX = 'dorfrunde-v1-';

export class HostNet {
  /** cb: { join(msg)->pid|null, act(pid,a), leave(pid), status(s) } */
  constructor(code, cb) {
    this.code = code;
    this.cb = cb;
    this.conns = new Map();
    this.peer = null;
    this.status = 'idle';
  }
  _set(s) {
    this.status = s;
    this.cb.status?.(s);
  }
  open() {
    return new Promise((resolve, reject) => {
      let tries = 0;
      const attempt = () => {
        const peer = new window.Peer(PREFIX + this.code, { debug: 0 });
        this.peer = peer;
        this._set('connecting');
        peer.on('open', () => {
          this._set('open');
          resolve(this.code);
        });
        peer.on('error', (e) => {
          if (e.type === 'unavailable-id' && tries++ < 6) {
            peer.destroy();
            this.code = makeCode();
            this.cb.codeChanged?.(this.code);
            attempt();
          } else if (this.status !== 'open') {
            this._set('error');
            reject(e);
          } // Fehler im laufenden Betrieb: ignorieren, Verbindungen laufen weiter
        });
        peer.on('disconnected', () => {
          // Verbindung zum Broker verloren (z.B. Handy im Standby) -> neu anmelden
          this._set('connecting');
          setTimeout(() => !peer.destroyed && peer.reconnect(), 1500);
        });
        peer.on('connection', (conn) => this._onConn(conn));
      };
      attempt();
    });
  }
  _onConn(conn) {
    conn.on('data', (msg) => {
      if (!msg || typeof msg !== 'object') return;
      if (msg.t === 'join') {
        const pid = this.cb.join(msg);
        if (!pid) {
          conn.send({ t: 'full' });
          return;
        }
        const old = this.conns.get(pid);
        this.conns.set(pid, conn);
        conn.__pid = pid;
        if (old && old !== conn) old.close();
        conn.send({ t: 'welcome', pid });
        this.cb.joined?.(pid);
      } else if (msg.t === 'act' && conn.__pid) {
        this.cb.act(conn.__pid, msg.a);
      }
    });
    const gone = () => {
      const pid = conn.__pid;
      if (pid && this.conns.get(pid) === conn) {
        this.conns.delete(pid);
        this.cb.leave(pid);
      }
    };
    conn.on('close', gone);
    conn.on('error', gone);
  }
  /** snapFn(pid) liefert den Schnappschuss für genau diesen Spieler */
  broadcast(snapFn) {
    for (const [pid, c] of this.conns) if (c.open) c.send({ t: 'snap', snap: snapFn(pid) });
  }
  kick(pid) {
    const c = this.conns.get(pid);
    if (c) {
      c.send({ t: 'kick' });
      setTimeout(() => c.close(), 200);
    }
  }
  reconnectIfNeeded() {
    if (this.peer && this.peer.disconnected && !this.peer.destroyed) this.peer.reconnect();
  }
  close() {
    this.peer?.destroy();
    this.conns.clear();
    this._set('idle');
  }
}

export class ClientNet {
  /** cb: { snap(s), status('connecting'|'open'|'lost'), kick() } */
  constructor(cb) {
    this.cb = cb;
    this.conn = null;
    this.peer = null;
    this.closed = false;
    this.params = null;
  }
  /** Erster Verbindungsaufbau; Promise -> pid, Fehler: 'not-found' | 'timeout' | 'full' | 'network' */
  connect(code, name, pid) {
    this.params = { code, name, pid };
    return this._connect();
  }
  _connect() {
    const { code, name, pid } = this.params;
    this._teardown();
    this.cb.status?.('connecting');
    return new Promise((resolve, reject) => {
      let done = false;
      const fail = (err) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        reject(new Error(err));
      };
      const timer = setTimeout(() => fail('timeout'), 14000);
      const peer = new window.Peer({ debug: 0 });
      this.peer = peer;
      peer.on('error', (e) => fail(e.type === 'peer-unavailable' ? 'not-found' : 'network'));
      peer.on('open', () => {
        const conn = peer.connect(PREFIX + code, { reliable: true });
        this.conn = conn;
        conn.on('open', () => conn.send({ t: 'join', name, pid }));
        conn.on('data', (m) => {
          if (!m) return;
          if (m.t === 'welcome' && !done) {
            done = true;
            clearTimeout(timer);
            this.params.pid = m.pid;
            this.cb.status?.('open');
            resolve(m.pid);
          } else if (m.t === 'full') fail('full');
          else if (m.t === 'snap') this.cb.snap(m.snap);
          else if (m.t === 'kick') {
            this.closed = true;
            this.cb.kick?.();
          }
        });
        conn.on('close', () => this.conn === conn && this._lost());
        conn.on('error', () => this.conn === conn && this._lost());
      });
    });
  }
  _lost() {
    if (this.closed) return;
    this.cb.status?.('lost');
    clearTimeout(this._retry);
    this._retry = setTimeout(() => this.retryNow(), 2500);
  }
  retryNow() {
    if (this.closed) return;
    clearTimeout(this._retry);
    this._connect().catch(() => this._lost());
  }
  _teardown() {
    try { this.conn?.close(); } catch {}
    try { this.peer?.destroy(); } catch {}
    this.conn = this.peer = null;
  }
  send(a) {
    if (this.conn?.open) this.conn.send({ t: 'act', a });
  }
  close() {
    this.closed = true;
    clearTimeout(this._retry);
    this._teardown();
  }
}
