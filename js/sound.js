// Kleine Töne für Spiele (z. B. Merk-Meister). Läuft über Web Audio, keine Dateien nötig.
let actx = null;
export const TONES = [262, 330, 392, 523]; // C, E, G, hohes C – klingen zusammen angenehm

export function tone(freq, ms = 280, type = 'sine') {
  try {
    actx ||= new (window.AudioContext || window.webkitAudioContext)();
    actx.resume?.();
    const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime;
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.35, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
    o.connect(g).connect(actx.destination);
    o.start(t);
    o.stop(t + ms / 1000 + 0.05);
  } catch {}
}

const seq = (notes, type = 'sawtooth', gap = 0.22) => notes.forEach(([f, ms], i) => setTimeout(() => tone(f, ms, type), i * gap * 1000));
/** Trauer-Posaune: wah wah wah waaah */
export const sadTrombone = () => seq([[233, 330], [220, 330], [208, 330], [196, 900]], 'sawtooth', 0.38);
/** Kleine Fanfare */
export const fanfare = () => seq([[392, 160], [523, 160], [659, 160], [784, 520]], 'square', 0.14);
export const pop = () => tone(880, 90, 'triangle');
