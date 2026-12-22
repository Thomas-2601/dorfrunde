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
    if (player || sdkTried) return;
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
  async playQuery(query) {
    await sp.initPlayer();
    let res = await sp.api('GET', '/search?type=track&limit=1&q=' + encodeURIComponent(query.fielded));
    let tr = res.tracks?.items?.[0];
    if (!tr) { res = await sp.api('GET', '/search?type=track&limit=1&q=' + encodeURIComponent(query.plain)); tr = res.tracks?.items?.[0]; }
    if (!tr) throw new Error('Song nicht gefunden');
    await sp.api('PUT', '/me/player/play' + (deviceId ? '?device_id=' + deviceId : ''), { uris: [tr.uri] });
    return tr;
  },
  pause: () => sp.api('PUT', '/me/player/pause' + (deviceId ? '?device_id=' + deviceId : '')),
  resume: () => sp.api('PUT', '/me/player/play' + (deviceId ? '?device_id=' + deviceId : '')),
  friendly(e) {
    if (e.status === 404) return 'Kein Spotify-Gerät aktiv: Öffne die Spotify-App auf diesem Handy, starte kurz einen Song und versuche es nochmal.';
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
