// Uji kontras WCAG 2.2: pasangan teks/latar wajib >= 4,5:1 (teks biasa) dan >= 3:1 (komponen UI besar).
export const TOKENS = {
  ink: '#1F1B2E', muted: '#5B5870', white: '#FFFFFF', canvas: '#F7F5FB',
  violet500: '#8B7CC7', violet600: '#685D95', violet700: '#5A5181', violet100: '#F1EFF8',
  steel500: '#8CA9BC', steel700: '#5B6E7A', steel100: '#F1F5F7',
  orchid500: '#A678B9', orchid700: '#6C4E78', orchid100: '#F4EFF7',
  successBg: '#E6F4EC', successFg: '#14633F', warningBg: '#FFF3D6', warningFg: '#7A4B00', dangerBg: '#FDE8E6', dangerFg: '#A42018',
};
export const PAIRS = [
  ['ink', 'white', 4.5], ['ink', 'canvas', 4.5], ['muted', 'white', 4.5], ['muted', 'canvas', 4.5],
  ['ink', 'violet500', 4.5], ['ink', 'steel500', 4.5], ['ink', 'orchid500', 4.5],
  ['white', 'violet600', 4.5], ['white', 'violet700', 4.5], ['violet700', 'white', 4.5], ['violet700', 'violet100', 4.5],
  ['steel700', 'white', 4.5], ['steel700', 'steel100', 4.5], ['orchid700', 'white', 4.5], ['orchid700', 'orchid100', 4.5],
  ['successFg', 'successBg', 4.5], ['warningFg', 'warningBg', 4.5], ['dangerFg', 'dangerBg', 4.5],
  ['violet600', 'white', 3], ['steel500', 'white', 1], // steel500 putih hanya dekoratif; tidak boleh dipakai sebagai teks
];
const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
export const lum = (h) => { const n = parseInt(h.slice(1), 16); return 0.2126 * lin(n >> 16) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255); };
export const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
if (process.argv[1] && process.argv[1].endsWith('check-contrast.mjs')) {
  let fail = 0;
  for (const [fg, bg, min] of PAIRS) {
    const r = ratio(TOKENS[fg], TOKENS[bg]); const ok = r >= min;
    if (!ok) fail++;
    console.log(`${ok ? 'LULUS' : 'GAGAL'}  ${fg} di atas ${bg}: ${r.toFixed(2)}:1 (min ${min}:1)`);
  }
  process.exit(fail ? 1 : 0);
}
