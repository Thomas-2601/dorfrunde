// Mikrofon- und Ton-Helfer für Klatsch- und Lautstärke-Spiele. Läuft komplett im Browser, nichts wird aufgezeichnet oder gesendet.
let actx = null, stream = null, an = null, buf = null;

const getCtx = () => (actx ||= new (window.AudioContext || window.webkitAudioContext)());

/** Mikrofon einschalten (fragt nach Erlaubnis). true bei Erfolg. */
export async function micOn() {
  if (an) return true;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    const c = getCtx();
    await c.resume();
    const src = c.createMediaStreamSource(stream);
    an = c.createAnalyser();
    an.fftSize = 1024;
    src.connect(an);
    buf = new Float32Array(an.fftSize);
    return true;
  } catch { micOff(); return false; }
}
export function micOff() {
  try { stream?.getTracks().forEach((t) => t.stop()); } catch {}
  stream = null; an = null; buf = null;
}
/** Aktueller Spitzenpegel 0..1 */
export function level() {
  if (!an) return 0;
  an.getFloatTimeDomainData(buf);
  let m = 0;
  for (let i = 0; i < buf.length; i++) { const a = Math.abs(buf[i]); if (a > m) m = a; }
  return m;
}
/** Erkennt Klatscher (Pegelspitzen). onClap(zeitstempel). Gibt eine Stop-Funktion zurück. */
export function listenClaps(onClap, onLevel) {
  let last = -1e9, base = 0.02, on = true;
  const loop = () => {
    if (!on) return;
    const l = level(), t = performance.now();
    onLevel?.(l);
    if (l > Math.max(0.2, base * 5) && t - last > 150) { last = t; onClap(t); }
    base = base * 0.97 + l * 0.03;
    requestAnimationFrame(loop);
  };
  loop();
  return () => { on = false; };
}
/** Misst die lauteste Stelle in ms Millisekunden */
export function measurePeak(ms, onTick) {
  return new Promise((res) => {
    let peak = 0;
    const t0 = performance.now();
    const loop = () => {
      const l = level();
      if (l > peak) peak = l;
      const el = performance.now() - t0;
      onTick?.(l, peak, el);
      if (el < ms) requestAnimationFrame(loop); else res(peak);
    };
    loop();
  });
}
/** Kurzer Ton (Metronom/Vorspielen) */
export function beep(freq = 880, ms = 80) {
  try {
    const c = getCtx();
    c.resume?.();
    const o = c.createOscillator(), g = c.createGain();
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.4, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + ms / 1000);
    o.connect(g).connect(c.destination);
    o.start();
    o.stop(c.currentTime + ms / 1000);
  } catch {}
}
