// Baca ID Mesin daripada gambar skrin PC (tetingkap "Pengaktifan Lesen").
// Semua pemprosesan berlaku di dalam pelayar ini; gambar tidak dihantar ke mana-mana pelayan.
// Enjin OCR: Tesseract.js (Apache-2.0), dihoskan sendiri dalam folder ocr/.
//
// Cara kerja: (1) cari baris teks cerah di atas latar gelap yang rupanya seperti ID Mesin
// (kumpulan 4-4-4-4-1), (2) potong baris itu daripada gambar asal, luruskan dan besarkan,
// (3) baca dengan OCR satu-baris beberapa kali, (4) terima HANYA bacaan yang lulus aksara semak.
// Tiada "pembetulan teka" dibuat: jika bacaan tidak lulus, gambar ditolak dan staf ambil semula / taip.
import { TEMPLAT } from './ocr/templat.js?v=1';
const AB = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
let pekerja = null, memuat = null, padaKemajuan = null;

function muatSkrip(src) {
  return new Promise((ok, gagal) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => gagal(new Error('muat')); document.head.appendChild(s); });
}
async function sediaPekerja() {
  if (pekerja) return pekerja;
  if (!memuat) memuat = (async () => {
    const asas = new URL('ocr/', document.baseURI).href;
    if (!window.Tesseract) await muatSkrip(asas + 'tesseract.min.js');
    return window.Tesseract.createWorker('eng', 1, {
      workerPath: asas + 'worker.min.js', corePath: asas, langPath: asas, workerBlobURL: false, gzip: true,
      logger: m => { if (padaKemajuan && m && typeof m.progress === 'number' && m.status !== 'recognizing text') padaKemajuan('muat', m.progress); },
    });
  })();
  try { pekerja = await memuat; } catch (e) { memuat = null; throw e; }
  return pekerja;
}
/** Muat enjin OCR lebih awal (pilihan) supaya bacaan pertama lebih cepat. */
export function sediakanOcr() { return sediaPekerja().then(() => true, () => false); }

async function semakId(t17) {   // 17 aksara -> teks paparan jika aksara semak sepadan, jika tidak null
  let buf = 0, bit = 0; const bait = [];
  for (const c of t17.slice(0, 16)) { const v = AB.indexOf(c); if (v < 0) return null; buf = ((buf << 5) | v) & 0xffff; bit += 5; if (bit >= 8) { bait.push((buf >>> (bit - 8)) & 255); bit -= 8; } }
  if (bait.length !== 10 || AB.indexOf(t17[16]) < 0) return null;
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new Uint8Array(bait)));
  if (AB[h[0] & 31] !== t17[16]) return null;
  return `${t17.slice(0, 4)}-${t17.slice(4, 8)}-${t17.slice(8, 12)}-${t17.slice(12, 16)}-${t17[16]}`;
}
// Penormalan yang sama dengan simulator: O -> 0, I/L -> 1 (huruf itu tiada dalam abjad ID Mesin). Tiada gantian lain.
const padat = s => (s || '').toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');

function kanvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
async function muatGambar(fail) {
  let g = null;
  try { g = await createImageBitmap(fail, { imageOrientation: 'from-image' }); } catch {}
  if (!g) { const url = URL.createObjectURL(fail); try { g = new Image(); g.src = url; await g.decode(); } finally { setTimeout(() => URL.revokeObjectURL(url), 10000); } }
  const W = g.width || g.naturalWidth, H = g.height || g.naturalHeight;
  if (!W || !H) throw new Error('gambar');
  const s = Math.min(1, 4096 / Math.max(W, H));        // hadkan memori pada telefon
  const c = kanvas(W * s, H * s); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(g, 0, 0, c.width, c.height);
  if (g.close) g.close();
  return c;
}
function separuh(c) { const k = kanvas(c.width / 2, c.height / 2); const x = k.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, k.width, k.height); return k; }

// ---------- 1. cari baris yang rupanya seperti ID Mesin ----------
function cariBaris(piramid, sasar = 1500) {
  // pilih aras piramid yang sisi panjangnya paling hampir (>=) dengan sasar, kemudian kecilkan tepat
  let a = 0; while (a + 1 < piramid.length && Math.max(piramid[a + 1].width, piramid[a + 1].height) >= sasar) a++;
  const sumber = piramid[a], sk = Math.min(1, sasar / Math.max(sumber.width, sumber.height));
  const c = kanvas(sumber.width * sk, sumber.height * sk), W = c.width, H = c.height;
  const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(sumber, 0, 0, W, H);
  const p = x.getImageData(0, 0, W, H).data, n = W * H, g = new Uint8Array(n);
  for (let i = 0; i < n; i++) g[i] = (p[i * 4] * 77 + p[i * 4 + 1] * 150 + p[i * 4 + 2] * 29) >> 8;
  // imej kamiran -> purata setempat; piksel "teks" = jauh lebih cerah daripada sekelilingnya
  const W1 = W + 1, ii = new Uint32Array(W1 * (H + 1));
  for (let y = 0; y < H; y++) { let baris = 0; for (let xx = 0; xx < W; xx++) { baris += g[y * W + xx]; ii[(y + 1) * W1 + xx + 1] = ii[y * W1 + xx + 1] + baris; } }
  const R = 22, bin = new Uint8Array(n);
  for (let y = 0; y < H; y++) {
    const y0 = Math.max(0, y - R), y1 = Math.min(H, y + R + 1);
    for (let xx = 0; xx < W; xx++) {
      const x0 = Math.max(0, xx - R), x1 = Math.min(W, xx + R + 1);
      const jum = ii[y1 * W1 + x1] - ii[y0 * W1 + x1] - ii[y1 * W1 + x0] + ii[y0 * W1 + x0], purata = jum / ((y1 - y0) * (x1 - x0)), v = g[y * W + xx];
      if (v - purata > 24 + purata * 0.12) bin[y * W + xx] = 1;
    }
  }
  // komponen bersambung (8 arah)
  const label = new Int32Array(n), tindan = new Int32Array(n), komp = [];
  for (let i0 = 0; i0 < n; i0++) {
    if (!bin[i0] || label[i0]) continue;
    let atas = 0, x0 = W, y0 = H, x1 = 0, y1 = 0, luas = 0; const id = komp.length + 1;
    tindan[atas++] = i0; label[i0] = id;
    while (atas) {
      const i = tindan[--atas], yy = (i / W) | 0, xx = i - yy * W; luas++;
      if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy;
      for (let dy = -1; dy <= 1; dy++) { const ny = yy + dy; if (ny < 0 || ny >= H) continue; for (let dx = -1; dx <= 1; dx++) { const nx = xx + dx; if (nx < 0 || nx >= W) continue; const j = ny * W + nx; if (bin[j] && !label[j]) { label[j] = id; tindan[atas++] = j; } } }
    }
    komp.push({ x0, y0, x1: x1 + 1, y1: y1 + 1, w: x1 + 1 - x0, h: y1 + 1 - y0, luas });
  }
  // glif: tinggi munasabah, tidak terlalu lebar; glif kabur yang bercantum dikira beberapa aksara
  const glif = komp.filter(k => k.h >= 9 && k.h <= 170 && k.w >= 2 && k.w <= k.h * 6 && k.luas >= k.w * k.h * 0.18 && k.luas >= 14)
    .map(k => ({ ...k, bil: Math.max(1, Math.round(k.w / (k.h * 0.66))) })).sort((a, b) => a.x0 - b.x0);
  // rantaikan glif kiri -> kanan menjadi baris
  const baris = [];
  for (const k of glif) {
    let pilih = null, jarakPilih = 1e9;
    for (const b of baris) {
      const t = b.akhir, hh = (t.h + k.h) / 2, jarak = k.x0 - t.x1;
      if (jarak < -0.35 * hh || jarak > 1.25 * hh) continue;
      const tindih = Math.min(t.y1, k.y1) - Math.max(t.y0, k.y0);
      if (tindih < 0.55 * Math.min(t.h, k.h)) continue;
      const nisbah = k.h / b.hMed; if (nisbah < 0.62 || nisbah > 1.6) continue;
      if (jarak < jarakPilih) { jarakPilih = jarak; pilih = b; }
    }
    if (pilih) { pilih.g.push(k); pilih.akhir = k; const hs = pilih.g.map(q => q.h).sort((p1, p2) => p1 - p2); pilih.hMed = hs[hs.length >> 1]; }
    else baris.push({ g: [k], akhir: k, hMed: k.h });
  }
  const calon = [];
  for (const b of baris) {
    const bil = b.g.reduce((s, q) => s + q.bil, 0);
    if (bil < 11 || bil > 26 || b.g.length < 5) continue;
    let x0 = 1e9, y0 = 1e9, x1 = 0, y1 = 0, sx = 0, sy = 0, sxx = 0, sxy = 0; const m = b.g.length;
    for (const q of b.g) { x0 = Math.min(x0, q.x0); y0 = Math.min(y0, q.y0); x1 = Math.max(x1, q.x1); y1 = Math.max(y1, q.y1); const cx = (q.x0 + q.x1) / 2, cy = (q.y0 + q.y1) / 2; sx += cx; sy += cy; sxx += cx * cx; sxy += cx * cy; }
    const cerun = (m * sxy - sx * sy) / Math.max(1e-6, m * sxx - sx * sx);
    const panjang = (x1 - x0) / Math.cos(Math.atan(cerun));
    const nisbah = panjang / b.hMed; if (nisbah < 7 || nisbah > 22) continue;       // ID Mesin: kira-kira 13 kali tinggi huruf
    // ID Mesin: 16 aksara + 1, dengan 4 sela sengkang -> utamakan baris yang ada sela besar
    const sela = []; for (let i = 1; i < m; i++) sela.push((b.g[i].x0 - b.g[i - 1].x1) / b.hMed);
    const selaBesar = sela.filter(v => v > 0.42).length;
    const skor = Math.abs(bil - 17) + Math.abs(selaBesar - 4) * 0.8 + Math.abs(nisbah - 13) * 0.25;
    const f = piramid[0].width / W, cxK = (x0 + x1) / 2;   // f: skala ke koordinat gambar asal
    calon.push({ cx: cxK * f, tengahY: (sy / m + cerun * (cxK - sx / m)) * f, panjang: panjang * f, h: b.hMed * f, sudut: Math.atan(cerun), skor, bil, selaBesar });
  }
  calon.sort((p1, p2) => p1.skor - p2.skor);
  return calon;
}

// ---------- 2. potong, luruskan dan besarkan satu baris ----------
function potongBaris(piramid, k, tinggiHuruf = 46) {
  const f0 = Math.min(4, tinggiHuruf / k.h);                 // skala berbanding gambar asal
  let a = 0, f = f0; while (a + 1 < piramid.length && f < 0.5) { a++; f *= 2; }
  const sumber = piramid[a], bahagi = 2 ** a;
  const lebar = (k.panjang + k.h * 2.4) * f0, tinggi = k.h * 2.5 * f0;
  const c = kanvas(lebar, tinggi), x = c.getContext('2d', { willReadFrequently: true });
  x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high';
  x.translate(c.width / 2, c.height / 2); x.rotate(-k.sudut); x.scale(f, f);
  x.drawImage(sumber, -k.cx / bahagi, -k.tengahY / bahagi);
  return c;
}
function sediaUntukOcr(asal, ambang) {   // kelabu, regang kontras, songsangkan (teks gelap atas latar cerah), pilihan ambang Otsu
  const c = kanvas(asal.width, asal.height), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(asal, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height), p = d.data, n = c.width * c.height, g = new Uint8Array(n), hist = new Uint32Array(256);
  for (let i = 0; i < n; i++) { const v = (p[i * 4] * 77 + p[i * 4 + 1] * 150 + p[i * 4 + 2] * 29) >> 8; g[i] = v; hist[v]++; }
  let lo = 0, hi = 255, k = 0; for (; lo < 255; lo++) { k += hist[lo]; if (k > n * 0.02) break; } k = 0; for (; hi > 0; hi--) { k += hist[hi]; if (k > n * 0.01) break; }
  if (hi <= lo) hi = lo + 1;
  for (let i = 0; i < n; i++) g[i] = 255 - Math.max(0, Math.min(255, ((g[i] - lo) * 255) / (hi - lo)));
  if (ambang) {
    const h2 = new Uint32Array(256); for (let i = 0; i < n; i++) h2[g[i]]++;
    let sum = 0; for (let i = 0; i < 256; i++) sum += i * h2[i];
    let sB = 0, wB = 0, maks = 0, t = 127;
    for (let i = 0; i < 256; i++) { wB += h2[i]; if (!wB) continue; const wF = n - wB; if (!wF) break; sB += i * h2[i]; const mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) * (mB - mF); if (v > maks) { maks = v; t = i; } }
    for (let i = 0; i < n; i++) g[i] = g[i] > t ? 255 : 0;
  }
  for (let i = 0; i < n; i++) { p[i * 4] = p[i * 4 + 1] = p[i * 4 + 2] = g[i]; p[i * 4 + 3] = 255; }
  x.putImageData(d, 0, 0);
  return c;
}

// ---------- 3. pengelas templat: fon tetingkap itu diketahui (Roboto Bold), jadi setiap glif dibandingkan dengan templat ----------
let BANK = null;
function bank() {
  if (BANK) return BANK;
  const { lebar: TW, tinggi: TH, tahap, abjad, nisbah, data } = TEMPLAT, mentah = atob(data), n = TW * TH; BANK = { TW, TH, v: [] };
  for (let c = 0; c < abjad.length; c++) for (let t = 0; t < tahap; t++) {
    const mula = (c * tahap + t) * n, v = new Float32Array(n); let jum = 0;
    for (let i = 0; i < n; i++) { v[i] = mentah.charCodeAt(mula + i); jum += v[i]; }
    const purata = jum / n; let norma = 0; for (let i = 0; i < n; i++) { v[i] -= purata; norma += v[i] * v[i]; } norma = Math.sqrt(norma) || 1; for (let i = 0; i < n; i++) v[i] /= norma;
    BANK.v.push({ aksara: abjad[c], v, logNisbah: Math.log(nisbah[c * tahap + t]) });
  }
  return BANK;
}
function kelabuCerah(c) {   // kelabu (teks cerah), dilicinkan sedikit [1 2 1]
  const W = c.width, H = c.height, p = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data, n = W * H, a = new Float32Array(n), b = new Float32Array(n);
  for (let i = 0; i < n; i++) a[i] = (p[i * 4] * 77 + p[i * 4 + 1] * 150 + p[i * 4 + 2] * 29) / 256;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; b[i] = (a[i - (x > 0 ? 1 : 0)] + 2 * a[i] + a[i + (x < W - 1 ? 1 : 0)]) / 4; }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; a[i] = (b[i - (y > 0 ? W : 0)] + 2 * b[i] + b[i + (y < H - 1 ? W : 0)]) / 4; }
  return { g: a, W, H };
}
function otsu(g, mula, tamat) {
  const h = new Uint32Array(256); let n = 0, sum = 0; for (let i = mula; i < tamat; i++) { const v = Math.max(0, Math.min(255, g[i] | 0)); h[v]++; n++; sum += v; }
  let sB = 0, wB = 0, maks = -1, t = 127;
  for (let i = 0; i < 256; i++) { wB += h[i]; if (!wB) continue; const wF = n - wB; if (!wF) break; sB += i * h[i]; const mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) * (mB - mF); if (v > maks) { maks = v; t = i; } }
  return t;
}
function segmenGlif({ g, W, H }) {   // -> 17 kotak glif (tanpa sengkang) atau null
  const t = otsu(g, Math.floor(H * 0.2) * W, Math.floor(H * 0.8) * W), n = W * H, bin = new Uint8Array(n);
  for (let i = 0; i < n; i++) bin[i] = g[i] > t ? 1 : 0;
  const label = new Uint8Array(n), tindan = new Int32Array(n), ks = [];
  for (let i0 = 0; i0 < n; i0++) {
    if (!bin[i0] || label[i0]) continue;
    let atas = 0, x0 = W, y0 = H, x1 = 0, y1 = 0; tindan[atas++] = i0; label[i0] = 1;
    while (atas) {
      const i = tindan[--atas], yy = (i / W) | 0, xx = i - yy * W;
      if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy;
      for (let dy = -1; dy <= 1; dy++) { const ny = yy + dy; if (ny < 0 || ny >= H) continue; for (let dx = -1; dx <= 1; dx++) { const nx = xx + dx; if (nx < 0 || nx >= W) continue; const j = ny * W + nx; if (bin[j] && !label[j]) { label[j] = 1; tindan[atas++] = j; } } }
    }
    const w = x1 + 1 - x0, h = y1 + 1 - y0;
    if (h >= H * 0.24 && h <= H * 0.62 && Math.abs(y0 + h / 2 - H / 2) < H * 0.14) ks.push({ x: x0, y: y0, w, h, kira: 1 });
  }
  if (ks.length < 5 || ks.length > 17) return null;
  ks.sort((a, b) => a.x - b.x);
  const hs = ks.map(k => k.h).sort((a, b) => a - b), hMed = hs[hs.length >> 1];
  // glif kabur yang bercantum: pecahkan yang paling lebar dahulu sehingga cukup 17
  let jum = ks.length;
  while (jum < 17) {
    let pilih = 0; for (let i = 1; i < ks.length; i++) if (ks[i].w / ks[i].kira > ks[pilih].w / ks[pilih].kira) pilih = i;
    if (ks[pilih].w / (ks[pilih].kira + 1) < hMed * 0.28) return null;
    ks[pilih].kira++; jum++;
  }
  const out = [];
  for (const k of ks) {
    if (k.kira === 1) { out.push(k); continue; }
    const prof = new Float32Array(k.w); for (let x = 0; x < k.w; x++) { let s = 0; for (let y = 0; y < k.h; y++) s += g[(k.y + y) * W + k.x + x]; prof[x] = s; }
    const potong = [0], r = Math.max(2, Math.floor(hMed * 0.2));
    for (let j = 1; j < k.kira; j++) { const c = Math.floor(k.w * j / k.kira), lo = Math.max(1, c - r), hi = Math.min(k.w - 1, c + r); let m = lo; for (let x = lo; x < hi; x++) if (prof[x] < prof[m]) m = x; potong.push(m); }
    potong.push(k.w);
    for (let j = 0; j + 1 < potong.length; j++) {
      const xa = k.x + potong[j], xb = k.x + potong[j + 1]; let ya = -1, yb = -1;
      for (let y = k.y; y < k.y + k.h; y++) { let ada = false; for (let x = xa; x < xb; x++) if (bin[y * W + x]) { ada = true; break; } if (ada) { if (ya < 0) ya = y; yb = y; } }
      if (ya >= 0 && xb > xa) out.push({ x: xa, y: ya, w: xb - xa, h: yb - ya + 1 });
    }
  }
  if (out.length !== 17) return null;
  // rupa ID Mesin: XXXX-XXXX-XXXX-XXXX-X -> sela selepas glif ke-4, 8, 12 dan 16 (tempat sengkang) mesti lebih besar daripada semua sela lain
  let kecilMaks = -1e9, besarMin = 1e9;
  for (let i = 0; i < 16; i++) { const sela = out[i + 1].x - (out[i].x + out[i].w); if (i % 4 === 3) besarMin = Math.min(besarMin, sela); else kecilMaks = Math.max(kecilMaks, sela); }
  if (besarMin <= kecilMaks || besarMin < hMed * 0.25) return null;
  return out;
}
function tampal(g, W, H, x0, y0, w, h, TW, TH) {   // kecilkan/besarkan kotak ke TW x TH dengan purata kawasan, kemudian normalkan
  const v = new Float32Array(TW * TH); let jum = 0;
  for (let ty = 0; ty < TH; ty++) {
    const ya = y0 + ty * h / TH, yb = y0 + (ty + 1) * h / TH;
    for (let tx = 0; tx < TW; tx++) {
      const xa = x0 + tx * w / TW, xb = x0 + (tx + 1) * w / TW; let s = 0, luas = 0;
      for (let y = Math.floor(ya); y < Math.ceil(yb); y++) {
        if (y < 0 || y >= H) continue; const by = Math.min(yb, y + 1) - Math.max(ya, y); if (by <= 0) continue;
        for (let x = Math.floor(xa); x < Math.ceil(xb); x++) { if (x < 0 || x >= W) continue; const bx = Math.min(xb, x + 1) - Math.max(xa, x); if (bx <= 0) continue; s += g[y * W + x] * bx * by; luas += bx * by; }
      }
      const q = luas ? s / luas : 0; v[ty * TW + tx] = q; jum += q;
    }
  }
  const purata = jum / v.length; let norma = 0; for (let i = 0; i < v.length; i++) { v[i] -= purata; norma += v[i] * v[i]; } norma = Math.sqrt(norma) || 1; for (let i = 0; i < v.length; i++) v[i] /= norma;
  return v;
}
function ketatkan(g, W, H, k) {   // kotak ketat: ambang = latar + 45% x (maks - latar), sama seperti cara templat dipotong
  const x0 = Math.max(0, k.x - 2), y0 = Math.max(0, k.y - 2), x1 = Math.min(W, k.x + k.w + 2), y1 = Math.min(H, k.y + k.h + 2), nilai = [];
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) nilai.push(g[y * W + x]);
  nilai.sort((a, b) => a - b); const latar = nilai[Math.floor(nilai.length * 0.08)], ambang = latar + 0.45 * (nilai[nilai.length - 1] - latar);
  const xa = Math.max(x0, k.x - 1), xb = Math.min(x1, k.x + k.w + 1); let mx0 = W, my0 = H, mx1 = -1, my1 = -1;
  for (let y = y0; y < y1; y++) for (let x = xa; x < xb; x++) if (g[y * W + x] > ambang) { if (x < mx0) mx0 = x; if (x > mx1) mx1 = x; if (y < my0) my0 = y; if (y > my1) my1 = y; }
  return mx1 < 0 ? k : { x: mx0, y: my0, w: mx1 - mx0 + 1, h: my1 - my0 + 1 };
}
/** Kelaskan baris: -> { teks (17 aksara), pos: [{skor: {aksara: skor}, atas, kedua}], purata, min } atau null jika tidak boleh dipercayai. */
function kelasTemplat(potong) {
  const im = kelabuCerah(potong), kotak = segmenGlif(im); if (!kotak) return null;
  const B = bank(), pos = []; let teks = '', jum = 0, min = 9;
  for (const k0 of kotak) {
    const k = ketatkan(im.g, im.W, im.H, k0), skor = {}, logN = Math.log(k.w / k.h);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      const p = tampal(im.g, im.W, im.H, k.x + dx, k.y + dy, k.w, k.h, B.TW, B.TH);
      for (const t of B.v) { let s = 0; for (let i = 0; i < p.length; i++) s += p[i] * t.v[i]; s -= 0.35 * Math.abs(logN - t.logNisbah); if (!(skor[t.aksara] >= s)) skor[t.aksara] = s; }
    }
    const susun = Object.entries(skor).sort((a, b) => b[1] - a[1]);
    pos.push({ skor, atas: susun[0][0], skorAtas: susun[0][1] }); teks += susun[0][0]; jum += susun[0][1]; if (susun[0][1] < min) min = susun[0][1];
  }
  const purata = jum / 17;
  if (purata < 0.72 || min < 0.45) return null;     // rupa glif tidak cukup serupa dengan templat (kabur teruk, atau fon lain)
  return { teks, pos, purata, min };
}

// ---------- 4. keputusan: gabungkan bacaan templat + bacaan OCR, dan terima hanya yang lulus aksara semak ----------
async function putuskan(T, bacaanOcr) {   // bacaanOcr: senarai teks padat (mungkin bukan 17 aksara)
  const R = bacaanOcr.filter(r => r.length === 17), lulus = async t => !!(await semakId(t)), beza = (a, b) => { const d = []; for (let i = 0; i < 17; i++) if (a[i] !== b[i]) d.push(i); return d; };
  const Rlulus = []; for (const r of R) if (await lulus(r)) Rlulus.push(r);
  if (new Set(Rlulus).size > 1) return { bercanggah: true };
  if (T) {
    if (await lulus(T.teks)) {
      if (Rlulus.length && Rlulus[0] !== T.teks) return { bercanggah: true };
      if (R.some(r => beza(r, T.teks).length <= 3)) return { id: T.teks, pasti: true, cara: 'templat+ocr' };
      return {};     // templat sahaja tidak cukup (1 daripada 32 bacaan salah lulus aksara semak secara kebetulan): mesti disokong bacaan OCR
    }
    if (Rlulus.length) {   // templat gagal semakan; OCR lulus: terima jika templat hanya berbeza pada kedudukan yang ia sendiri tidak yakin
      const r = Rlulus[0], d = beza(r, T.teks);
      if (d.every(i => T.pos[i].skorAtas - (T.pos[i].skor[r[i]] ?? -9) < 0.12)) return { id: r, pasti: Rlulus.length >= 2 || d.length <= 2, cara: 'ocr+templat' };
      return {};
    }
    // kedua-duanya gagal: cuba gabungan templat/OCR pada kedudukan yang berbeza (maksimum 3), terima hanya jika tepat SATU gabungan lulus
    for (const r of R) {
      const d = beza(r, T.teks); if (!d.length || d.length > 3) continue; const jumpa = new Set();
      for (let m = 1; m < (1 << d.length) - 1; m++) { const c = T.teks.split(''); d.forEach((i, j) => { if (m & (1 << j)) c[i] = r[i]; }); const t = c.join(''); if (await lulus(t)) jumpa.add(t); }
      if (jumpa.size === 1) return { id: [...jumpa][0], pasti: false, cara: 'gabungan' };
      if (jumpa.size > 1) return {};
    }
    return {};
  }
  // tiada bacaan templat yang boleh dipercayai (cth. fon lain): terima OCR hanya jika ketiga-tiga bacaan berasingan bersetuju dan lulus, dan tandakan kurang pasti
  if (Rlulus.length >= 3) return { id: Rlulus[0], pasti: false, cara: 'ocr' };
  return {};
}

/**
 * Baca ID Mesin daripada fail gambar.
 * Pulangan: { ok:true, id, pasti, cara, pratonton (canvas potongan baris), ms } atau { ok:false, sebab, pratonton?, ms }.
 * sebab: 'muat' (enjin gagal dimuat), 'gambar' (fail bukan gambar), 'tiada' (baris ID tidak ditemui),
 *        'kabur' (baris ditemui tetapi bacaan tidak lulus semakan), 'bercanggah' (dua bacaan sah berbeza).
 */
export async function bacaIdMesin(fail, kemajuan) {
  const t0 = performance.now(); padaKemajuan = kemajuan || null;
  const selesai = h => ({ ...h, ms: Math.round(performance.now() - t0) });
  let w; try { w = await sediaPekerja(); } catch { return selesai({ ok: false, sebab: 'muat' }); }
  let asal; try { asal = await muatGambar(fail); } catch { return selesai({ ok: false, sebab: 'gambar' }); }
  if (kemajuan) kemajuan('cari', 0);
  const piramid = [asal]; while (Math.max(piramid[piramid.length - 1].width, piramid[piramid.length - 1].height) > 900) piramid.push(separuh(piramid[piramid.length - 1]));
  let calon = cariBaris(piramid, 1500);
  if (!calon.length || calon[0].skor > 6) calon = calon.concat(cariBaris(piramid, 2600)).sort((a, b) => a.skor - b.skor);   // gambar jauh: teks kecil
  if (!calon.length) return selesai({ ok: false, sebab: 'tiada' });
  await w.setParameters({ tessedit_pageseg_mode: '7', tessedit_char_whitelist: '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-' });
  const ocr = async kanv => { const { data } = await w.recognize(kanv); return (data.text || '').trim(); };
  let rupaId = null, bil = 0; const had = Math.min(calon.length, 6), nyahpepijat = [];
  for (const k of calon.slice(0, had)) {
    if (kemajuan) kemajuan('baca', ++bil / (had + 1));
    const potong = potongBaris(piramid, k, 46), T = kelasTemplat(potong);
    const m1 = await ocr(sediaUntukOcr(potong, false)), bacaan = [padat(m1)];
    nyahpepijat.push({ templat: T && T.teks, ocr: [m1] });
    const sengkang = (m1.match(/-/g) || []).length;
    if (!T && !(sengkang >= 2 && bacaan[0].length >= 13 && bacaan[0].length <= 21)) continue;   // bukan baris ID (cth. tajuk "PENGAKTIFAN LESEN")
    if (!rupaId) rupaId = potong;
    let h = await putuskan(T, bacaan);
    if (!(h.id && h.pasti) && !h.bercanggah) {
      const m2 = await ocr(sediaUntukOcr(potong, true)); bacaan.push(padat(m2)); nyahpepijat[nyahpepijat.length - 1].ocr.push(m2);
      h = await putuskan(T, bacaan);
      if (!h.id && !h.bercanggah) { const m3 = await ocr(sediaUntukOcr(potongBaris(piramid, k, 60), false)); bacaan.push(padat(m3)); nyahpepijat[nyahpepijat.length - 1].ocr.push(m3); h = await putuskan(T, bacaan); }
    }
    if (h.bercanggah) return selesai({ ok: false, sebab: 'bercanggah', pratonton: potong, nyahpepijat });
    if (h.id) return selesai({ ok: true, id: await semakId(h.id), pasti: h.pasti, cara: h.cara, pratonton: potong, nyahpepijat });
  }
  return selesai(rupaId ? { ok: false, sebab: 'kabur', pratonton: rupaId, nyahpepijat } : { ok: false, sebab: 'tiada', nyahpepijat });
}
export const _dalaman = { cariBaris, potongBaris, sediaUntukOcr, muatGambar, separuh, sediaPekerja, padat, kelasTemplat, putuskan, semakId };
