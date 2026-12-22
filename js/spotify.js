// Optionale Spotify-Anbindung nur für das Spiel "Song-Raten" (Host-Handy).
// Ohne eigenen Server: OAuth mit PKCE direkt im Browser. Voraussetzungen: Spotify Premium und eine eigene Spotify-App (Client-ID).
// Spotify-Client-IDs sind nicht geheim. Tokens bleiben nur in diesem Browser (localStorage).
// Hier die Client-ID der eigenen Spotify-App eintragen (nicht geheim). Dann genügt später ein Klick auf "Anmelden".
export const DEFAULT_CLIENT_ID = '8300c99c6976434397d39fabcda0dd1e';
const K = { client: 'dr.sp.client', tok: 'dr.sp.tok', ver: 'dr.sp.ver' };
const SCOPES = 'streaming user-read-email user-read-private user-read-playback-state user-modify-playback-state';
const get = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const set = (k, v) => localStorage.setItem(k, JSON.stringify(v));

const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const redirectUri = () => location.origin + location.pathname;

let deviceId = null;
let player = null;
let sdkTried = false;
let gen = 0;
// Auf Handys/Tablets kann der Browser selbst keinen Spotify-Ton ausgeben (Web Playback SDK) – dort läuft alles über die Spotify-App
const MOBILE = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));
let chain = Promise.resolve();

export const sp = {
  redirectUri,
  clientId: () => get(K.client) || DEFAULT_CLIENT_ID,
  builtIn: () => !!DEFAULT_CLIENT_ID,
  setClientId: (id) => set(K.client, String(id).trim()),
  ready: () => !!get(K.tok)?.refresh || !!get(K.tok)?.access,
  logout() { localStorage.removeItem(K.tok); try { player?.disconnect(); } catch {} player = null; deviceId = null; },

  async login() {
    const id = sp.clientId();
    if (!id) throw new Error('Keine Client-ID gespeichert');
    const arr = crypto.getRandomValues(new Uint8Array(48));
    const verifier = b64(arr);
    sessionStorage.setItem(K.ver, verifier);
    const challenge = b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
    const q = new URLSearchParams({ client_id: id, response_type: 'code', redirect_uri: redirectUri(), code_challenge_method: 'S256', code_challenge: challenge, scope: SCOPES });
    location.href = 'https://accounts.spotify.com/authorize?' + q;
  },
  /** Beim App-Start aufrufen: schließt die Anmeldung ab, falls wir von Spotify zurückkommen. */
  async finishLogin() {
    const p = new URLSearchParams(location.search);
    const code = p.get('code');
    if (!code && !p.get('error')) return null;
    history.replaceState(null, '', location.pathname + location.hash);
    if (p.get('error')) return { ok: false, error: p.get('error') };
    const verifier = sessionStorage.getItem(K.ver);
    if (!verifier) return { ok: false, error: 'Anmeldung abgelaufen – bitte nochmal' };
    const r = await tokenReq({ grant_type: 'authorization_code', code, redirect_uri: redirectUri(), client_id: sp.clientId(), code_verifier: verifier });
    return r ? { ok: true } : { ok: false, error: 'Token-Abruf fehlgeschlagen' };
  },

  async token() {
    const t = get(K.tok);
    if (!t) throw new Error('Nicht bei Spotify angemeldet');
    if (t.exp > Date.now() + 30000) return t.access;
    if (!t.refresh) throw new Error('Spotify-Sitzung abgelaufen');
    const ok = await tokenReq({ grant_type: 'refresh_token', refresh_token: t.refresh, client_id: sp.clientId() });
    if (!ok) throw new Error('Spotify-Sitzung abgelaufen – neu anmelden');
    return get(K.tok).access;
  },
  async api(method, path, body) {
    const res = await fetch('https://api.spotify.com/v1' + path, {
      method,
      headers: { Authorization: 'Bearer ' + (await sp.token()), ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.status === 204) return {};
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const e = new Error(data?.error?.message || 'Spotify-Fehler ' + res.status);
      e.status = res.status;
      throw e;
    }
    return data;
  },
  /** Browser selbst als Spotify-Gerät registrieren (klappt nicht auf iPhone) – sonst wird ein aktives Gerät genutzt */
  async initPlayer() {
    if (player || sdkTried || MOBILE) return;
    sdkTried = true;
    await new Promise((resolve) => {
      window.onSpotifyWebPlaybackSDKReady = () => {
        player = new window.Spotify.Player({ name: 'Dorfrunde', getOAuthToken: (cb) => sp.token().then(cb).catch(() => cb('')), volume: 0.8 });
        player.addListener('ready', ({ device_id }) => { deviceId = device_id; resolve(); });
        player.addListener('not_ready', () => { deviceId = null; });
        player.connect().then((ok) => !ok && resolve());
        setTimeout(resolve, 6000);
      };
      const s = document.createElement('script');
      s.src = 'https://sdk.scdn.co/spotify-player.js';
      s.onerror = resolve;
      document.head.appendChild(s);
    });
  },
  activate() { try { player?.activateElement(); } catch {} },
  /** Suchen + abspielen. Aufrufe werden hintereinander abgearbeitet, ein neuer Song überholt veraltete Anfragen. */
  playQuery(query) {
    const my = ++gen;
    const run = async () => {
      if (my !== gen) return null; // inzwischen wurde ein neuerer Song angefordert
      await sp.initPlayer();
      const tr = await sp.findTrack(query);
      if (my !== gen) return null;
      await sp.playUri(tr.uri);
      return tr;
    };
    chain = chain.catch(() => {}).then(run);
    return chain;
  },
  async findTrack(query) {
    for (const q of [query.fielded, query.plain]) {
      const res = await sp.api('GET', '/search?type=track&limit=1&q=' + encodeURIComponent(q));
      const tr = res.tracks?.items?.[0];
      if (tr) return tr;
    }
    throw new Error('Song nicht gefunden');
  },
  /** Spielt auf dem Browser-Gerät, sonst auf dem aktiven Gerät; findet notfalls selbst ein Gerät und holt es nach vorn. */
  async playUri(uri) {
    const body = { uris: [uri] };
    const tryPlay = (dev) => sp.api('PUT', '/me/player/play' + (dev ? '?device_id=' + dev : ''), body);
    if (deviceId) {
      try { return await tryPlay(deviceId); } catch (e) { if (e.status !== 404 && e.status !== 502) throw e; }
    }
    // Gerät suchen: echtes Gerät (Spotify-App), nie der stumme Browser-Eintrag "Dorfrunde" auf Handys
    const all = (await sp.api('GET', '/me/player/devices')).devices || [];
    const list = MOBILE ? all.filter((d) => d.name !== 'Dorfrunde') : all;
    const dev = list.find((d) => d.is_active) || list.find((d) => d.type === 'Smartphone') || list[0];
    if (!dev) { const e = new Error('Kein Gerät'); e.status = 404; throw e; }
    if (!dev.is_active) {
      await sp.api('PUT', '/me/player', { device_ids: [dev.id], play: false });
      await new Promise((r) => setTimeout(r, 600));
    }
    return tryPlay(dev.id);
  },
  pause: () => sp.api('PUT', '/me/player/pause' + (deviceId ? '?device_id=' + deviceId : '')).catch(() => {}),
  resume: () => sp.api('PUT', '/me/player/play' + (deviceId ? '?device_id=' + deviceId : '')),
  friendly(e) {
    if (e.status === 404) return 'Kein Spotify-Gerät gefunden: Öffne die Spotify-App, starte kurz einen Song und tippe dann hier auf „Song starten“.';
    if (e.status === 403) return 'Spotify lehnt das ab (Premium nötig oder Nutzer nicht in deiner Spotify-App freigegeben).';
    return e.message || 'Spotify-Fehler';
  },
};

async function tokenReq(params) {
  try {
    const res = await fetch('https://accounts.spotify.com/api/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(params) });
    if (!res.ok) return false;
    const d = await res.json();
    const old = get(K.tok);
    set(K.tok, { access: d.access_token, refresh: d.refresh_token || old?.refresh, exp: Date.now() + d.expires_in * 1000 });
    return true;
  } catch { return false; }
}
