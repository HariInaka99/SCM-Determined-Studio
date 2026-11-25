// Uji proporsi warna merek 20/40/40: #A678B9 (orchid) 20%, #8CA9BC (steel) 40%, #8B7CC7 (violet) 40%.
// Cara kerja: baca tangkapan layar PNG, ambil piksel "berwarna" (saturasi HSV >= 0.10 dan kecerahan 0.35-0.97),
// bagi menurut rona ke tiga keluarga, hitung porsi masing-masing. Netral (putih, abu, tinta) dan warna status
// (hijau, kuning, merah) di luar rentang rona merek tidak dihitung.
import fs from 'node:fs';
import { PNG } from 'pngjs';

export const TARGET = { steel: 40, violet: 40, orchid: 20 };
export const TOLERANCE_PP = 10; // selisih maksimum dalam poin persentase

export function classify(r, g, b) {
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const v = max / 255, s = max === 0 ? 0 : (max - min) / max;
  if (s < 0.10 || v < 0.35 || v > 0.97) return null;
  let h;
  const d = max - min;
  if (d === 0) return null;
  if (max === r) h = ((g - b) / d) % 6; else if (max === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  if (h >= 170 && h < 230) return 'steel';
  if (h >= 230 && h < 268) return 'violet';
  if (h >= 268 && h < 330) return 'orchid';
  return null;
}

export function shareOfPng(buf) {
  const png = PNG.sync.read(buf);
  const count = { steel: 0, violet: 0, orchid: 0 };
  for (let i = 0; i < png.data.length; i += 4) {
    if (png.data[i + 3] < 255) continue;
    const c = classify(png.data[i], png.data[i + 1], png.data[i + 2]);
    if (c) count[c]++;
  }
  const total = count.steel + count.violet + count.orchid;
  if (total === 0) return null;
  return Object.fromEntries(Object.entries(count).map(([k, n]) => [k, (100 * n) / total]));
}

export function verdict(share) {
  if (!share) return { ok: false, reason: 'tidak ada piksel berwarna merek' };
  const diffs = Object.entries(TARGET).map(([k, t]) => [k, Math.abs(share[k] - t)]);
  const bad = diffs.filter(([, d]) => d > TOLERANCE_PP);
  return { ok: bad.length === 0, bad };
}

if (process.argv[1] && process.argv[1].endsWith('check-color-share.mjs')) {
  const files = process.argv.slice(2);
  if (files.length === 0) { console.error('Pemakaian: node scripts/check-color-share.mjs layar1.png layar2.png ...'); process.exit(2); }
  const sum = { steel: 0, violet: 0, orchid: 0 }; let n = 0;
  for (const f of files) {
    const s = shareOfPng(fs.readFileSync(f));
    if (!s) { console.log(`${f}: tidak ada piksel berwarna merek`); continue; }
    console.log(`${f}: steel ${s.steel.toFixed(1)}%  violet ${s.violet.toFixed(1)}%  orchid ${s.orchid.toFixed(1)}%`);
    for (const k of Object.keys(sum)) sum[k] += s[k]; n++;
  }
  const avg = Object.fromEntries(Object.entries(sum).map(([k, v]) => [k, v / Math.max(n, 1)]));
  const v = verdict(n ? avg : null);
  console.log(`RATA-RATA: steel ${avg.steel.toFixed(1)}% (40)  violet ${avg.violet.toFixed(1)}% (40)  orchid ${avg.orchid.toFixed(1)}% (20)  toleransi ${TOLERANCE_PP} poin`);
  console.log(v.ok ? 'LULUS' : 'GAGAL: ' + JSON.stringify(v.bad));
  process.exit(v.ok ? 0 : 1);
}
