// Gemeinsame HTML-Bausteine für Spiele
export const waitHost = '<p class="muted">Warte auf den Host …</p>';
export const nextBtn = (ui, txt, act = 'next') => (ui.isHost ? `<button class="btn big" data-act="${act}">${txt}</button>` : waitHost);
export const keypad = (ui, okAct, okLabel = 'Abschicken') => {
  const v = ui.local.num || '';
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0'].map((k) => `<button class="key" data-key="${k}">${k === 'del' ? '⌫' : k}</button>`).join('');
  return `<div class="numdisp">${v || '–'}</div><div class="keypad">${keys}<button class="key ok" ${v ? `data-act="${okAct}" data-num` : 'disabled'}>${okLabel}</button></div>`;
};
export const rows = (items) => `<ul class="rank">${items.join('')}</ul>`;
