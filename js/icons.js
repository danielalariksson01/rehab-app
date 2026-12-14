/* Inline SVG icons used across the app. */
const ICON = {
  person: (c = '#0b5d1e') => `<svg viewBox="0 0 32 32" fill="${c}"><circle cx="16" cy="11" r="7.5"/><path d="M3 30c0-6.5 5.8-10 13-10s13 3.5 13 10z"/></svg>`,
  check: (c = '#fff') => `<svg viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`,
  pencil: (c = '#111') => `<svg viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2.4" stroke-linecap="round"><path d="M4 20l2-6L17 3l4 4L10 18z" fill="${c}"/><path d="M4 20l3-1"/></svg>`,
  trash: (c = '#e53935') => `<svg viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M5 6l1 15h12l1-15"/><path d="M10 10v8M14 10v8"/></svg>`,
  closeRed: () => `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="18" fill="#f23b3b" stroke="#c61f1f" stroke-width="1"/><path d="M12 12l16 16M28 12L12 28" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/></svg>`,
  closeSmall: () => `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#f23b3b"/><path d="M8.5 8.5l7 7M15.5 8.5l-7 7" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/></svg>`,
  search: () => `<svg viewBox="0 0 24 24" fill="none" stroke="#bbb" stroke-width="2"><circle cx="10" cy="10" r="6.5"/><path d="M15 15l6 6" stroke-linecap="round"/></svg>`,
  share: (c = '#0b5d1e') => `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3M7 8l5-5 5 5"/><path d="M5 12v8h14v-8"/></svg>`,
  bin: (c = '#d32626') => `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="1.8" stroke-linecap="round"><rect x="5" y="6" width="14" height="15" rx="1"/><path d="M3 6h18M9 6V3h6v3M9 10v7M12 10v7M15 10v7"/></svg>`,
  bluetooth: () => `<svg width="16" height="18" viewBox="0 0 24 24" fill="none" stroke="#111" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7l10 10-5 5V2l5 5L7 17"/></svg>`,
  play: () => `<svg viewBox="0 0 24 24" width="16" height="16"><path d="M7 4l13 8-13 8z" fill="#111"/></svg>`,
  pause: () => `<svg viewBox="0 0 24 24" width="16" height="16"><rect x="6" y="4" width="4" height="16" fill="#111"/><rect x="14" y="4" width="4" height="16" fill="#111"/></svg>`,
  replay: () => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#111" stroke-width="2" stroke-linecap="round"><path d="M4 12a8 8 0 1 0 2.5-5.8"/><path d="M4 4v5h5"/></svg>`
};

/* Draws a QR-like code (decorative, for the BankID screen). */
function qrSvg() {
  const n = 25, cell = 4;
  let seed = 7;
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  const finder = (x, y) =>
    `<rect x="${x * cell}" y="${y * cell}" width="${7 * cell}" height="${7 * cell}" fill="#000"/>` +
    `<rect x="${(x + 1) * cell}" y="${(y + 1) * cell}" width="${5 * cell}" height="${5 * cell}" fill="#fff"/>` +
    `<rect x="${(x + 2) * cell}" y="${(y + 2) * cell}" width="${3 * cell}" height="${3 * cell}" fill="#000"/>`;
  const inFinder = (x, y) => (x < 8 && y < 8) || (x > n - 9 && y < 8) || (x < 8 && y > n - 9);
  let cells = '';
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (inFinder(x, y)) continue;
      if (x > 9 && x < 15 && y > 9 && y < 15) continue;
      if (rnd() > 0.52) cells += `<rect x="${x * cell}" y="${y * cell}" width="${cell}" height="${cell}"/>`;
    }
  }
  const logo = `<rect x="${11 * cell}" y="${11 * cell}" width="${3 * cell}" height="${3 * cell}" fill="#000"/>`;
  return `<svg class="qr" viewBox="0 0 ${n * cell} ${n * cell}" shape-rendering="crispEdges"><g fill="#000">${cells}</g>${finder(0, 0)}${finder(n - 7, 0)}${finder(0, n - 7)}${logo}</svg>`;
}
